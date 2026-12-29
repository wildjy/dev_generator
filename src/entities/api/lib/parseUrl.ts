import { METHOD_PATTERN, METHODS } from '../model/constants';
import type { HttpMethod, ParamType } from '../model/types';
import { camelCase, singular, startsWithVerb, words } from './naming';

export interface ParsedUrl {
  method?: HttpMethod;
  /** origin, query 제외한 경로 (원본 그대로, 예: /api/v1/products/{productId}/reviews) */
  path: string;
  /** origin 포함 원본 (query 제외) — L1 fetch 용 */
  fullPath: string;
  pathParams: string[];
  queryParams: { name: string; type: ParamType; example: string }[];
  /** curl 의 -d / --data 본문 */
  body?: string;
  /** curl 명령을 해석했는지 */
  fromCurl: boolean;
  /** 입력을 "METHOD url" 한 줄로 정리한 것 (curl → 일반 형태) */
  normalized: string;
}

const PATH_PARAM = /\{([A-Za-z_$][\w$]*)\}|:([A-Za-z_$][\w$]*)/g;

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '));
  } catch {
    return s;
  }
};

/** 셸 명령을 따옴표 규칙대로 단어로 나눈다 (줄 끝 \ / ^ / ` 이어쓰기 포함) */
function shellWords(cmd: string): string[] {
  const text = cmd.replace(/[\\^`]\r?\n/g, ' ');
  const out: string[] = [];
  let cur = '';
  let has = false;
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === '\\' && quote === '"' && i + 1 < text.length) cur += text[++i];
      else cur += c;
    } else if (c === '"' || c === "'") {
      quote = c;
      has = true;
    } else if (/\s/.test(c)) {
      if (has) out.push(cur);
      cur = '';
      has = false;
    } else if (c === '\\' && i + 1 < text.length) {
      cur += text[++i];
      has = true;
    } else {
      cur += c;
      has = true;
    }
  }
  if (has) out.push(cur);
  return out;
}

/** 값을 받는 curl 옵션 (URL 로 오인하지 않도록 건너뛴다) */
const CURL_VALUE_OPTS = new Set([
  '-X', '--request', '-H', '--header', '-d', '--data', '--data-raw', '--data-binary', '--data-ascii', '--data-urlencode',
  '--json', '-u', '--user', '-A', '--user-agent', '-e', '--referer', '-b', '--cookie', '-o', '--output', '-F', '--form',
  '-m', '--max-time', '--connect-timeout', '-x', '--proxy', '-w', '--write-out', '--url',
]);
const CURL_DATA_OPTS = new Set(['-d', '--data', '--data-raw', '--data-binary', '--data-ascii', '--json']);

/** curl 명령 → { method, url, body } */
function parseCurl(cmd: string): { method?: string; url: string; body?: string } {
  const words = shellWords(cmd).slice(1);
  let method: string | undefined;
  let url = '';
  let body: string | undefined;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const eq = w.startsWith('--') ? w.indexOf('=') : -1;
    const opt = eq > 0 ? w.slice(0, eq) : w;
    const inline = eq > 0 ? w.slice(eq + 1) : undefined;
    // -XPOST 처럼 붙여 쓴 짧은 옵션
    const short = /^-[XdH]./.test(w) ? w.slice(0, 2) : null;
    const value = () => inline ?? (short ? w.slice(2) : words[++i]);
    const name = short ?? opt;
    if (name === '-X' || name === '--request') method = value();
    else if (CURL_DATA_OPTS.has(name)) body = value();
    else if (name === '--url') url = value() ?? url;
    else if (CURL_VALUE_OPTS.has(name)) value();
    else if (!w.startsWith('-') && !url) url = w;
  }
  if (!method && body !== undefined) method = 'POST';
  return { method, url, body };
}

/**
 * 붙여넣은 URL 텍스트를 해석한다.
 * 지원 형태:
 *   GET /api/v1/products?categoryId={categoryId}
 *   https://host/api/v1/products/{productId}/reviews?page=1
 *   products/:productId/reviews
 *   curl -X 'GET' 'https://host/api/v1/products?ids=1&ids=2' -H 'accept: application/json'
 * 같은 쿼리 키가 여러 번 나오면 배열(string[] / number[]) 로 본다.
 */
export function parseUrl(raw: string): ParsedUrl {
  let text = raw.trim();
  let method: string | undefined;
  let body: string | undefined;
  const fromCurl = /^curl\s/i.test(text);
  if (fromCurl) {
    const c = parseCurl(text);
    method = c.method;
    body = c.body;
    text = c.url;
  } else {
    text = text.split(/\s*\n\s*/).join(' ');
    const m = new RegExp(`^(${METHOD_PATTERN})\\s+`, 'i').exec(text);
    if (m) {
      method = m[1];
      text = text.slice(m[0].length).trim();
    }
    text = text.split(/\s+/)[0] ?? '';
  }
  text = text.replace(/^['"]|['"]$/g, '');
  const httpMethod = method && METHODS.includes(method.toUpperCase() as HttpMethod) ? (method.toUpperCase() as HttpMethod) : undefined;

  const [beforeHash] = text.split('#');
  const qIdx = beforeHash.indexOf('?');
  // 인코딩된 {x} (%7Bx%7D) 도 경로 파라미터로 인식
  const fullPath = (qIdx >= 0 ? beforeHash.slice(0, qIdx) : beforeHash).replace(/%7B/gi, '{').replace(/%7D/gi, '}');
  const query = qIdx >= 0 ? beforeHash.slice(qIdx + 1) : '';
  const path = fullPath.replace(/^[a-z]+:\/\/[^/]+/i, '') || '/';

  const pathParams: string[] = [];
  for (const mm of path.matchAll(PATH_PARAM)) {
    const name = mm[1] ?? mm[2];
    if (name && !pathParams.includes(name)) pathParams.push(name);
  }

  // 키별 값 모으기 (순서 유지)
  const grouped = new Map<string, string[]>();
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const i = pair.indexOf('=');
    const name = safeDecode(i >= 0 ? pair.slice(0, i) : pair)
      .trim()
      .replace(/\[\]$/, ''); // ids[]=1&ids[]=2 형태
    if (!name) continue;
    const val = safeDecode(i >= 0 ? pair.slice(i + 1) : '');
    grouped.set(name, [...(grouped.get(name) ?? []), val]);
  }
  const queryParams: ParsedUrl['queryParams'] = [];
  const isNum = (v: string) => /^-?\d+(\.\d+)?$/.test(v);
  for (const [name, vals] of grouped) {
    const real = vals.filter((v) => v !== '' && !/^\{.*\}$/.test(v));
    const many = vals.length > 1;
    const allNum = real.length > 0 && real.every(isNum);
    const type: ParamType = many
      ? allNum ? 'number[]' : 'string[]'
      : allNum ? 'number'
      : real.length && real.every((v) => /^(true|false)$/.test(v)) ? 'boolean'
      : 'string';
    queryParams.push({ name, type, example: real.join(', ') });
  }

  const normQuery = query ? `?${query}` : '';
  const normalized = `${httpMethod ? `${httpMethod} ` : ''}${fullPath}${normQuery}`;
  return { method: httpMethod, path, fullPath, pathParams, queryParams, body, fromCurl, normalized };
}

/**
 * 설정한 공통 prefix 가 이 주소에 없는지 — 없으면 생성 코드가 prefix + 주소로 요청한다.
 * 다른 프로젝트(예: Swagger 연결로 채운 prefix)의 설정이 남아 있을 때 주로 생긴다.
 */
export function prefixMissing(path: string, stripPrefix: string): boolean {
  const prefix = stripPrefix.trim().replace(/\/+$/, '');
  if (!prefix || !path.trim()) return false;
  const norm = prefix.startsWith('/') ? prefix : `/${prefix}`;
  const pp = path.startsWith('/') ? path : `/${path}`;
  return pp !== norm && !pp.startsWith(`${norm}/`);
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

const isParamSeg = (s: string) => /^\{.*\}$/.test(s) || s.startsWith(':');
const isPrefixSeg = (s: string) => /^(api|v\d+)$/i.test(s);

/**
 * 경로 → 함수명 제안.
 *   조회 : fetch + 바로 앞 조각 + 마지막 조각 — GET /order-report/distribution → fetchOrderReportDistribution
 *          앞이 {경로 값} · api · v1 이거나 마지막 조각이 이미 앞 조각을 담으면 마지막만 — GET /products/{productId}/reviews → fetchReviews
 *   변경 : save · update · delete + 마지막 조각
 * @param stripPrefix 공통 prefix — 이름에 섞이지 않게 뺀다
 */
export function suggestFnName(path: string, method: HttpMethod, isMutation: boolean, stripPrefix = ''): string {
  if (isMutation && method !== 'GET') return oldFnName(path, method, isMutation);
  const segs = toRelativePath(path, stripPrefix).split('/').filter(Boolean);
  let i = segs.length - 1;
  while (i >= 0 && (isParamSeg(segs[i]) || isPrefixSeg(segs[i]))) i--;
  const bare = (s: string) => words(s).filter((w, k) => k > 0 || !/^(get|fetch)$/i.test(w));
  const last = i >= 0 ? bare(segs[i]) : ['data'];
  const before = i > 0 && !isParamSeg(segs[i - 1]) && !isPrefixSeg(segs[i - 1]) ? bare(segs[i - 1]) : [];
  const flat = (w: string[]) => singular(w.join('').toLowerCase());
  const parent = before.length && last.join('').toLowerCase().startsWith(flat(before)) ? [] : before;
  const name = [...parent, ...last];
  return camelCase(['fetch', ...(name.length ? name : ['data'])].join(' '));
}

/** 변경 함수명 제안 — 예전 버전이 조회에 붙이던 get… 이름을 알아보는 데도 쓴다 */
export function oldFnName(path: string, method: HttpMethod, isMutation: boolean): string {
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
