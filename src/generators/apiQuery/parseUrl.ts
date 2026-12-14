import type { HttpMethod, ParamType } from './model';
import { METHODS } from './model';
import { camelCase, startsWithVerb } from './naming';

export interface ParsedUrl {
  method?: HttpMethod;
  /** origin, query 제외한 경로 (원본 그대로, 예: /api/v1/products/{productId}/reviews) */
  path: string;
  /** origin 포함 원본 (query 제외) — L1 fetch 용 */
  fullPath: string;
  pathParams: string[];
  queryParams: { name: string; type: ParamType }[];
}

const PATH_PARAM = /\{([A-Za-z_$][\w$]*)\}|:([A-Za-z_$][\w$]*)/g;

/**
 * 붙여넣은 URL 텍스트를 해석한다.
 * 지원 형태:
 *   GET /api/v1/products?categoryId={categoryId}
 *   https://host/api/v1/products/{productId}/reviews?page=1
 *   products/:productId/reviews
 */
export function parseUrl(raw: string): ParsedUrl {
  let text = raw.trim().split(/\s*\n\s*/).join(' ');
  let method: HttpMethod | undefined;
  const m = /^(GET|POST|PUT|PATCH|DELETE)\s+/i.exec(text);
  if (m) {
    method = m[1].toUpperCase() as HttpMethod;
    text = text.slice(m[0].length).trim();
  }
  text = text.split(/\s+/)[0] ?? '';

  const [beforeHash] = text.split('#');
  const qIdx = beforeHash.indexOf('?');
  const fullPath = qIdx >= 0 ? beforeHash.slice(0, qIdx) : beforeHash;
  const query = qIdx >= 0 ? beforeHash.slice(qIdx + 1) : '';
  const path = fullPath.replace(/^[a-z]+:\/\/[^/]+/i, '') || '/';

  const pathParams: string[] = [];
  for (const mm of path.matchAll(PATH_PARAM)) {
    const name = mm[1] ?? mm[2];
    if (name && !pathParams.includes(name)) pathParams.push(name);
  }

  const queryParams: ParsedUrl['queryParams'] = [];
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const [k, v = ''] = pair.split('=');
    const name = decodeURIComponent(k).trim();
    if (!name || queryParams.some((q) => q.name === name)) continue;
    const val = decodeURIComponent(v);
    const type: ParamType = /^-?\d+(\.\d+)?$/.test(val) ? 'number' : /^(true|false)$/.test(val) ? 'boolean' : 'string';
    queryParams.push({ name, type });
  }

  return { method: method && METHODS.includes(method) ? method : undefined, path, fullPath, pathParams, queryParams };
}

/** '{x}' 와 ':x' 를 '{x}' 로 통일하고 prefix / 선행 슬래시 제거 → ky 상대경로 */
export function toRelativePath(path: string, stripPrefix: string): string {
  let p = path.replace(PATH_PARAM, (_, a, b) => `{${a ?? b}}`);
  const prefix = stripPrefix.trim().replace(/\/+$/, '');
  if (prefix) {
    const norm = prefix.startsWith('/') ? prefix : `/${prefix}`;
    const pp = p.startsWith('/') ? p : `/${p}`;
    if (pp === norm) p = '';
    else if (pp.startsWith(`${norm}/`)) p = pp.slice(norm.length);
  }
  return p.replace(/^\/+/, '');
}

/** 경로 → 함수명 제안. GET /products/{productId}/reviews → getReviews */
export function suggestFnName(path: string, method: HttpMethod, isMutation: boolean): string {
  const segs = path
    .split('/')
    .filter((s) => s && !/^\{.*\}$/.test(s) && !s.startsWith(':'))
    .filter((s) => !/^(api|v\d+)$/i.test(s));
  const last = segs[segs.length - 1] ?? 'data';
  const base = camelCase(last);
  if (startsWithVerb(base)) return base;
  const verb =
    method === 'GET' ? 'get'
    : method === 'DELETE' ? 'delete'
    : method === 'PUT' || method === 'PATCH' ? 'update'
    : isMutation ? 'save'
    : 'get';
  return camelCase(`${verb} ${last}`);
}
