/**
 * 무한 스크롤(useInfiniteQuery) 규칙 — 페이지 파라미터 고르기와 "다음 페이지" 판단식.
 * 판단식은 응답 구조(래퍼 해제 후)를 보고 자동으로 고르고, 사용자가 직접 적으면 그대로 쓴다.
 */
import type { Field, Shape } from '../model/shape';
import type { InfiniteSpec } from '../model/spec.types';
import type { InfiniteMode, ParamRow } from '../model/types';

const HAS_NEXT = ['hasNext', 'hasNextPage', 'hasMore', 'next'];
const IS_LAST = ['last', 'isLast', 'lastPage'];
const TOTAL_PAGES = ['totalPages', 'totalPage', 'pageCount', 'lastPage'];
const TOTAL_COUNT = ['totalCount', 'total', 'totalElements', 'totalItems', 'count'];
const LIST_KEYS = ['items', 'content', 'list', 'data', 'rows', 'results', 'records'];
const CURSOR_KEYS = ['nextCursor', 'cursor', 'next', 'nextToken', 'nextPageToken', 'nextKey', 'lastId'];

const isPrim = (t: 'string' | 'number' | 'boolean') => (s: Shape) => s.kind === 'prim' && s.t === t;
/** 값이 반드시 있는 필드 (선택 · null 섞인 필드는 판단식에 쓰지 않는다 — 타입 오류 방지) */
const required = (sh: Shape, names: string[], ok: (s: Shape) => boolean): Field | undefined =>
  sh.kind === 'object' ? names.map((n) => sh.fields.find((f) => f.key === n && !f.optional && ok(f.shape))).find(Boolean) : undefined;
/** 커서는 null · 선택이어도 된다 (마지막 페이지에서 null 로 오는 경우가 많다) */
const cursorField = (sh: Shape): { key: string; t: 'string' | 'number' } | undefined => {
  if (sh.kind !== 'object') return undefined;
  for (const n of CURSOR_KEYS) {
    const f = sh.fields.find((x) => x.key === n);
    if (!f) continue;
    const opts = f.shape.kind === 'union' ? f.shape.options : [f.shape];
    const prim = opts.find((o) => o.kind === 'prim' && (o.t === 'string' || o.t === 'number'));
    if (prim && prim.kind === 'prim' && opts.every((o) => o === prim || o.kind === 'null')) return { key: f.key, t: prim.t as 'string' | 'number' };
  }
  return undefined;
};

/**
 * hierarchical 키의 범위: 목록(list) / 상세(detail).
 * 무한 스크롤이거나 응답이 배열 · 목록 필드(items 등)를 가진 객체면 목록, 아니고 경로 파라미터가 있으면 상세, 나머지는 목록.
 */
export function keyScopeOf(pathParamCount: number, root: Shape | undefined, infinite: boolean): 'list' | 'detail' {
  if (infinite || root?.kind === 'array') return 'list';
  if (root?.kind === 'object' && root.fields.some((f) => LIST_KEYS.includes(f.key) && f.shape.kind === 'array')) return 'list';
  return pathParamCount ? 'detail' : 'list';
}

/** 다음 페이지 판단식 자동 선택. 못 고르면 next = 'undefined' (한 페이지만) */
export function autoInfiniteNext(mode: Exclude<InfiniteMode, ''>, root: Shape | undefined, start: string): { next: string; how: string } {
  const plus = 'lastPageParam + 1';
  if (!root) return { next: 'undefined', how: '응답 구조를 몰라 다음 페이지를 판단할 수 없음' };
  if (mode === 'cursor') {
    const c = cursorField(root);
    if (!c) return { next: 'undefined', how: '응답에 nextCursor 같은 커서 필드가 없음' };
    return { next: c.t === 'string' ? `lastPage.${c.key} || undefined` : `lastPage.${c.key} ?? undefined`, how: `응답의 ${c.key} 가 비면 끝` };
  }
  if (root.kind === 'array') return { next: `lastPage.length > 0 ? ${plus} : undefined`, how: '받은 목록이 비면 끝' };
  const hasNext = required(root, HAS_NEXT, isPrim('boolean'));
  if (hasNext) return { next: `lastPage.${hasNext.key} ? ${plus} : undefined`, how: `응답의 ${hasNext.key} 가 false 면 끝` };
  const last = required(root, IS_LAST, isPrim('boolean'));
  if (last) return { next: `lastPage.${last.key} ? undefined : ${plus}`, how: `응답의 ${last.key} 가 true 면 끝` };
  const pages = required(root, TOTAL_PAGES, isPrim('number'));
  if (pages) {
    const cur = start === '1' ? 'lastPageParam' : start === '0' ? 'lastPageParam + 1' : `lastPageParam - (${start}) + 1`;
    return { next: `${cur} < lastPage.${pages.key} ? ${plus} : undefined`, how: `읽은 페이지 수가 ${pages.key} 에 닿으면 끝` };
  }
  const list = required(root, LIST_KEYS, (s) => s.kind === 'array') ?? (root.kind === 'object' ? root.fields.find((f) => !f.optional && f.shape.kind === 'array') : undefined);
  const total = required(root, TOTAL_COUNT, isPrim('number'));
  if (list && total)
    return {
      next: `allPages.reduce((n, p) => n + p.${list.key}.length, 0) < lastPage.${total.key} ? ${plus} : undefined`,
      how: `받은 ${list.key} 개수가 ${total.key} 에 닿으면 끝`,
    };
  if (list) return { next: `lastPage.${list.key}.length > 0 ? ${plus} : undefined`, how: `받은 ${list.key} 가 비면 끝` };
  return { next: 'undefined', how: '응답에서 목록 · 전체 개수 · 다음 여부 필드를 찾지 못함' };
}

/** 무한 스크롤 훅 이름 — 일반 조회 훅 옆에 함께 만들어진다 (1단계 생성 · 3단계 "더 보기" 목록이 같이 쓴다) */
export const infiniteHook = (s: { hookName: string }) => `${s.hookName}Infinite`;

export interface InfiniteInputs {
  mode: InfiniteMode | undefined;
  param: string | undefined;
  start: string | undefined;
  next: string | undefined;
}

/**
 * 무한 스크롤 명세. queryParams 의 커서 파라미터는 첫 요청에 값이 없으므로 선택(required=false)으로 바꾼다.
 * 만들 수 없으면 undefined + 경고.
 */
export function buildInfinite(o: InfiniteInputs, queryParams: ParamRow[], root: Shape | undefined, ctx: { isGet: boolean; isMutation: boolean; json: boolean }, warnings: string[]): InfiniteSpec | undefined {
  const mode = o.mode || '';
  if (!mode) return undefined;
  if (ctx.isMutation || !ctx.isGet) {
    warnings.push('무한 스크롤은 GET 조회 API 에서만 만듭니다.');
    return undefined;
  }
  const name = (o.param || '').trim() || (mode === 'page' ? 'page' : 'cursor');
  const row = queryParams.find((r) => r.name === name);
  if (!row) {
    warnings.push(`무한 스크롤: 쿼리 파라미터 "${name}" 이(가) 없습니다. 페이지 번호 · 커서를 보내는 쿼리 파라미터 이름을 적으세요.`);
    return undefined;
  }
  if (!ctx.json) {
    warnings.push('무한 스크롤: 응답이 JSON 이 아니어서 다음 페이지를 판단할 수 없습니다.');
    return undefined;
  }
  if (mode === 'page' && row.type !== 'number' && row.type !== 'string') {
    warnings.push(`무한 스크롤: 페이지 파라미터 "${name}" 은(는) number 여야 합니다.`);
    return undefined;
  }
  if (mode === 'cursor' && row.type !== 'string' && row.type !== 'number') {
    warnings.push(`무한 스크롤: 커서 파라미터 "${name}" 은(는) string 또는 number 여야 합니다.`);
    return undefined;
  }
  if (mode === 'cursor' && row.required) {
    row.required = false;
    warnings.push(`무한 스크롤: 커서 "${name}" 은(는) 첫 요청에 값이 없으므로 선택 파라미터로 만듭니다.`);
  }
  const start = mode === 'page' ? (o.start || '').trim() || '1' : '';
  const custom = (o.next || '').trim();
  const auto = autoInfiniteNext(mode, root, start);
  if (!custom && auto.next === 'undefined') warnings.push(`무한 스크롤: ${auto.how} — "다음 페이지 판단식"을 직접 적으세요. (지금은 첫 페이지만 불러옵니다)`);
  return {
    mode,
    param: row,
    initial: mode === 'page' ? start : `undefined as ${row.type} | undefined`,
    pageArg: mode === 'page' && row.type === 'string' ? 'String(pageParam)' : 'pageParam',
    next: custom || auto.next,
    how: custom ? '직접 입력한 판단식' : auto.how,
  };
}
