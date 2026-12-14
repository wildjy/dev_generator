import { fillPath, importLine, joinBlocks, jsdoc, strLit } from './codeUtil';
import { access } from './naming';
import { checkExpr } from './printType';
import type { Spec } from './spec';
import { positionalArgs, sigOf, wireRespExpr } from './spec';

const kyMethod = (m: Spec['method']) => m.toLowerCase();

/** L1~L3: 쿼리스트링을 템플릿에 직접 붙인다 */
const inlineQuery = (s: Spec) =>
  s.queryParams.length
    ? `?${s.queryParams.map((q) => `${q.name}=\${${q.required ? q.name : `${q.name} ?? ''`}}`).join('&')}`
    : '';

/** 위치 인자 방식의 json body 식 */
const positionalJson = (s: Spec): string | null => {
  if (s.bodyMode === 'rows') return `{ ${s.bodyRows.map((r) => r.name).join(', ')} }`;
  if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole') return 'body';
  return null;
};

/** 응답 반환부 (ky). varName = 응답 객체 */
function kyReturn(s: Spec, pad: string): string[] {
  if (s.respKind === 'void') return [];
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
  const url = strLit(fillPath(s.fullPath, (n) => n) + inlineQuery(s));
  const json = positionalJson(s);
  const init =
    s.method === 'GET'
      ? ''
      : json
        ? `, {\n    method: '${s.method}',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify(${json}),\n  }`
        : `, { method: '${s.method}' }`;
  const ret =
    s.respKind === 'void'
      ? []
      : s.respKind === 'text'
        ? ['  return res.text();']
        : s.wrapper
          ? [`  const result: ${wireRespExpr(s)} = await res.json();`, `  return ${access('result', s.wrapper.key)};`]
          : ['  return res.json();'];
  return [
    `// ${s.desc ? `${s.desc} — ` : ''}${s.method} ${s.rawPath}`,
    `export async function ${s.fnName}(${sigOf(args)}): Promise<${s.respExpr}> {`,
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
  const call = `${s.settings.apiClientCall}.${kyMethod(s.method)}(${url}${json ? `, { json: ${json} }` : ''})`;
  if (s.respKind === 'void') return [`${pad}await ${call};`];
  return [`${pad}const response = await ${call};`, ...kyReturn(s, pad)];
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

function level3(s: Spec): string {
  const args = positionalArgs(s);
  return [
    `export const ${s.apiObj} = {`,
    jsdoc(docLines(s, true), '  ').trimEnd(),
    `  ${s.fnName}: async (${sigOf(args)}): Promise<${s.respExpr}> => {`,
    ...positionalBody(s, '    '),
    '  },',
    '};',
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
  if (s.queryParams.length) opts.push(`searchParams: { ${s.queryParams.map((q) => q.name).join(', ')} },`);
  if (jsonExpr) opts.push(`json: ${jsonExpr},`);
  if (!s.isMutation) opts.push('signal,');
  const optStr = opts.length ? `, {\n${opts.map((o) => `${pad}  ${o}`).join('\n')}\n${pad}}` : '';
  const call = `${s.settings.apiClientCall}.${kyMethod(s.method)}(${url}${optStr})`;

  if (s.respKind === 'void') return [...lines.map((l) => pad + l), `${pad}await ${call};`];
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

function level4(s: Spec): string {
  return [
    `export const ${s.apiObj} = {`,
    jsdoc([
      s.desc || s.fnName,
      s.paramsArgType ? '@param params - 요청 파라미터' : null,
      !s.isMutation ? '@param signal - React Query 가 넘겨주는 취소 시그널 (컴포넌트 언마운트 시 요청 취소)' : null,
      `API Spec: ${s.method} ${s.rawPath}`,
    ], '  ').trimEnd(),
    `  ${s.fnName}: async (${objectSig(s)}): Promise<${s.respExpr}> => {`,
    ...objectBody(s, '    ', null),
    '  },',
    '};',
  ].join('\n');
}

function level5(s: Spec): string {
  const ENDPOINTS = `${s.domain.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase()}_ENDPOINTS`;
  const ep = s.pathParams.length
    ? `  ${s.fnName}: (${s.pathParams.map((p) => `${p.name}: ${p.type}`).join(', ')}) =>\n    ${strLit(fillPath(s.relPath, (n) => `encodeURIComponent(${n})`))},`
    : `  ${s.fnName}: ${strLit(s.relPath)},`;
  const endpointExpr = s.pathParams.length
    ? `${ENDPOINTS}.${s.fnName}(${s.pathParams.map((p) => p.name).join(', ')})`
    : `${ENDPOINTS}.${s.fnName}`;
  const needsWarn = s.respKind === 'json' && !!s.respModel && s.respExpr !== 'unknown';

  const exampleCall = s.isMutation
    ? `const { mutate } = ${s.hookName}(); mutate(${s.paramsArgType ? '{ ... }' : ''});`
    : `const { data } = ${s.hookName}(${s.paramsArgType ? '{ ... }' : ''});`;

  return [
    `/** 엔드포인트 경로 모음 — 경로 변경 시 이곳만 수정 */\nconst ${ENDPOINTS} = {\n${ep}\n} as const;`,
    needsWarn
      ? "/** 개발 환경에서 응답 구조가 타입 정의와 다르면 경고 (운영에서는 무시) */\nconst warnShape = (where: string, data: unknown) => {\n  if (process.env.NODE_ENV !== 'production') {\n    console.warn(`[${where}] 응답 구조가 타입 정의와 다릅니다.`, data);\n  }\n};"
      : '',
    [
      `export const ${s.apiObj} = {`,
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
      '};',
    ].join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function genApi(s: Spec, typeNames: string[], guardNames: string[]): string {
  const body = [level1, level2, level3, level4, level5][s.level - 1](s);
  const imports = [
    s.level >= 2 ? s.settings.apiClientImport : '',
    importLine(body, guardNames, s.typesImport, false),
    importLine(body, typeNames, s.typesImport, true),
  ].filter(Boolean);
  return joinBlocks(imports.join('\n'), body);
}
