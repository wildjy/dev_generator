/**
 * 실사용 화면 코드 — 응답 · 요청 구조에서 화면에 보여 줄 필드를 고른다.
 * (목록이면 표 열, 객체면 항목 · 값, 변경이면 입력칸)
 */
import type { Field, Shape } from '@/entities/api';

const LIST_KEYS = ['items', 'content', 'list', 'data', 'rows', 'results', 'records'];
const TOTAL_KEYS = ['totalCount', 'total', 'totalElements', 'totalItems', 'count'];
/** 표 · 항목에 보여 줄 최대 필드 수 */
export const MAX_COLS = 6;
export const MAX_ITEMS = 10;

export type Prim = 'string' | 'number' | 'boolean';

const IDENT = /^[A-Za-z_$][\w$]*$/;
/** 객체 접근식 (식별자가 아니면 ['a-b']) */
export const prop = (obj: string, key: string) => (IDENT.test(key) ? `${obj}.${key}` : `${obj}[${JSON.stringify(key)}]`);

/** 원시 값 필드 (prim 또는 prim | null) */
export function primOf(sh: Shape): { t: Prim; nullable: boolean } | undefined {
  if (sh.kind === 'prim') return { t: sh.t, nullable: false };
  if (sh.kind === 'union') {
    const rest = sh.options.filter((o) => o.kind !== 'null');
    if (rest.length === 1 && rest[0].kind === 'prim' && rest.length < sh.options.length) return { t: rest[0].t, nullable: true };
  }
  return undefined;
}

/** 화면 글자로 쓸 이름: 짧은 설명이 있으면 설명, 없으면 필드 이름 */
export const labelOf = (f: Field) => {
  const d = f.desc?.split(/[\n(.·,]/)[0].trim();
  return d && d.length <= 14 && !/[{}<>]/.test(d) ? d : f.key;
};

/** JSX 안에 넣을 값 식 — 비어 있을 수 있으면 '-', boolean 은 Y / N */
export function cellExpr(obj: string, f: Field): string {
  const p = primOf(f.shape);
  const v = prop(obj, f.key);
  const maybe = f.optional || !!p?.nullable;
  if (!p) return f.shape.kind === 'array' ? `${maybe ? `${v}?.length ?? 0` : `${v}.length`}` : `JSON.stringify(${v})`;
  if (p.t === 'boolean') return maybe ? `${v} == null ? '-' : ${v} ? 'Y' : 'N'` : `${v} ? 'Y' : 'N'`;
  return maybe ? `${v} ?? '-'` : v;
}

/** 표 열 · 상세 항목으로 쓸 필드: 원시 값 먼저, 그다음 배열(개수로 표시). 객체는 뺀다 */
export function displayFields(sh: Shape, max: number): Field[] {
  if (sh.kind !== 'object') return [];
  const prims = sh.fields.filter((f) => primOf(f.shape));
  const arrays = sh.fields.filter((f) => f.shape.kind === 'array');
  return [...prims, ...arrays].slice(0, max);
}

/** 목록 응답: 응답 자체가 배열이거나, items · content 같은 배열 필드를 가진 객체 */
export function listOf(root: Shape | undefined): { field?: Field; item: Shape } | undefined {
  if (!root) return undefined;
  if (root.kind === 'array') return { item: root.item };
  if (root.kind !== 'object') return undefined;
  const arr = (f: Field) => !f.optional && f.shape.kind === 'array';
  // items · content 같은 목록 필드, 또는 배열 하나 + 나머지가 페이지 정보(숫자 · 참거짓)뿐인 객체만 목록으로 본다 (상세 안의 options 배열은 목록이 아님)
  const meta = (f: Field) => f.shape.kind === 'prim' && f.shape.t !== 'string';
  const arrays = root.fields.filter(arr);
  const field =
    LIST_KEYS.map((k) => root.fields.find((f) => f.key === k && arr(f))).find(Boolean) ??
    (arrays.length === 1 && root.fields.every((f) => f === arrays[0] || meta(f)) ? arrays[0] : undefined);
  return field && field.shape.kind === 'array' ? { field, item: field.shape.item } : undefined;
}

/** 전체 개수 필드 (목록과 함께 오는 totalCount 등) */
export const totalOf = (root: Shape | undefined): Field | undefined =>
  root?.kind === 'object' ? TOTAL_KEYS.map((k) => root.fields.find((f) => f.key === k && !f.optional && f.shape.kind === 'prim' && f.shape.t === 'number')).find(Boolean) : undefined;

/** 목록 행의 key 로 쓸 필드 (id · xxxId), 없으면 undefined (순번 사용) */
export function idOf(item: Shape): Field | undefined {
  if (item.kind !== 'object') return undefined;
  const ok = (f: Field) => !f.optional && f.shape.kind === 'prim' && f.shape.t !== 'boolean';
  return item.fields.find((f) => f.key === 'id' && ok(f)) ?? item.fields.find((f) => /Id$/.test(f.key) && ok(f));
}
