/** 레벨별 API 호출 함수 본문 (L1 fetch · L2/L3 ky · L4/L5 객체 인자) */
import { access, checkExpr, positionalArgs, sigOf, type Spec, wireRespExpr } from '@/entities/api';
import { fillPath, jsdoc, strLit } from '../codeUtil';
import { docLines, fetchQuery, formDataLines, formDataName, hasArrayQuery, inlineQuery, kyMethod, kyReturn, kySearchParams, positionalJson, searchParamLines } from './helpers';

/* ─────────────────────────────── L1 ─────────────────────────────── */
export function level1(s: Spec): string {
  const args = positionalArgs(s);
  const [queryLines, querySuffix] = fetchQuery(s, '  ');
  const url = strLit(fillPath(s.fullPath, (n) => n) + querySuffix);
  const json = positionalJson(s);
  const init =
    s.method === 'GET'
      ? ''
      : s.multipart
        ? `, { method: '${s.method}', body: ${formDataName(s)} }`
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
        : s.respKind === 'blob'
          ? ['  return res.blob();']
        : s.wrapper
          ? [`  const result: ${wireRespExpr(s)} = await res.json();`, `  return ${access('result', s.wrapper.key)};`]
          : ['  return res.json();'];
  return [
    `// ${s.desc ? `${s.desc} — ` : ''}${s.method} ${s.rawPath}`,
    `export async function ${s.fnName}(${sigOf(args)}): Promise<${s.respExpr}> {`,
    ...queryLines,
    ...(s.multipart ? formDataLines(s, '  ') : []),
    `  const res = await fetch(${url}${init});`,
    "  if (!res.ok) throw Object.assign(new Error(`요청 실패: ${res.status}`), { status: res.status });",
    ...ret,
    '}',
  ].join('\n');
}

/* ─────────────────────────── L2 / L3 공통 본문 ─────────────────────────── */
export function positionalBody(s: Spec, pad: string): string[] {
  const url = strLit(fillPath(s.relPath, (n) => n) + inlineQuery(s));
  const json = positionalJson(s);
  const opts = [kySearchParams(s, false), s.multipart ? `body: ${formDataName(s)}` : json ? `json: ${json}` : null].filter(Boolean);
  const call = `${s.settings.apiClientCall}.${kyMethod(s.method)}(${url}${opts.length ? `, { ${opts.join(', ')} }` : ''})`;
  const pre = [...(hasArrayQuery(s) ? searchParamLines(s, pad, 'searchParams') : []), ...(s.multipart ? formDataLines(s, pad) : [])];
  if (s.respKind === 'void') return [...pre, `${pad}await ${call};`, ...(s.isMutation ? [] : [`${pad}return null;`])];
  return [...pre, `${pad}const response = await ${call};`, ...kyReturn(s, pad)];
}

export function level2(s: Spec): string {
  const args = positionalArgs(s);
  return [
    jsdoc([s.desc || null, `${s.method} ${s.rawPath}`]).trimEnd(),
    `export const ${s.fnName} = async (${sigOf(args)}): Promise<${s.respExpr}> => {`,
    ...positionalBody(s, '  '),
    '};',
  ].join('\n');
}

export function entry3(s: Spec): string {
  const args = positionalArgs(s);
  return [
    jsdoc(docLines(s, true), '  ').trimEnd(),
    `  ${s.fnName}: async (${sigOf(args)}): Promise<${s.respExpr}> => {`,
    ...positionalBody(s, '    '),
    '  },',
  ].join('\n');
}

/* ─────────────────────────── L4 / L5 공통 본문 ─────────────────────────── */
export function objectBody(s: Spec, pad: string, endpointExpr: string | null): string[] {
  const lines: string[] = [];
  const pq = [...s.pathParams, ...s.queryParams].map((r) => r.name);
  let jsonExpr: string | null = null;

  if (s.multipart) lines.push(`const { ${[...pq, ...s.bodyRows.map((r) => r.name)].join(', ')} } = params;`);
  else if (s.paramsArgType) {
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
  if (s.multipart) {
    lines.push(...formDataLines(s, ''));
    opts.push(`body: ${formDataName(s)},`);
  }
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
      out.push(`${pad}const result = await response.json<${s.wrapper.sharedName}<unknown>>();`);
      out.push(`${pad}const data = ${access('result', s.wrapper.key)};`);
    } else out.push(`${pad}const data: unknown = await response.json();`);
    out.push(`${pad}if (!${/^[\w$.]+\([\w$.]*\)$/.test(check) ? check : `(${check})`}) warnShape('${s.apiObj}.${s.fnName}', data);`);
    out.push(`${pad}return data as ${s.respExpr};`);
    return out;
  }
  return [...out, ...kyReturn(s, pad)];
}

export function objectSig(s: Spec) {
  const parts: string[] = [];
  if (s.paramsArgType) parts.push(`params: ${s.paramsArgType}`);
  if (!s.isMutation) parts.push('signal?: AbortSignal');
  return parts.join(', ');
}

export function entry4(s: Spec): string {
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

export const endpointsName = (s: Spec) => `${s.domain.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase()}_ENDPOINTS`;

export const endpointLine = (s: Spec) =>
  s.pathParams.length
    ? `  ${s.fnName}: (${s.pathParams.map((p) => `${p.name}: ${p.type}`).join(', ')}) =>\n    ${strLit(fillPath(s.relPath, (n) => `encodeURIComponent(${n})`))},`
    : `  ${s.fnName}: ${strLit(s.relPath)},`;

export const needsWarn = (s: Spec) => s.respKind === 'json' && !!s.respModel && s.respExpr !== 'unknown';

export const WARN_SHAPE =
  "/** 개발 환경에서 응답 구조가 타입 정의와 다르면 경고 (운영에서는 무시) */\nconst warnShape = (where: string, data: unknown) => {\n  if (process.env.NODE_ENV !== 'production') {\n    console.warn(`[${where}] 응답 구조가 타입 정의와 다릅니다.`, data);\n  }\n};";

export function entry5(s: Spec): string {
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
