import { fillPath, importLine, joinBlocks, jsdoc, strLit } from './codeUtil';
import { access } from './naming';
import { checkExpr } from './printType';
import { isArrayType } from './model';
import type { Spec } from './spec';
import { positionalArgs, sigOf, wireRespExpr } from './spec';

const kyMethod = (m: Spec['method']) => m.toLowerCase();

/** 값을 넣지 않으면 생략되는 선택 쿼리가 있는지 */
const hasOptionalQuery = (s: Spec) => s.queryParams.some((q) => !q.required);

/** 같은 키를 여러 번 보내는 배열 쿼리가 있는지 */
const hasArrayQuery = (s: Spec) => s.queryParams.some((q) => isArrayType(q.type));

/**
 * URLSearchParams 를 한 줄씩 채우는 코드.
 * 필수 값은 set, 선택 값은 있을 때만, 배열은 값마다 append (ids=1&ids=2)
 */
function searchParamLines(s: Spec, pad: string, v: string): string[] {
  const lines = [`${pad}const ${v} = new URLSearchParams();`];
  for (const q of s.queryParams) {
    if (isArrayType(q.type)) {
      lines.push(`${pad}for (const value of ${q.required ? q.name : `${q.name} ?? []`}) ${v}.append('${q.name}', String(value));`);
      continue;
    }
    const set = `${v}.set('${q.name}', String(${q.name}));`;
    lines.push(q.required ? `${pad}${set}` : `${pad}if (${q.name} !== undefined) ${set}`);
  }
  return lines;
}

/** L1~L3: 필수 · 단일 값 쿼리만 있으면 템플릿에 직접 붙인다 (그 외에는 '') */
const inlineQuery = (s: Spec) =>
  s.queryParams.length && !hasOptionalQuery(s) && !hasArrayQuery(s)
    ? `?${s.queryParams.map((q) => `${q.name}=\${${q.name}}`).join('&')}`
    : '';

/**
 * L1: 선택 쿼리가 있으면 URLSearchParams 로 값이 있는 것만 붙인다.
 * 반환: [쿼리 조립 줄들, URL 뒤에 붙일 템플릿 조각]
 */
function fetchQuery(s: Spec, pad: string): [string[], string] {
  if (!hasOptionalQuery(s) && !hasArrayQuery(s)) return [[], inlineQuery(s)];
  const lines = searchParamLines(s, pad, 'query');
  // 필수 단일 값 쿼리가 하나라도 있으면 쿼리스트링은 항상 비어 있지 않다
  if (s.queryParams.some((q) => q.required && !isArrayType(q.type))) return [lines, '?${query}'];
  lines.push(`${pad}const qs = query.toString();`);
  return [lines, "${qs ? `?${qs}` : ''}"];
}

/**
 * ky searchParams 옵션.
 * - 배열 쿼리가 있으면 앞에서 만든 URLSearchParams 변수 (searchParamLines)
 * - 아니면 객체 (undefined 값은 ky 가 뺀다)
 * - always=false(L2/L3) 이면 선택 · 배열 쿼리가 없을 때 null (URL 템플릿에 직접 붙임)
 */
const kySearchParams = (s: Spec, always: boolean) => {
  if (!s.queryParams.length) return null;
  if (hasArrayQuery(s)) return 'searchParams';
  if (!always && !hasOptionalQuery(s)) return null;
  return `searchParams: { ${s.queryParams.map((q) => q.name).join(', ')} }`;
};

/** 위치 인자 방식의 json body 식 */
const positionalJson = (s: Spec): string | null => {
  if (s.bodyMode === 'rows') return `{ ${s.bodyRows.map((r) => r.name).join(', ')} }`;
  if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole') return 'body';
  return null;
};

/** 응답 반환부 (ky). varName = 응답 객체 */
function kyReturn(s: Spec, pad: string): string[] {
  if (s.respKind === 'void') return s.isMutation ? [] : [`${pad}return null;`];
  if (s.respKind === 'text') return [`${pad}return response.text();`];
  if (s.wrapper) {
    return [`${pad}const result = await response.json<${wireRespExpr(s)}>();`, `${pad}return ${access('result', s.wrapper.key)};`];
  }
  return [`${pad}return response.json<${s.respExpr}>();`];
}

const docLines = (s: Spec, withParams: boolean) => [
  s.desc || `${s.fnName}`,
  ...(withParams ? positionalArgs(s).map((a) => `@param ${a.name}${a.desc ? ` - ${a.desc}` : ''}`) : []),
  `API Spec: ${s.method} ${s.rawPath}${s.queryParams.length ? `?${s.queryParams.map((q) => `${q.name}={${q.name}}`).join('&')}` : ''}`,
];

/* ─────────────────────────────── L1 ─────────────────────────────── */
function level1(s: Spec): string {
  const args = positionalArgs(s);
  const [queryLines, querySuffix] = fetchQuery(s, '  ');
  const url = strLit(fillPath(s.fullPath, (n) => n) + querySuffix);
  const json = positionalJson(s);
  const init =
    s.method === 'GET'
      ? ''
      : json
        ? `, {\n    method: '${s.method}',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify(${json}),\n  }`
        : `, { method: '${s.method}' }`;
  const ret =
    s.respKind === 'void'
      ? s.isMutation
        ? []
        : ['  return null;']
      : s.respKind === 'text'
        ? ['  return res.text();']
        : s.wrapper
          ? [`  const result: ${wireRespExpr(s)} = await res.json();`, `  return ${access('result', s.wrapper.key)};`]
          : ['  return res.json();'];
  return [
    `// ${s.desc ? `${s.desc} — ` : ''}${s.method} ${s.rawPath}`,
    `export async function ${s.fnName}(${sigOf(args)}): Promise<${s.respExpr}> {`,
    ...queryLines,
    `  const res = await fetch(${url}${init});`,
    "  if (!res.ok) throw new Error(`요청 실패: ${res.status}`);",
    ...ret,
    '}',
  ].join('\n');
}

/* ─────────────────────────── L2 / L3 공통 본문 ─────────────────────────── */
function positionalBody(s: Spec, pad: string): string[] {
  const url = strLit(fillPath(s.relPath, (n) => n) + inlineQuery(s));
  const json = positionalJson(s);
  const opts = [kySearchParams(s, false), json ? `json: ${json}` : null].filter(Boolean);
  const call = `${s.settings.apiClientCall}.${kyMethod(s.method)}(${url}${opts.length ? `, { ${opts.join(', ')} }` : ''})`;
  const pre = hasArrayQuery(s) ? searchParamLines(s, pad, 'searchParams') : [];
  if (s.respKind === 'void') return [...pre, `${pad}await ${call};`, ...(s.isMutation ? [] : [`${pad}return null;`])];
  return [...pre, `${pad}const response = await ${call};`, ...kyReturn(s, pad)];
}

function level2(s: Spec): string {
  const args = positionalArgs(s);
  return [
    jsdoc([s.desc || null, `${s.method} ${s.rawPath}`]).trimEnd(),
    `export const ${s.fnName} = async (${sigOf(args)}): Promise<${s.respExpr}> => {`,
    ...positionalBody(s, '  '),
    '};',
  ].join('\n');
}

function entry3(s: Spec): string {
  const args = positionalArgs(s);
  return [
    jsdoc(docLines(s, true), '  ').trimEnd(),
    `  ${s.fnName}: async (${sigOf(args)}): Promise<${s.respExpr}> => {`,
    ...positionalBody(s, '    '),
    '  },',
  ].join('\n');
}

/* ─────────────────────────── L4 / L5 공통 본문 ─────────────────────────── */
function objectBody(s: Spec, pad: string, endpointExpr: string | null): string[] {
  const lines: string[] = [];
  const pq = [...s.pathParams, ...s.queryParams].map((r) => r.name);
  let jsonExpr: string | null = null;

  if (s.paramsArgType) {
    if (pq.length) {
      if (s.bodyMode === 'rows' || s.bodyMode === 'exampleFields') {
        lines.push(`const { ${[...pq, '...body'].join(', ')} } = params;`);
        jsonExpr = 'body';
      } else if (s.bodyMode === 'exampleWhole') {
        lines.push(`const { ${[...pq, 'body'].join(', ')} } = params;`);
        jsonExpr = 'body';
      } else lines.push(`const { ${pq.join(', ')} } = params;`);
    } else if (s.bodyMode === 'exampleWhole') jsonExpr = 'params.body';
    else if (s.bodyMode !== 'none') jsonExpr = 'params';
  }

  const url = endpointExpr ?? strLit(fillPath(s.relPath, (n) => `encodeURIComponent(${n})`));
  const opts: string[] = [];
  const sp = kySearchParams(s, true);
  if (sp) opts.push(`${sp},`);
  if (hasArrayQuery(s)) lines.push(...searchParamLines(s, '', 'searchParams'));
  if (jsonExpr) opts.push(`json: ${jsonExpr},`);
  if (!s.isMutation) opts.push('signal,');
  const optStr = opts.length ? `, {\n${opts.map((o) => `${pad}  ${o}`).join('\n')}\n${pad}}` : '';
  const call = `${s.settings.apiClientCall}.${kyMethod(s.method)}(${url}${optStr})`;

  if (s.respKind === 'void') return [...lines.map((l) => pad + l), `${pad}await ${call};`, ...(s.isMutation ? [] : [`${pad}return null;`])];
  lines.push(`const response = await ${call};`);
  const out = lines.map((l) => pad + l);

  // L5: 런타임 구조 검증
  const guardable = s.level >= 5 && s.respKind === 'json' && s.respModel && s.respExpr !== 'unknown';
  if (guardable) {
    const check = checkExpr(s.respModel!, s.respModel!.root, 'data');
    if (s.wrapper) {
      out.push(`${pad}const result = await response.json<ApiResponse<unknown>>();`);
      out.push(`${pad}const data = ${access('result', s.wrapper.key)};`);
    } else out.push(`${pad}const data: unknown = await response.json();`);
    out.push(`${pad}if (!${/^[\w$.]+\([\w$.]*\)$/.test(check) ? check : `(${check})`}) warnShape('${s.apiObj}.${s.fnName}', data);`);
    out.push(`${pad}return data as ${s.respExpr};`);
    return out;
  }
  return [...out, ...kyReturn(s, pad)];
}

function objectSig(s: Spec) {
  const parts: string[] = [];
  if (s.paramsArgType) parts.push(`params: ${s.paramsArgType}`);
  if (!s.isMutation) parts.push('signal?: AbortSignal');
  return parts.join(', ');
}

function entry4(s: Spec): string {
  return [
    jsdoc([
      s.desc || s.fnName,
      s.paramsArgType ? '@param params - 요청 파라미터' : null,
      !s.isMutation ? '@param signal - React Query 가 넘겨주는 취소 시그널 (컴포넌트 언마운트 시 요청 취소)' : null,
      `API Spec: ${s.method} ${s.rawPath}`,
    ], '  ').trimEnd(),
    `  ${s.fnName}: async (${objectSig(s)}): Promise<${s.respExpr}> => {`,
    ...objectBody(s, '    ', null),
    '  },',
  ].join('\n');
}

const endpointsName = (s: Spec) => `${s.domain.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase()}_ENDPOINTS`;

const endpointLine = (s: Spec) =>
  s.pathParams.length
    ? `  ${s.fnName}: (${s.pathParams.map((p) => `${p.name}: ${p.type}`).join(', ')}) =>\n    ${strLit(fillPath(s.relPath, (n) => `encodeURIComponent(${n})`))},`
    : `  ${s.fnName}: ${strLit(s.relPath)},`;

const needsWarn = (s: Spec) => s.respKind === 'json' && !!s.respModel && s.respExpr !== 'unknown';

const WARN_SHAPE =
  "/** 개발 환경에서 응답 구조가 타입 정의와 다르면 경고 (운영에서는 무시) */\nconst warnShape = (where: string, data: unknown) => {\n  if (process.env.NODE_ENV !== 'production') {\n    console.warn(`[${where}] 응답 구조가 타입 정의와 다릅니다.`, data);\n  }\n};";

function entry5(s: Spec): string {
  const ENDPOINTS = endpointsName(s);
  const endpointExpr = s.pathParams.length
    ? `${ENDPOINTS}.${s.fnName}(${s.pathParams.map((p) => p.name).join(', ')})`
    : `${ENDPOINTS}.${s.fnName}`;
  const exampleCall = s.isMutation
    ? `const { mutate } = ${s.hookName}(); mutate(${s.paramsArgType ? '{ ... }' : ''});`
    : `const { data } = ${s.hookName}(${s.paramsArgType ? '{ ... }' : ''});`;
  return [
    jsdoc([
      s.desc || s.fnName,
      s.paramsArgType ? '@param params - 요청 파라미터' : null,
      !s.isMutation ? '@param signal - 요청 취소 시그널 (React Query 연동)' : null,
      `API Spec: ${s.method} ${s.rawPath}`,
      `@returns ${s.respExpr}`,
      `@example ${exampleCall}`,
    ], '  ').trimEnd(),
    `  ${s.fnName}: async (${objectSig(s)}): Promise<${s.respExpr}> => {`,
    ...objectBody(s, '    ', endpointExpr),
    '  },',
  ].join('\n');
}

/** 같은 도메인끼리 묶기 (처음 나온 순서 유지) */
export function groupByDomain<T extends { domain: string }>(items: T[]): T[][] {
  const map = new Map<string, T[]>();
  for (const it of items) {
    if (!map.has(it.domain)) map.set(it.domain, []);
    map.get(it.domain)!.push(it);
  }
  return [...map.values()];
}

/** 파일 하나에 들어갈 import 할 이름 — 도메인별 타입 파일 */
export interface TypeSource {
  from: string;
  typeNames: string[];
  guardNames: string[];
}

/**
 * api 파일 조립. 여러 API 를 쌓으면 도메인 객체(xxxApi) · 엔드포인트 상수에 항목이 추가된다.
 * sources: 이 파일이 import 할 타입 파일들 (도메인 순서대로)
 */
export function assembleApi(specs: Spec[], sources: TypeSource[]): string {
  const L = specs[0].level;
  let body: string;
  if (L <= 2) body = specs.map((s) => (L === 1 ? level1(s) : level2(s))).join('\n\n');
  else {
    const groups = groupByDomain(specs);
    const entry = L === 3 ? entry3 : L === 4 ? entry4 : entry5;
    const objects = groups.map((g) => `export const ${g[0].apiObj} = {\n${g.map(entry).join('\n')}\n};`);
    if (L < 5) body = objects.join('\n\n');
    else {
      const endpoints = groups.map(
        (g) => `/** 엔드포인트 경로 모음 — 경로 변경 시 이곳만 수정 */\nconst ${endpointsName(g[0])} = {\n${g.map(endpointLine).join('\n')}\n} as const;`,
      );
      body = [...endpoints, specs.some(needsWarn) ? WARN_SHAPE : '', ...objects].filter(Boolean).join('\n\n');
    }
  }
  const imports = [
    L >= 2 ? specs[0].settings.apiClientImport : '',
    ...sources.flatMap((src) => [importLine(body, src.guardNames, src.from, false), importLine(body, src.typeNames, src.from, true)]),
  ].filter(Boolean);
  return joinBlocks(imports.join('\n'), body);
}
