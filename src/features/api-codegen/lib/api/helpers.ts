/** API 호출 함수 생성 헬퍼 (쿼리스트링 · ky 옵션 · 반환식 · 주석) */
import { access, isArrayType, isFileType, positionalArgs, type Spec, wireRespExpr } from '@/entities/api';

export const kyMethod = (m: Spec['method']) => m.toLowerCase();

/** 값을 넣지 않으면 생략되는 선택 쿼리가 있는지 */
export const hasOptionalQuery = (s: Spec) => s.queryParams.some((q) => !q.required);

/** 같은 키를 여러 번 보내는 배열 쿼리가 있는지 */
export const hasArrayQuery = (s: Spec) => s.queryParams.some((q) => isArrayType(q.type));

/**
 * URLSearchParams 를 한 줄씩 채우는 코드.
 * 필수 값은 set, 선택 값은 있을 때만, 배열은 값마다 append (ids=1&ids=2)
 */
export function searchParamLines(s: Spec, pad: string, v: string): string[] {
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
export const inlineQuery = (s: Spec) =>
  s.queryParams.length && !hasOptionalQuery(s) && !hasArrayQuery(s)
    ? `?${s.queryParams.map((q) => `${q.name}=\${${q.name}}`).join('&')}`
    : '';

/**
 * L1: 선택 쿼리가 있으면 URLSearchParams 로 값이 있는 것만 붙인다.
 * 반환: [쿼리 조립 줄들, URL 뒤에 붙일 템플릿 조각]
 */
export function fetchQuery(s: Spec, pad: string): [string[], string] {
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
export const kySearchParams = (s: Spec, always: boolean) => {
  if (!s.queryParams.length) return null;
  if (hasArrayQuery(s)) return 'searchParams';
  if (!always && !hasOptionalQuery(s)) return null;
  return `searchParams: { ${s.queryParams.map((q) => q.name).join(', ')} }`;
};

/** FormData 변수 이름 — 같은 이름의 파라미터가 있으면 피한다 */
export const formDataName = (s: Spec) => ([...s.posArgs, ...s.bodyRows].some((r) => r.name === 'formData') ? 'multipartBody' : 'formData');

/**
 * FormData 를 한 줄씩 채우는 코드 (파일 업로드).
 * 선택 값은 있을 때만, 배열은 값마다 같은 이름으로 append (files=…&files=…)
 */
export function formDataLines(s: Spec, pad: string): string[] {
  const v = formDataName(s);
  const text = (type: string, x: string) => (isFileType(type) || type.startsWith('string') ? x : `String(${x})`);
  const lines = [`${pad}// multipart/form-data — Content-Type 은 직접 적지 않는다 (브라우저가 경계값과 함께 붙인다)`, `${pad}const ${v} = new FormData();`];
  for (const r of s.bodyRows) {
    if (isArrayType(r.type)) lines.push(`${pad}for (const value of ${r.required ? r.name : `${r.name} ?? []`}) ${v}.append('${r.name}', ${text(r.type, 'value')});`);
    else lines.push(`${pad}${r.required ? '' : `if (${r.name} !== undefined) `}${v}.append('${r.name}', ${text(r.type, r.name)});`);
  }
  return lines;
}

/** 위치 인자 방식의 json body 식 */
export const positionalJson = (s: Spec): string | null => {
  if (s.multipart) return null;
  if (s.bodyMode === 'rows') return `{ ${s.bodyRows.map((r) => r.name).join(', ')} }`;
  if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole') return 'body';
  return null;
};

/** 응답 반환부 (ky). varName = 응답 객체 */
export function kyReturn(s: Spec, pad: string): string[] {
  if (s.respKind === 'void') return s.isMutation ? [] : [`${pad}return null;`];
  if (s.respKind === 'text') return [`${pad}return response.text();`];
  if (s.respKind === 'blob') return [`${pad}return response.blob();`];
  if (s.wrapper) {
    return [`${pad}const result = await response.json<${wireRespExpr(s)}>();`, `${pad}return ${access('result', s.wrapper.key)};`];
  }
  return [`${pad}return response.json<${s.respExpr}>();`];
}

export const docLines = (s: Spec, withParams: boolean) => [
  s.desc || `${s.fnName}`,
  ...(withParams ? positionalArgs(s).map((a) => `@param ${a.name}${a.desc ? ` - ${a.desc}` : ''}`) : []),
  `API Spec: ${s.method} ${s.rawPath}${s.queryParams.length ? `?${s.queryParams.map((q) => `${q.name}={${q.name}}`).join('&')}` : ''}`,
];
