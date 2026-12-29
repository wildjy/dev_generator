/**
 * "URL 분석" — 붙여넣은 주소(Swagger "GET /path?x={x}" · 전체 URL · curl)를 읽어 입력값을 채운다.
 * 화면과 분리한 순수 함수라 검증 스크립트에서도 그대로 검사한다.
 *
 * 채우는 것
 *  - 메서드 (주소에 있을 때) · 용도 (메서드에 맞게, POST 는 주소로 제안 — 같은 주소를 다시 분석하면 고른 용도를 유지)
 *  - 파라미터 행: 경로 {x} → path, 쿼리 → query (반복 키는 배열 타입). 이미 있는 행은 유지
 *  - 이미 있는 행이라도 주소가 배열로 바뀌면 타입을 배열로, 경로에 있으면 위치를 path 로 맞춘다
 *  - 함수명 · 도메인: 비어 있거나 "이전 주소에서 자동으로 만든 값" 그대로면 새 주소 기준으로 다시 제안
 *    (이전 주소 = prevUrls: 마지막으로 분석한 주소 · 현재 입력 주소. 주소 칸을 먼저 고치고 분석해도 판단되도록)
 *  - curl -d 의 JSON 본문 → 요청 본문 예시 (비어 있을 때만)
 * 지우지 않는 것: 주소에 없는 path/query 행은 보고만 하고(stale) 사용자가 "정리"로 지운다.
 */
import { type ApiInput, camelCase, emptyParam, fitPurpose, type HttpMethod, type ParamIn, type ParamRow, type ParamType, parseExample, parseUrl, type Purpose, oldFnName, suggestFnName, suggestPurpose, toRelativePath } from '@/entities/api';

export interface AnalyzeReport {
  /** curl 명령을 해석해 "METHOD url" 한 줄로 바꿨는지 */
  fromCurl: boolean;
  /** 주소에서 읽은 메서드 (없으면 undefined) */
  method?: HttpMethod;
  methodChanged: boolean;
  purpose?: { from: Purpose; to: Purpose };
  added: { name: string; in: ParamIn; type: ParamType }[];
  typeChanged: { name: string; from: ParamType; to: ParamType }[];
  movedToPath: string[];
  /** 주소에서 다시 찾은 기존 행 */
  kept: string[];
  /** 주소에 없는 path/query 행 */
  stale: { id: string; name: string; in: ParamIn }[];
  fnName?: { from: string; to: string };
  domain?: { from: string; to: string };
  bodyFilled: boolean;
  /** 주소에서 아무것도 읽지 못함 */
  empty: boolean;
}

/** 경로 → 도메인 제안. prefix · api · v1 · {x} 를 뺀 첫 조각. /api/v1/products/{id}/reviews → products */
export function suggestDomain(path: string, stripPrefix = ''): string {
  const seg = toRelativePath(path, stripPrefix)
    .split('/')
    .filter((s) => s && !/^\{.*\}$/.test(s) && !s.startsWith(':') && !/^(api|v\d+)$/i.test(s));
  return camelCase(seg[0] ?? '') || 'common';
}

/** 주소에서 자동으로 만든 함수명인지 — 용도 · 메서드를 바꾸기 전에 만든 get… 이름도 자동으로 본다 */
const isAutoFnName = (fnName: string, path: string, method: HttpMethod, stripPrefix = '') =>
  [method, 'GET' as const].some((x) => [true, false].some((m) => [suggestFnName(path, x, m, stripPrefix), suggestFnName(path, x, m), oldFnName(path, x, m)].includes(fnName)));

/** ② 에서 메서드를 바꿨을 때 — 용도를 새 메서드에 맞춘다 (같은 메서드를 다시 누르면 그대로) */
export function changeMethod(v: ApiInput, method: HttpMethod): ApiInput {
  if (method === v.method) return v;
  const { path } = parseUrl(v.url);
  // 자동으로 만든 이름(fetchOrders 등)은 이전 메서드를 따른 것이라 단서로 쓰지 않는다
  const fnName = isAutoFnName(v.fnName, path, v.method) ? '' : v.fnName;
  return { ...v, method, purpose: suggestPurpose(method, { path, fnName, description: v.description }) };
}

/** 분석한 주소의 용도 */
function analyzedPurpose(base: ApiInput, method: HttpMethod, path: string, prevUrls: string[]): Purpose {
  if (method !== 'POST') return fitPurpose(method, base.purpose);
  // 빈 주소는 경로가 '/' 로 읽히므로 '' 로 (주소가 없던 것과 다른 주소였던 것을 구분)
  const prev = prevUrls.map((u) => parseUrl(u).path.replace(/^\/$/, '')).filter((x) => x !== path);
  if (base.method === 'POST') {
    // 같은 주소를 다시 분석 → 고른 용도 유지. 빈 주소에서 직접 조회용을 골라 둔 경우도 유지
    if (!path || !prev.length) return base.purpose;
    if (prev.every((x) => !x) && base.purpose !== suggestPurpose('POST')) return base.purpose;
  }
  // 다른 주소로 바뀌었으면 남아 있는 함수명 · 설명은 이전 API 것이라 주소만 본다
  if (prev.some(Boolean)) return suggestPurpose(method, { path });
  return suggestPurpose(method, { path, fnName: isAutoFnName(base.fnName, path, base.method) ? '' : base.fnName, description: base.description });
}

export function analyzeApiUrl(
  base: ApiInput,
  raw: string,
  stripPrefix = '',
  prevUrls: string[] = [base.url],
): { next: ApiInput; report: AnalyzeReport } {
  const p = parseUrl(raw);
  const prevPaths = [...new Set(prevUrls.map((u) => parseUrl(u).path).filter(Boolean))];
  // curl 은 "METHOD url" 한 줄로 바꿔 저장한다 (헤더 등은 생성에 쓰지 않음)
  const url = p.fromCurl ? p.normalized : raw;
  const method = p.method ?? base.method;
  const purpose = analyzedPurpose(base, method, p.path.replace(/^\/$/, ''), prevUrls);

  const report: AnalyzeReport = {
    fromCurl: p.fromCurl,
    method: p.method,
    methodChanged: method !== base.method,
    purpose: purpose !== base.purpose ? { from: base.purpose, to: purpose } : undefined,
    added: [],
    typeChanged: [],
    movedToPath: [],
    kept: [],
    stale: [],
    bodyFilled: false,
    empty: !p.path && !p.pathParams.length && !p.queryParams.length,
  };

  const params: ParamRow[] = base.params.map((r) => ({ ...r }));
  const find = (name: string) => params.find((r) => r.name === name);

  for (const name of p.pathParams) {
    const row = find(name);
    if (!row) {
      params.push(emptyParam({ name, in: 'path' }));
      report.added.push({ name, in: 'path', type: 'string' });
    } else {
      report.kept.push(name);
      if (row.in !== 'path') {
        row.in = 'path';
        row.required = true;
        report.movedToPath.push(name);
      }
    }
  }
  for (const q of p.queryParams) {
    const row = find(q.name);
    if (!row) {
      params.push(emptyParam({ name: q.name, type: q.type, in: 'query' }));
      report.added.push({ name: q.name, in: 'query', type: q.type });
      continue;
    }
    if (!report.kept.includes(q.name)) report.kept.push(q.name);
    // 단일 → 배열 로만 맞춘다 (사용자가 일부러 바꾼 단일 타입 · 다른 타입은 존중)
    if (q.type.endsWith('[]') && !row.type.endsWith('[]')) {
      const to: ParamType = row.type === 'number' ? 'number[]' : row.type === 'string' ? 'string[]' : q.type;
      report.typeChanged.push({ name: q.name, from: row.type, to });
      row.type = to;
    }
  }
  const inUrl = new Set([...p.pathParams, ...p.queryParams.map((q) => q.name)]);
  report.stale = params.filter((r) => r.name.trim() && r.in !== 'body' && !inUrl.has(r.name)).map((r) => ({ id: r.id, name: r.name, in: r.in }));

  // 함수명 · 도메인: 비어 있거나 이전 주소에서 자동으로 만든 값이면 새로 제안
  let fnName = base.fnName;
  if (p.path && (!fnName.trim() || prevPaths.some((path) => isAutoFnName(fnName, path, base.method, stripPrefix)))) {
    const to = suggestFnName(p.path, method, purpose === 'mutation', stripPrefix);
    if (to !== fnName) report.fnName = { from: fnName, to };
    fnName = to;
  }
  const prevAutoDomain = prevPaths.map((path) => suggestDomain(path, stripPrefix));
  let domain = base.domain;
  if (p.path && (!domain.trim() || domain === 'common' || prevAutoDomain.includes(domain))) {
    const to = suggestDomain(p.path, stripPrefix);
    if (to !== domain) report.domain = { from: domain, to };
    domain = to;
  }

  // curl -d 본문이 JSON 이면 요청 본문 예시로 채운다
  let bodyExample = base.bodyExample;
  if (p.body && !bodyExample.trim()) {
    const r = parseExample(p.body);
    if (r.ok) {
      bodyExample = JSON.stringify(r.value, null, 2);
      report.bodyFilled = true;
    }
  }

  return { next: { ...base, url, method, purpose, params, fnName, domain, bodyExample }, report };
}
