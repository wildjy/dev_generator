/**
 * 목 서버의 목록 흉내 (UI 컴포넌트 미리 보기) — 정렬 값대로 줄을 세우고, 페이지 · 크기대로 잘라 준다.
 * 응답 예시의 행만 쓴다 (없는 행을 지어내지 않음). 정렬 값에서 필드를 알 수 없거나 행이 한 페이지보다 적으면 그대로.
 */
import { isOffsetParam, isPageParam, isSizeParam, SIZE_KEYS, type Spec, TOTAL_PAGES } from '@/entities/api';
import { eachMeta, isObj, listKeyOf, type Obj, sizeIn } from './listShape';

/** "데이터 개수" 를 정했는데 요청에 크기가 없을 때 한 페이지 개수 */
export const DEFAULT_SIZE = 10;

const SORT = /^(sort|sorting|sort_?by|sortType|sortKey|sort_?field|order_?by|ordering|order)$/i;
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** 정렬 값 → 필드 · 방향 — priceAsc · price,desc · -price · latest (없는 필드면 null) */
export function readSort(value: string, row: Obj): { key: string; desc: boolean } | null {
  const v = value.trim();
  const keys = Object.keys(row);
  if (/^(latest|newest|recent|oldest)$/i.test(v)) {
    const date = keys.find((k) => typeof row[k] === 'string' && /(At|Date|Time)$|^date$/.test(k)) ?? keys.find((k) => /^id$|Id$/.test(k));
    return date ? { key: date, desc: !/^oldest$/i.test(v) } : null;
  }
  const desc = /^-|desc$/i.test(v);
  const name = plain(v.replace(/^[-+]/, '').replace(/[\s,._:-]*(asc|desc)$/i, ''));
  const key = keys.find((k) => plain(k) === name) ?? keys.find((k) => name.length > 2 && plain(k).endsWith(name));
  return key ? { key, desc } : null;
}

function sorted(rows: unknown[], value: string): unknown[] {
  const first = rows.find(isObj);
  const by = first && value ? readSort(value, first) : null;
  if (!by) return rows;
  const get = (x: unknown) => (isObj(x) ? (x[by.key] as string | number | null | undefined) : undefined);
  return [...rows].sort((a, b) => {
    const [x, y] = [get(a), get(b)];
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
    return (x < y ? -1 : x > y ? 1 : 0) * (by.desc ? -1 : 1);
  });
}

/** 요청 값에서 이름이 맞는 첫 값 — 쿼리, 없으면 본문(JSON) */
function asked(url: URL, reqBody: string | null | undefined, ok: (n: string, v: string) => boolean): string {
  for (const [k, v] of url.searchParams) if (v && ok(k, v)) return v;
  try {
    const b: unknown = reqBody ? JSON.parse(reqBody) : null;
    const hit = isObj(b) ? Object.entries(b).find(([k, v]) => (typeof v === 'number' || (typeof v === 'string' && v)) && ok(k, String(v))) : undefined;
    return hit ? String(hit[1]) : '';
  } catch {
    return '';
  }
}
/** 요청이 바라는 한 페이지 개수 (없으면 0) */
export const askedSize = (url: URL, reqBody?: string | null) => Number(asked(url, reqBody, isSizeParam)) || 0;

export interface ListMockOptions {
  pageStart: number;
  /** 페이지로 자를지 */
  slice: boolean;
  /** 조회 조건을 담은 요청 본문 (POST 조회) */
  reqBody?: string | null;
  /** "데이터 개수" 를 정함 — 크기가 없는 요청도 페이지로 나누고, 페이지 수 · 다음 여부를 늘 맞춘다 */
  counted?: boolean;
  /** 요청 · 응답 어디에도 크기가 없을 때 화면이 정한 한 페이지 개수 */
  pageSize?: number;
}

/** 응답 본문을 요청의 정렬 · 페이지 · 크기에 맞춘다. pageStart = 첫 페이지 번호, slice = 페이지로 자를지 (더 보기 흉내는 paged.ts) */
export function listBody(spec: Spec, body: string, url: URL, o: ListMockOptions): string {
  if (!body) return body;
  // 필드와 방향을 따로 받는 API (sortBy=price & order=desc) 는 합쳐서 본다
  const isDir = (n: string, v: string) => (SORT.test(n) || /^(sort|order)?_?(dir|direction|order)$/i.test(n)) && /^(asc|desc)(ending)?$/i.test(v);
  const field = asked(url, o.reqBody, (n, v) => SORT.test(n) && !isDir(n, v));
  const dir = asked(url, o.reqBody, isDir);
  const sort = field && dir && !/(asc|desc)$/i.test(field) ? `${field},${/^d/i.test(dir) ? 'desc' : 'asc'}` : field;
  const pageAsked = asked(url, o.reqBody, isPageParam);
  const skipAsked = pageAsked ? '' : asked(url, o.reqBody, isOffsetParam);
  /** 요청의 크기 → 응답이 알려 주는 크기 (pageSize) → 화면이 정한 크기 */
  const told = (): number => {
    try {
      const b: unknown = JSON.parse(body);
      const d = spec.wrapper && isObj(b) ? b[spec.wrapper.key] : b;
      return isObj(d) ? sizeIn(d) : 0;
    } catch {
      return 0;
    }
  };
  const size = askedSize(url, o.reqBody) || (pageAsked ? told() : 0) || (o.counted && (pageAsked || skipAsked) ? o.pageSize || DEFAULT_SIZE : 0);
  // 건너뛸 개수(skip · offset)를 받는 API 는 그만큼 뒤부터
  const from = Math.max(0, skipAsked ? Number(skipAsked) || 0 : (Number(pageAsked || o.pageStart) - o.pageStart) * size);
  const page = size > 0 ? Math.floor(from / size) : 0;
  const cut = (rows: unknown[]) => (o.slice && size > 0 && rows.length > size ? rows.slice(from, from + size) : rows);
  const holder = (h: Obj): Obj => {
    const key = listKeyOf(h);
    if (!key) return h;
    const rows = sorted(h[key] as unknown[], sort);
    const out: Obj = { ...h, [key]: cut(rows) };
    for (const k of Object.keys(out)) if (skipAsked && typeof out[k] === 'number') out[k] = isOffsetParam(k) ? from : isSizeParam(k) && size ? size : out[k];
    if (o.slice && size > 0 && (o.counted || rows.length > size)) {
      const pages = Math.ceil(rows.length / size);
      return eachMeta(out, (h) => {
        for (const k of TOTAL_PAGES) if (typeof h[k] === 'number') h[k] = pages;
        // Swagger 로 만든 예시는 크기가 0 — 실제로 나눈 개수로 채운다
        for (const k of SIZE_KEYS) if (h[k] === 0) h[k] = size;
        for (const k of ['hasNext', 'hasNextPage', 'hasMore']) if (typeof h[k] === 'boolean') h[k] = page < pages - 1;
        for (const k of ['last', 'isLast']) if (typeof h[k] === 'boolean') h[k] = page >= pages - 1;
        return h;
      });
    }
    return out;
  };
  try {
    const parsed: unknown = JSON.parse(body);
    const fix = (x: unknown) => (Array.isArray(x) ? cut(sorted(x, sort)) : isObj(x) ? holder(x) : x);
    if (spec.wrapper && isObj(parsed)) return JSON.stringify({ ...parsed, [spec.wrapper.key]: fix(parsed[spec.wrapper.key]) });
    return JSON.stringify(fix(parsed));
  } catch {
    return body;
  }
}
