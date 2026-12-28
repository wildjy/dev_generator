/**
 * 목 서버의 페이지 흉내 (실사용 화면의 무한 스크롤용).
 * 응답 예시 하나로 PAGES 페이지를 만든다:
 *   - 목록 항목의 id · xxxId 를 페이지마다 바꾸고
 *   - 마지막 페이지에서 "다음 없음" 신호를 맞춘다 (커서 null · hasNext false · last true · totalCount · totalPages)
 *   - 응답이 배열이면 마지막 다음 요청에 빈 배열
 * size 를 주면 (미리 보기의 "데이터 개수") 행을 지어내지 않고 받은 목록을 size 개씩 잘라 끝까지 이어 준다.
 * 페이지 번호 = 요청의 페이지 파라미터 − 첫 페이지 번호, 커서 = 이 함수가 앞 페이지에서 돌려준 값 (mock-1, mock-2 …)
 */
import { type ApiInput, type Spec, TOTAL_PAGES } from '@/entities/api';
import { isObj, eachMeta, listKeyOf, type Obj, withTotal } from './listShape';

export const PAGES = 3;
const CURSOR_KEYS = ['nextCursor', 'cursor', 'next', 'nextToken', 'nextPageToken', 'nextKey', 'lastId'];

/** 요청 주소에서 몇 번째 페이지인지 (0부터) */
export function pageIndex(spec: Spec, url: URL): number {
  const inf = spec.infinite!;
  const raw = url.searchParams.get(inf.param.name);
  if (raw === null || raw === '') return 0;
  if (inf.mode === 'page') {
    const start = Number(inf.initial);
    return Math.max(0, Number(raw) - (Number.isFinite(start) ? start : 1));
  }
  const n = Number(raw.replace(/^mock-/, ''));
  return Number.isFinite(n) ? n : 0;
}

/** 목록 항목 하나를 k 번째 페이지용으로 (id 를 바꿔 페이지마다 다른 행이 되게) */
function shiftItem(item: unknown, k: number): unknown {
  if (!isObj(item) || k === 0) return item;
  const out: Obj = { ...item };
  for (const [key, v] of Object.entries(out)) {
    if (!(key === 'id' || /Id$/.test(key))) continue;
    if (typeof v === 'number') out[key] = v + k * 1000;
    else if (typeof v === 'string') out[key] = `${v}-p${k + 1}`;
  }
  return out;
}

function pageOf(data: unknown, spec: Spec, k: number, size?: number): unknown {
  const inf = spec.infinite!;
  const cut = (rows: unknown[]) => rows.slice(k * size!, (k + 1) * size!);
  if (Array.isArray(data) && size) return cut(data);
  if (Array.isArray(data)) return k >= PAGES ? [] : data.map((x) => shiftItem(x, k));
  if (!isObj(data)) return data;
  const out: Obj = { ...data };
  const listKey = listKeyOf(out);
  const len = listKey ? (out[listKey] as unknown[]).length : 0;
  // 조건에 맞는 항목이 없으면 이어질 페이지도 없다
  const pages = size ? Math.ceil(len / size) : len ? PAGES : 1;
  const last = k >= pages - 1;
  if (listKey && size) out[listKey] = cut(out[listKey] as unknown[]);
  else if (listKey) out[listKey] = k >= PAGES ? [] : (out[listKey] as unknown[]).map((x) => shiftItem(x, k));
  return eachMeta(withTotal(out, () => (size ? len : len * PAGES)), (h) => {
    for (const key of Object.keys(h)) {
      const v = h[key];
      if (TOTAL_PAGES.includes(key) && typeof v === 'number') h[key] = pages;
      else if (['hasNext', 'hasNextPage', 'hasMore'].includes(key) && typeof v === 'boolean') h[key] = !last;
      else if (['last', 'isLast'].includes(key) && typeof v === 'boolean') h[key] = last;
      else if (key === inf.param.name && inf.mode === 'page' && typeof v === 'number') h[key] = Number(inf.initial) + k;
      else if (inf.mode === 'cursor' && CURSOR_KEYS.includes(key) && (typeof v === 'string' || typeof v === 'number' || v === null))
        h[key] = last ? null : typeof v === 'number' ? k + 1 : `mock-${k + 1}`;
    }
    return h;
  });
}

/** 무한 스크롤 API 의 응답 예시를 k 번째 페이지로 바꾼 본문. 바꿀 수 없으면 원래 본문 */
export function pagedBody(input: ApiInput, spec: Spec, body: string, url: URL, size?: number): string {
  if (!spec.infinite || !body) return body;
  try {
    const parsed = JSON.parse(body);
    const k = pageIndex(spec, url);
    if (spec.wrapper && isObj(parsed)) return JSON.stringify({ ...parsed, [spec.wrapper.key]: pageOf(parsed[spec.wrapper.key], spec, k, size) });
    return JSON.stringify(pageOf(parsed, spec, k, size));
  } catch {
    return input.responseExample;
  }
}
