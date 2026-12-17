/**
 * 실사용 화면 코드 — 응답 · 요청 구조에서 화면에 보여 줄 필드를 고른다.
 * (목록이면 표 열, 객체면 항목 · 값, 변경이면 입력칸)
 */
import type { Field, Shape } from '@/entities/api';

const LIST_KEYS = ['items', 'content', 'list', 'data', 'rows', 'results', 'records'];
const TOTAL_KEYS = ['totalCount', 'total', 'totalElements', 'totalItems', 'count'];
/** 변경 폼의 입력칸 최대 수 (조회 화면은 응답 값을 전부 보여 준다) */
export const MAX_ITEMS = 10;
/** 조회 화면에서 중첩을 펼쳐 그리는 깊이 — 더 깊으면 JSON 으로 */
export const MAX_DEPTH = 4;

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

/** prim | null 같은 nullable 을 벗긴 모양 */
export function unwrap(sh: Shape): { shape: Shape; nullable: boolean } {
  if (sh.kind === 'union') {
    const rest = sh.options.filter((o) => o.kind !== 'null');
    if (rest.length === 1) return { shape: rest[0], nullable: rest.length < sh.options.length };
  }
  return { shape: sh, nullable: false };
}

/** 원시 값 · 원시 값 묶음(union) · 모름 */
const scalar = (sh: Shape) => sh.kind === 'prim' || sh.kind === 'null' || sh.kind === 'unknown' || (sh.kind === 'union' && sh.options.every((o) => o.kind === 'prim' || o.kind === 'null'));

/** 한 칸에 글자로 보여 줄 수 있는 값: 원시 값 또는 원시 값 배열 (쉼표로 이어 붙임) */
export function isSimple(sh: Shape): boolean {
  const u = unwrap(sh).shape;
  return scalar(u) || (u.kind === 'array' && scalar(unwrap(u.item).shape));
}

/** 화면 글자로 쓸 이름 = 응답 필드 이름 그대로 (설명으로 바꾸지 않는다 — JSON 과 같은 이름이어야 찾기 쉽다) */
export const labelOf = (f: Field) => f.key;
/** 필드 설명 — 이름 위에 마우스를 올리면 보이는 title (JSX 속성 값으로 넣을 수 있게 따옴표 · 줄바꿈 정리, 없으면 '') */
export const descOf = (f: Field) => (f.desc ?? '').replace(/\s+/g, ' ').replace(/"/g, "'").trim();

/** JSX 안에 넣을 값 식 — 비어 있을 수 있으면 '-', boolean 은 Y / N, 원시 값 배열은 쉼표로 이어서 */
export function cellExpr(obj: string, f: Field): string {
  const p = primOf(f.shape);
  const v = prop(obj, f.key);
  const u = unwrap(f.shape);
  const maybe = f.optional || u.nullable;
  if (!p) {
    if (u.shape.kind === 'array') return scalar(unwrap(u.shape.item).shape) ? (maybe ? `${v}?.join(', ') ?? '-'` : `${v}.join(', ')`) : maybe ? `${v}?.length ?? 0` : `${v}.length`;
    if (u.shape.kind === 'union' || u.shape.kind === 'null') return `${v} == null ? '-' : String(${v})`;
    return `JSON.stringify(${v})`;
  }
  if (p.t === 'boolean') return maybe ? `${v} == null ? '-' : ${v} ? 'Y' : 'N'` : `${v} ? 'Y' : 'N'`;
  return maybe ? `${v} ?? '-'` : v;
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
