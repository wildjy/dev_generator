/** 목록 응답의 모양 — 목 서버가 거르고(check) · 늘리고(growRows) · 자르고(listMock) · 이어 붙일(paged) 때 같이 쓴다 */
export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

const LIST_KEYS = ['items', 'content', 'list', 'data', 'rows', 'results', 'records'];
export const TOTAL_KEYS = ['totalCount', 'total', 'totalElements', 'totalItems', 'count'];
export const PAGES_KEYS = ['totalPages', 'totalPage', 'pageCount', 'lastPage'];

/** 객체에서 목록이 든 필드 (흔한 이름 먼저) */
export const listKeyOf = (o: Obj) => LIST_KEYS.find((k) => Array.isArray(o[k])) ?? Object.keys(o).find((k) => Array.isArray(o[k]));
