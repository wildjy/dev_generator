/**
 * 응답 값 화면 코드 (공통) — 응답 구조(Shape)로 "응답 값을 빠짐없이" 그리는 JSX 줄을 만든다.
 * 단순 값은 항목 : 값 카드(dl), 중첩 객체는 제목 + 묶음, 객체 배열은 항목마다 카드, 원시 값 배열은 줄 목록. 표는 쓰지 않는다.
 * API 테스트 실사용 화면(features/api-test usage) · 상태 · 폼 결과 화면(features/form-codegen)이 같이 쓴다.
 * 클래스 이름은 통째로 적는다 (Tailwind 가 src 전체에서 찾아 앱 CSS 에 넣는다 → 미리보기에서도 같은 모양).
 */
import type { Field, Shape } from '../model/shape';

const LIST_KEYS = ['items', 'content', 'list', 'data', 'rows', 'results', 'records'];
/** 전체 개수 · 전체 페이지 수 · 한 페이지 개수 필드 이름 — 분석 · 무한 스크롤 · 목 서버가 같이 쓴다 */
export const TOTAL_KEYS = ['totalCount', 'total', 'totalElements', 'totalItems', 'count'];
export const TOTAL_PAGES = ['totalPages', 'totalPage', 'totalPageCount', 'pageCount', 'lastPage'];
export const SIZE_KEYS = ['pageSize', 'size', 'perPage', 'limit'];
/** 페이지 정보를 따로 묶은 객체 이름 ({ items, pagination: { … } }) */
export const META_KEYS = ['pagination', 'paging', 'pageInfo', 'page', 'pageable', 'meta'];

const PAGE_MARK = /^(page|pageNo|pageNum|pageNumber|pageIndex|currentPage|pageSize|perPage)$/;
const COUNT_NAME = /(Count|Cnt|Total)$/;
/** 전체 개수가 아닌 개수 (안 읽은 수 · 이 페이지 행 수 …) */
const PART_COUNT = /[pP]age|^(unread|new|remain|remaining|current|my|selected|view|like|read|row|error|fail|failed)(?=[A-Z_])/;
/**
 * 전체 개수 이름 — 아는 이름이 없으면 업무 이름(orderCount · orderCnt)을 짐작한다.
 * 페이지 정보(page · pageSize)와 나란히 있고 후보가 하나일 때만. names = 숫자 필드 이름
 */
export function totalName(names: string[]): string | undefined {
  const known = TOTAL_KEYS.find((k) => names.includes(k));
  if (known || !names.some((n) => PAGE_MARK.test(n))) return known;
  const found = names.filter((n) => COUNT_NAME.test(n) && !PART_COUNT.test(n));
  return found.length === 1 ? found[0] : undefined;
}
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

/** 감싸개 안쪽 값 이름 후보 · 감싸개의 공통 정보 이름 */
const WRAP_DATA = ['data', 'result', 'results', 'payload', 'body', 'response'];
const WRAP_META = /^(success|succeeded|ok|code|status|statusCode|resultCode|message|msg|resultMsg|resultMessage|error|errors|errorCode|errorMessage|timestamp|time|traceId|requestId|path)$/i;

/**
 * 응답이 공통 감싸개({ success · code · message …, data })인지 — 안쪽 값 키 (아니면 undefined).
 * 안쪽 후보 하나 + 나머지가 모두 공통 정보 이름 + 공통 정보가 하나 이상일 때만 ({ data, total } 처럼 목록 정보가 섞이면 감싸개가 아니다).
 */
export function wrapperKeyOf(shape: Shape | undefined): string | undefined {
  const s = shape ? unwrap(shape).shape : undefined;
  if (s?.kind !== 'object') return undefined;
  const inner = s.fields.filter((f) => WRAP_DATA.includes(f.key));
  if (inner.length !== 1) return undefined;
  const rest = s.fields.filter((f) => f !== inner[0]);
  const k = unwrap(inner[0].shape).shape.kind;
  return rest.length > 0 && rest.every((f) => WRAP_META.test(f.key)) && k !== 'prim' && k !== 'null' ? inner[0].key : undefined;
}

/** 구조를 모를 수 있는 값을 글자로 — 객체면 JSON (String 은 [object Object]: 재귀 참조 · 빈 객체 항목) */
export const textOf = (v: string) => `${v} == null ? '-' : typeof ${v} === 'object' ? JSON.stringify(${v}) : String(${v})`;
/** 값 배열 → 쉼표 글자. 항목이 원시 값으로 확실하지 않으면(모르는 구조 · 섞인 값) 항목마다 textOf */
export function joinExpr(v: string, item: Shape, maybe: boolean): string {
  const j = unwrap(item).shape.kind === 'prim' ? ".join(', ')" : `.map((x) => (${textOf('x')})).join(', ')`;
  return maybe ? `${v}?${j} ?? '-'` : `${v}${j}`;
}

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
    if (u.shape.kind === 'array') return scalar(unwrap(u.shape.item).shape) ? joinExpr(v, u.shape.item, maybe) : maybe ? `${v}?.length ?? 0` : `${v}.length`;
    if (u.shape.kind === 'union' || u.shape.kind === 'null' || u.shape.kind === 'unknown') return textOf(v);
    return `JSON.stringify(${v})`;
  }
  if (p.t === 'boolean') return maybe ? `${v} == null ? '-' : ${v} ? 'Y' : 'N'` : `${v} ? 'Y' : 'N'`;
  return maybe ? `${v} ?? '-'` : v;
}


/** 페이지로 나뉜 목록이라는 표시 (total · count 는 주문 합계 · 품목 수일 수도 있어 뺀다) */
const PAGED = /^(totalCount|totalElements|totalItems|totalPages?|totalPageCount|pageCount|lastPage|page|pageNo|pageNum|pageNumber|pageIndex|currentPage|size|pageSize|limit|perPage|hasNext|hasNextPage|hasMore|hasPrevious|last|isLast|nextCursor|cursor|nextToken|nextPageToken|nextKey|lastId|pageable|pagination|pageInfo|paging)$/;
/** 화면에 그릴 내용이 아닌 값 — 처리 결과 · 추적 · 주소 */
const NOT_CONTENT = /code|message|msg|result|success|error|timestamp|path|links?$|sort|^(status|total|count|meta)$|^(request|trace|correlation|transaction|tx|session|next|prev|last|first|page|cursor)/i;

/**
 * 목록을 품은 상세인지 — { orderId, ordererName, address, items: [] } 는 주문 상세지 품목 목록이 아니다.
 * 자기 식별자(id, 또는 xxxId · xxxNo 와 다른 내용)가 있거나 내용 글자 · 묶음이 둘 이상이면 상세. 페이지 표시가 있으면 늘 목록.
 */
function isEntity(root: Extract<Shape, { kind: 'object' }>): boolean {
  // 글자 값은 커서만 페이지 표시로 본다 (상품의 size: 'L' 같은 값과 구분)
  const paged = (f: Field) => { const s = unwrap(f.shape).shape; return PAGED.test(f.key) && (/cursor|token|key|lastId/i.test(f.key) || !(s.kind === 'prim' && s.t === 'string')); };
  if (root.fields.some(paged)) return false;
  const prim = (f: Field) => unwrap(f.shape).shape.kind === 'prim';
  if (root.fields.some((f) => f.key === 'id' && prim(f))) return true;
  const content = root.fields.filter((f) => !NOT_CONTENT.test(f.key) && f.shape.kind !== 'array');
  const isId = (f: Field) => /[a-z](Id|No)$/.test(f.key) && prim(f);
  if (content.some(isId)) return content.some((f) => !isId(f));
  return content.filter((f) => { const s = unwrap(f.shape).shape; return s.kind === 'object' || (s.kind === 'prim' && s.t === 'string'); }).length >= 2;
}

/** 목록 응답: 응답 자체가 배열이거나, items · content 같은 배열 필드를 가진 객체. paged = 무한 스크롤로 설정한 API (상세일 수 없음) */
export function listOf(root: Shape | undefined, paged = false): { field?: Field; item: Shape } | undefined {
  if (!root) return undefined;
  if (root.kind === 'array') return { item: root.item };
  if (root.kind !== 'object' || (!paged && isEntity(root))) return undefined;
  const arr = (f: Field) => f.shape.kind === 'array';
  // items · content 같은 목록 필드, 또는 배열 하나 + 나머지가 페이지 정보(숫자 · 참거짓)뿐인 객체만 목록으로 본다 (상세 안의 options 배열은 목록이 아님).
  // Swagger 에 required 를 안 적는 문서가 흔해 선택 필드도 본다 (필수가 먼저). 자기 id 가 있는 객체(장바구니 { id, products[], total } 등)는 상세.
  const meta = (f: Field) => f.shape.kind === 'prim' && f.shape.t !== 'string';
  const arrays = root.fields.filter(arr);
  const entity = root.fields.some((f) => f.key === 'id' && f.shape.kind === 'prim');
  const named = (req: boolean) => LIST_KEYS.map((k) => root.fields.find((f) => f.key === k && arr(f) && (!req || !f.optional))).find(Boolean);
  const field = named(true) ?? named(false) ?? (arrays.length === 1 && !entity && root.fields.every((f) => f === arrays[0] || meta(f)) ? arrays[0] : undefined);
  return field && field.shape.kind === 'array' ? { field, item: field.shape.item } : undefined;
}

/** 전체 개수 필드 (목록과 함께 오는 totalCount 등) */
export function totalOf(root: Shape | undefined): Field | undefined {
  if (root?.kind !== 'object') return undefined;
  const guess = totalName(root.fields.filter((f) => f.shape.kind === 'prim' && f.shape.t === 'number').map((f) => f.key));
  return numField(root, TOTAL_KEYS) ?? (guess ? numField(root, [guess]) : undefined);
}

/** 페이지 정보가 든 곳 — 응답 바로 아래(key 없음) 또는 묶음 객체 (pagination · pageInfo …) */
export function pageMetaOf(root: Shape): { key?: string; optional: boolean; shape: Shape } {
  const flat = { optional: false, shape: root };
  if (root.kind !== 'object' || numField(root, [...TOTAL_KEYS, ...TOTAL_PAGES])) return flat;
  for (const key of META_KEYS) {
    const f = root.fields.find((x) => x.key === key);
    const u = f && unwrap(f.shape);
    if (f && u?.shape.kind === 'object' && (totalOf(u.shape) || numField(u.shape, TOTAL_PAGES))) return { key, optional: f.optional || u.nullable, shape: u.shape };
  }
  return flat;
}

/** 이름 후보 중 숫자 · 참거짓 필드 — 필수가 먼저, 없으면 선택 (required 를 안 적는 문서) */
export function numField(root: Shape | undefined, names: string[], t: 'number' | 'boolean' = 'number'): Field | undefined {
  if (root?.kind !== 'object') return undefined;
  const find = (req: boolean) => names.map((k) => root.fields.find((f) => f.key === k && (!req || !f.optional) && f.shape.kind === 'prim' && f.shape.t === t)).find(Boolean);
  return find(true) ?? find(false);
}

/** 목록 행 배열 식 — 목록 필드가 선택이면 빈 배열로 (data.products ?? []) */
export const rowsOf = (expr: string, field: Field | undefined) => (!field ? expr : field.optional ? `(${prop(expr, field.key)} ?? [])` : prop(expr, field.key));
/** 숫자 필드 식 — 선택이면 대신 쓸 값 (총 개수 → 행 수, 페이지 수 → 1) */
export const numOf = (expr: string, field: Field, fallback: string) => (field.optional ? `(${prop(expr, field.key)} ?? ${fallback})` : prop(expr, field.key));

/** 목록 행의 key 로 쓸 필드 (id · xxxId), 없으면 undefined (순번 사용) */
export function idOf(item: Shape): Field | undefined {
  if (item.kind !== 'object') return undefined;
  const prim = (f: Field) => f.shape.kind === 'prim' && f.shape.t !== 'boolean';
  const ok = (f: Field) => !f.optional && prim(f);
  // 필수 id → 필수 …Id → 선택 id (Swagger 에 required 를 안 적는 문서가 흔하다 — 이때 key 는 row.id ?? 순번)
  return item.fields.find((f) => f.key === 'id' && ok(f)) ?? item.fields.find((f) => /Id$/.test(f.key) && ok(f)) ?? item.fields.find((f) => f.key === 'id' && prim(f));
}

/** 들여쓰기 */
export const ind = (lines: string[], n: number) => lines.map((l) => (l ? ' '.repeat(n) + l : l));
/** JSX 글자 안에 그대로 넣어도 되게 */
export const jsxText = (t: string) => t.replace(/[{}<>]/g, (c) => `{'${c}'}`);

const th = (f: Field) => jsxText(labelOf(f));
/** 설명이 있으면 title="설명" (앞 공백 포함) */
export const titleAttr = (f: Field) => (descOf(f) ? ` title="${descOf(f)}"` : '');

/**
 * 카드 안 항목 : 값 줄 — 두 방식(tailwind · sharedui)이 같이 쓴다.
 * 표처럼 열이 늘어나 가로로 넘치지 않고, 값이 많아도 JSON 을 읽듯 아래로 이어진다. 긴 값은 줄바꿈.
 * (나중에 UI 컴포넌트 · 페이지 조립 단계가 실사용 화면을 만들 때 이 카드 모양을 그대로 쓴다)
 * narrow = 표 칸 · 카드 안쪽 묶음 — 모바일은 폭이 좁아 값이 한 글자씩 꺾이므로 항목 이름 아래에 값을 놓는다.
 */
export function cardFields(fields: Field[], obj: string, narrow = false): string[] {
  return [
    `<dl className="grid ${narrow ? 'grid-cols-1' : 'grid-cols-[minmax(3.5rem,7rem)_1fr]'} gap-x-3 gap-y-1.5 text-sm md:grid-cols-[minmax(4.5rem,9rem)_1fr] md:gap-x-4">`,
    ...fields.flatMap((f) => [`  <dt className="break-words text-gray-500"${titleAttr(f)}>${th(f)}</dt>`, `  <dd className="min-w-0 break-words text-gray-900">{${cellExpr(obj, f)}}</dd>`]),
    '</dl>',
  ];
}

/** 모양을 모를 때 · 너무 깊을 때 — JSON 그대로 */
export function jsonPre(expr: string) {
  return `<pre className="overflow-auto rounded-lg bg-gray-50 p-3 text-xs">{JSON.stringify(${expr}, null, 2)}</pre>`;
}

/* ───────────────────────── 응답 값 전부 그리기 ───────────────────────── */

/** 목록 변수 이름 — 겹친 목록마다 item · item2 · item3 … (순번은 index · index2 …) */
const itemVar = (depth: number) => (depth === 0 ? 'item' : `item${depth + 1}`);
const indexVar = (v: string) => v.replace(/^item/, 'index');

/** 객체의 필드 전부 — 단순 값은 항목 · 값 목록으로 한데, 중첩 객체 · 객체 배열은 필드 이름 제목 아래에 */
export function objectBlock(fields: Field[], obj: string, depth: number): string[] {
  const simple = fields.filter((f) => isSimple(f.shape));
  const out = simple.length ? cardFields(simple, obj, depth >= 2) : [];
  for (const f of fields.filter((x) => !isSimple(x.shape))) {
    const v = prop(obj, f.key);
    const u = unwrap(f.shape);
    const body = nestedBlock(u.shape, v, depth);
    out.push(
      '<div className="flex flex-col gap-2">',
      `  <h4 className="text-xs font-semibold text-gray-500"${titleAttr(f)}>${jsxText(labelOf(f))}</h4>`,
      ...ind(f.optional || u.nullable ? [`{${v} == null ? (`, '  <p className="text-sm text-gray-400">-</p>', ') : (', ...ind(body, 2), ')}'] : body, 2),
      '</div>',
    );
  }
  return out;
}

/** 키가 자유로운 객체(Record) — 값이 단순하면 "키 : 값" 줄 목록, 아니면 JSON */
function recordBlock(value: Shape, expr: string, depth: number): string[] {
  if (!isSimple(value)) return [jsonPre(expr)];
  const v = itemVar(depth);
  return [
    '<ul className="flex flex-col gap-1 text-sm">',
    `  {Object.entries(${expr}).map(([${v}Key, ${v}]) => (`,
    `    <li key={${v}Key} className="flex gap-3">`,
    `      <span className="min-w-24 text-gray-500 break-all">{${v}Key}</span>`,
    `      <span className="break-all">{${textOf(v)}}</span>`,
    '    </li>',
    '  ))}',
    '</ul>',
  ];
}

/** 중첩 값 하나 (요소 하나로) — 너무 깊거나 모양을 모르면 JSON */
export function nestedBlock(sh: Shape, expr: string, depth: number): string[] {
  if (depth >= MAX_DEPTH) return [jsonPre(expr)];
  if (sh.kind === 'object' && sh.fields.length)
    return ['<div className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">', ...ind(objectBlock(sh.fields, expr, depth + 1), 2), '</div>'];
  if (sh.kind === 'array') return listBlock(sh.item, expr, depth);
  if (sh.kind === 'record') return recordBlock(sh.value, expr, depth);
  return [jsonPre(expr)];
}

/**
 * 목록 (요소 하나로): 객체면 항목마다 카드(objectBlock — 항목 : 값 줄, 중첩은 카드 안 제목 아래), 원시 값이면 줄 목록.
 * 표는 쓰지 않는다 — 필드가 많아도 가로로 넘치지 않고 JSON 을 읽듯 보이게.
 * key = 행 key 로 쓸 필드 (없으면 순번)
 */
export function listBlock(item: Shape, rows: string, depth: number, key?: Field): string[] {
  const v = itemVar(depth);
  // 선택(optional) key 는 비어 있으면 순번으로
  const keyExpr = key ? `${prop(v, key.key)}${key.optional ? ` ?? ${indexVar(v)}` : ''}` : undefined;
  if (item.kind === 'object' && item.fields.length && depth < MAX_DEPTH) {
    return [
      '<div className="flex flex-col gap-2">',
      `  {${rows}.map((${v}${keyExpr && !key?.optional ? '' : `, ${indexVar(v)}`}) => (`,
      `    <div key={${keyExpr ?? indexVar(v)}} className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-3">`,
      ...ind(objectBlock(item.fields, v, depth + 1), 6),
      '    </div>',
      '  ))}',
      '</div>',
    ];
  }
  if (isSimple(item))
    return [
      '<ul className="flex flex-col gap-1 text-sm">',
      `  {${rows}.map((${v}, ${indexVar(v)}) => (`,
      `    <li key={${indexVar(v)}}>{${textOf(v)}}</li>`,
      '  ))}',
      '</ul>',
    ];
  return [jsonPre(rows)];
}

/**
 * 응답 전체를 그리는 JSX (요소 하나) — expr = 응답 값 식 (예: query.data).
 * 목록 응답이면 함께 온 값(전체 개수 · 요약 등) 카드 + 항목마다 카드(빈 목록 안내), 객체면 항목 : 값 카드, 모양을 모르면 JSON.
 * 상태 · 폼의 검색 결과처럼 "응답을 받은 그대로 다 보여 줄" 곳에 쓴다.
 */
export function responseView(root: Shape | undefined, expr: string, empty = '항목이 없습니다.'): string[] {
  if (!root) return [jsonPre(expr)];
  const list = listOf(root);
  if (list) {
    const rows = rowsOf(expr, list.field);
    const others = root.kind === 'object' ? root.fields.filter((f) => f !== list.field) : [];
    return [
      '<div className="flex flex-col gap-3">',
      ...ind(objectBlock(others, expr, 0), 2),
      `  {${rows}.length === 0 ? (`,
      `    <p className="text-sm text-gray-500">${jsxText(empty)}</p>`,
      '  ) : (',
      ...ind(listBlock(list.item, rows, 0, idOf(list.item)), 4),
      '  )}',
      '</div>',
    ];
  }
  if (root.kind === 'object' && root.fields.length) return ['<div className="flex flex-col gap-3">', ...ind(objectBlock(root.fields, expr, 0), 2), '</div>'];
  if (root.kind === 'record') return recordBlock(root.value, expr, 0);
  return [jsonPre(expr)];
}
