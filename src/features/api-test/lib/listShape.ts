/** 목록 응답의 모양 — 목 서버가 거르고(check) · 늘리고(growRows) · 자르고(listMock) · 이어 붙일(paged) 때 같이 쓴다 */
import { META_KEYS, SIZE_KEYS, TOTAL_KEYS, totalName } from '@/entities/api';

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

const LIST_KEYS = ['items', 'content', 'list', 'data', 'rows', 'results', 'records'];

const numbers = (o: Obj) => Object.keys(o).filter((k) => typeof o[k] === 'number');
/** 전체 개수 필드 — 아는 이름은 모두, 없으면 짐작한 이름 하나 */
const totalsIn = (o: Obj): string[] => {
  const nums = numbers(o);
  const known = TOTAL_KEYS.filter((k) => nums.includes(k));
  const guess = known.length ? undefined : totalName(nums);
  return guess ? [guess] : known;
};
/** 페이지 정보를 고친다 — 응답 바로 아래와 묶음 객체(pagination 등) 안 모두 */
export function eachMeta(o: Obj, fix: (h: Obj) => Obj): Obj {
  const out = fix({ ...o });
  for (const k of META_KEYS) if (isObj(out[k])) out[k] = fix({ ...(out[k] as Obj) });
  return out;
}
/** 전체 개수를 맞춘다 */
export const withTotal = (o: Obj, to: (before: number) => number): Obj =>
  eachMeta(o, (h) => {
    for (const k of totalsIn(h)) h[k] = to(h[k] as number);
    return h;
  });
/** 응답이 알려 주는 한 페이지 개수 (없으면 0) */
export const sizeIn = (o: Obj): number =>
  [o, ...META_KEYS.map((k) => o[k]).filter(isObj)].flatMap((h) => SIZE_KEYS.map((k) => h[k])).find((v): v is number => typeof v === 'number' && v > 0) ?? 0;

/** 객체에서 목록이 든 필드 (흔한 이름 먼저) */
export const listKeyOf = (o: Obj) => LIST_KEYS.find((k) => Array.isArray(o[k])) ?? Object.keys(o).find((k) => Array.isArray(o[k]));
