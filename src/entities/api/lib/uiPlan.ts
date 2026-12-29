/**
 * 화면 분석 (3단계 UI 컴포넌트) — API 하나를 보고 "어떤 화면으로 그릴지"를 규칙으로 정한다.
 *   화면 종류(목록 · 상세) · 목록 필드 · 전체 개수 · 페이지 넘김 · 행 key · 이어지는 상세 API,
 *   필드마다 역할(제목 · 상태 · 금액 · 날짜 · 이미지 …)과 보일 열 · 순서 · 라벨 · 선택지 라벨 / 배지 색.
 * 근거는 응답 구조(Shape — Swagger 면 enum · format · 설명까지)와 필드 · 파라미터 이름이다. 판단 근거(why)를 같이 돌려줘
 * 화면에서 보여 주고, 사용자는 설계표에서 고친다 (UI 컴포넌트 생성기 입력).
 * 이름 규칙은 아래 상수에 모아 둔다 — 팀 관례에 맞게 늘린다.
 */
import type { Shape, ValueRules } from '../model/shape';
import type { ApiInput, ParamRow } from '../model/types';
import { defaultApiSettings } from '../model/defaults';
import { buildSpec } from '../model/spec';
import { parseExample } from './inferType';
import { isEnglish, koLabel } from './koLabel';
import { camelCase, singular } from './naming';
import { idOf, isSimple, listOf, nextFlagOf, numField, pageMetaOf, primOf, SIZE_KEYS, TOTAL_PAGES, totalOf, unwrap, wrapperKeyOf } from './respView';

/** 필드 역할 — 화면에서 어떻게 보일지 */
export type FieldRole = 'id' | 'title' | 'status' | 'flag' | 'money' | 'number' | 'date' | 'image' | 'link' | 'email' | 'phone' | 'longText' | 'text' | 'object' | 'list';

export const FIELD_ROLES: { value: FieldRole; label: string; hint: string }[] = [
  { value: 'title', label: '제목', hint: '굵게 · 첫 열' },
  { value: 'id', label: '식별자', hint: '행 key · 상세로 가는 값' },
  { value: 'status', label: '상태 · 코드', hint: '배지 + 라벨 · 색 맵' },
  { value: 'flag', label: '예 / 아니오', hint: '참 · 거짓' },
  { value: 'money', label: '금액', hint: '천 단위 쉼표 · 오른쪽 정렬' },
  { value: 'number', label: '숫자', hint: '천 단위 쉼표 · 오른쪽 정렬' },
  { value: 'date', label: '날짜', hint: 'YYYY-MM-DD' },
  { value: 'image', label: '이미지', hint: '작은 썸네일' },
  { value: 'link', label: '링크', hint: '새 창으로 여는 주소' },
  { value: 'email', label: '메일', hint: 'mailto 링크' },
  { value: 'phone', label: '전화', hint: 'tel 링크' },
  { value: 'longText', label: '긴 글', hint: '목록에서는 빼고 상세에만' },
  { value: 'text', label: '글자', hint: '그대로' },
  { value: 'object', label: '묶음', hint: '중첩 객체 — 상세에서 항목 : 값' },
  { value: 'list', label: '하위 목록', hint: '객체 배열 — 상세에서 카드 목록, 목록에서는 개수' },
];

/** 배지 색 (sharedUI StatusBadge 의 tone 과 같은 이름) */
export type Tone = 'blue' | 'gray' | 'amber' | 'red';
export const TONES: { value: Tone; label: string }[] = [
  { value: 'blue', label: '파랑 정상' },
  { value: 'amber', label: '주황 대기' },
  { value: 'red', label: '빨강 실패' },
  { value: 'gray', label: '회색' },
];

export interface ColumnOption {
  value: string | number;
  label: string;
  tone: Tone;
}

/** 화면 설계표의 한 줄 — 사용자가 고칠 수 있는 값만 (구조 · 값 모양은 생성할 때 응답에서 다시 읽는다) */
export interface ColumnPlan {
  /** 행(상세는 응답) 기준 필드 경로 — 중첩은 점 (category.name) */
  key: string;
  label: string;
  role: FieldRole;
  /** 목록 표 · 카드에 보임 (상세는 이 값으로 숨길 수 있다) */
  show: boolean;
  /** 상태 · 코드의 선택지 라벨 · 배지 색 (Swagger enum 이 있을 때 채워진다) */
  options: ColumnOption[];
}

/** 필드를 꺼내는 길 — 생성기가 접근식 · null 처리를 만든다 */
export interface FieldAccess {
  key: string;
  /** 경로 조각마다 비어 있을 수 있는지 (선택 · null) — 앞 조각이 비면 ?. 로 */
  path: { key: string; maybe: boolean }[];
  /** 값 자체가 비어 있을 수 있는지 (경로 중 하나라도) */
  nullable: boolean;
  /** null 을 벗긴 값 모양 */
  shape: Shape;
  desc?: string;
}

export interface SearchHint {
  name: string;
  control: 'search' | 'select' | 'toggle' | 'date' | 'number' | 'text';
  why: string;
}

/** 화면에서 고르는 요청 값 (탭 · 정렬) 의 선택지 하나 */
export interface ControlOption {
  value: string;
  label: string;
  /** 정렬 방향 값 — 방향을 따로 받는 API 만 */
  dir?: string;
}
/** 목록 위 탭 · 정렬로 쓸 수 있는 요청 파라미터 */
export interface ControlHint {
  param: ParamRow;
  /** API 문서의 선택지 (Swagger enum) — 없으면 사용자가 적는다 */
  options: ControlOption[];
  /** 방향(asc · desc)을 따로 받는 파라미터 (sortBy=price & order=desc) — 있으면 선택지마다 방향을 함께 보낸다 */
  dir?: { param: ParamRow; asc: string; desc: string };
  /** 문서에 정렬 값이 없을 때 응답 필드로 만든 추천 선택지 — 켤 때 채워 준다 */
  suggest?: ControlOption[];
}

export interface ScreenAnalysis {
  /** form = 변경 API 의 입력 화면 (입력칸은 2단계 상태 · 폼 입력) · file = 파일 · 이미지 응답 (이미지면 <img>, 아니면 내려받기) */
  kind: 'list' | 'detail' | 'form' | 'file' | 'none';
  /** 판단 근거 (화면에 그대로 보인다) */
  why: string[];
  /** 목록 필드 (응답 기준). '' = 응답이 배열 그대로. 상세 · none 은 null */
  rowsKey: string | null;
  /** 목록 · 전체 개수 · 전체 페이지 수 필드가 선택(?)인지 — 생성 코드가 ?? [] · ?? 대신 값을 붙인다 */
  rowsOptional?: boolean;
  totalOptional?: boolean;
  totalPagesOptional?: boolean;
  /** 키가 자유로운 객체 응답(Record) — 행 = Object.entries(data) 의 { key, value } (rowsKey 대신) */
  entries?: boolean;
  totalKey?: string;
  totalPagesKey?: string;
  /** 전체 개수 · 페이지 수가 든 묶음 객체 (pagination · pageInfo …) — 없으면 응답 바로 아래 */
  metaKey?: string;
  metaOptional?: boolean;
  /** 요청에 크기가 없을 때 — 응답이 알려 주는 한 페이지 개수 필드 */
  respSizeKey?: string;
  /** 요청 · 응답 어디에도 크기가 없음 — 사용자가 적은 개수로 페이지 수만 계산한다 (요청에는 보내지 않음) */
  manualSize?: boolean;
  /** 전체 개수를 모르는 페이지 — 다음이 있을 때만 다음 번호를 연다 (nextFlag → 받은 행 수와 크기 비교 → 행이 있으면) */
  openEnd?: boolean;
  nextFlag?: { key: string; last: boolean };
  /** 페이지 번호를 보내는 쿼리 파라미터 · 크기 파라미터 · 첫 페이지 번호 */
  pageParam?: ParamRow;
  sizeParam?: ParamRow;
  /** pageParam 이 페이지 번호가 아니라 건너뛸 개수 (skip · offset) — (page - 1) * PAGE_SIZE 로 보낸다 */
  offset?: boolean;
  pageStart: number;
  /** 페이지 넘김 — pages: 번호 (전체 페이지 수를 알 때), none: 첫 페이지만 */
  paging: 'pages' | 'none';
  /** 목록을 나눠 주지 않고 전부 돌려주는 API (페이지 · 개수 · 커서를 받지 않음) — 화면에서 나눌 수 있다 */
  whole?: boolean;
  /** 행 key 필드 (없으면 순번) */
  idKey?: string;
  /** 행 key 가 선택 필드 — 비면 순번으로 (key={row.id ?? index}) */
  idOptional?: boolean;
  /** 고를 수 있는 필드 (행 / 상세 기준, 중첩 객체는 한 단계 펼친 것까지) */
  fields: FieldAccess[];
  /** 기본 설계표 */
  columns: ColumnPlan[];
  /** 목록에서 행의 값을 빠짐없이 — 2단계 결과 화면(objectBlock)과 같은 값 · 순서 (columns 는 표에 맞춰 줄인 것) */
  fullColumns?: ColumnPlan[];
  /** 기본 목록 모양 */
  shape: 'table' | 'cards';
  /** 함께 쌓인 상세 API — 행을 누르면 그 화면으로 (id 를 넘김) */
  detail?: { fnName: string; param: string; field: string };
  /** 탭으로 쓸 수 있는 파라미터 — 첫째가 추천 (선택지가 있는 상태 값 먼저) */
  tabParams?: ControlHint[];
  /** 정렬 파라미터 — 첫째가 추천 */
  sortParams?: ControlHint[];
  /** 1단계 무한 스크롤 훅이 있어 "더 보기" 목록을 만들 수 있다 (L2+) */
  more?: boolean;
  /** 검색 조건 바 후보 (목록 위 검색 조건 — 2단계 검색 조건 폼이 실제 입력칸을 정한다) */
  search: SearchHint[];
  /** 상세 화면에서 요약 카드(큰 숫자)로 보일 수 있는 필드 — 추천이면 recommended (대시보드 집계처럼 숫자가 대부분인 응답) */
  stats?: { keys: string[]; recommended: boolean };
  /** 화면 값으로 바꿀 원본의 구조 — 목록은 행, 상세는 응답 객체 (L5 경계값 점검의 예시 값) */
  source?: Shape;
}

/* ───────────────────────── 이름 규칙 (팀 관례에 맞게 늘린다) ───────────────────────── */

export const ROLE_RULES = {
  id: /^(id|uuid|key)$|[a-z](Id|ID|No|Uuid)$/,
  title: /^(name|title|label|subject|nickname)$|[a-z](Name|Title|Nm)$/,
  status: /^(status|state|type|kind|grade|level|role|tier|category)$|[a-z](Status|State|Type|Kind|Grade|Code|Cd)$/,
  date: /(At|Date|Time|Dt|Day)$|^(date|time|createdAt|updatedAt|birthday)$/,
  image: /(image|img|thumb|thumbnail|photo|avatar|logo|banner|icon)/i,
  link: /(Url|Uri|Link|Href)$|^(url|uri|link|href|homepage)$/,
  email: /(^e?mail$|Email$|^email)/i,
  phone: /(phone|tel|mobile|fax)/i,
  money: /(price|amount|cost|fee|pay|point|balance|salary|discount|total)/i,
  longText: /(description|content|memo|comment|note|body|detail|summary|html|intro)/i,
} as const;

/** 정렬 파라미터 이름 (앞의 것이 먼저) */
const SORT_PARAMS = [/^(sort|sorting|sort_?by|sortType|sortKey|sort_?field|order_?by|ordering)$/i, /^order$/i];
/** 정렬 방향만 받는 파라미터 — 값이 asc · desc 뿐이거나, 값을 모르면 이름으로 */
const DIR_NAME = /^(order|dir|direction|(sort|order)_?(dir|direction)|sort_?order)$/i;
const DIR_VALUE = /^(asc|desc)(ending)?$/i;
const isDirParam = (p: ParamRow) => p.type === 'string' && (p.enum?.length ? p.enum.every((v) => DIR_VALUE.test(String(v))) : DIR_NAME.test(p.name));
/** 탭으로 추천할 선택지 개수 — 하나면 고를 것이 없고, 많으면 선택 상자가 낫다 */
const TAB_MAX = 8;

/** 페이지 번호 · 크기 파라미터 이름 */
const PAGE_PARAM = /^(page|pageNo|pageNum|pageNumber|pageIndex|currentPage)$/i;
const SIZE_PARAM = /^(size|pageSize|limit|perPage|rows|rowCount|count)$/i;
/** 건너뛸 개수 */
const OFFSET_PARAM = /^(offset|skip|startIndex)$/i;
export const isOffsetParam = (name: string) => OFFSET_PARAM.test(name);
const SORT_CURSOR = /^(sort|order|orderBy|direction|cursor|nextCursor)$/i;
/** 화면이 정하는 값(페이지 · 크기 · 정렬 · 커서) — 검색 조건 입력칸으로 그리지 않는다 */
export const isPageParam = (name: string) => PAGE_PARAM.test(name);
export const isSizeParam = (name: string) => SIZE_PARAM.test(name);
/** 서버가 목록을 잘라 주게 하는 값 (정렬은 아님) */
const CUT_PARAM = /^(offset|skip|start|after|before|cursor|nextCursor|nextToken|nextPageToken|nextKey|lastId|pageToken)$/i;
const cuts = (name: string) => PAGE_PARAM.test(name) || SIZE_PARAM.test(name) || CUT_PARAM.test(name);
export const isPagingParam = (name: string) => PAGE_PARAM.test(name) || SIZE_PARAM.test(name) || SORT_CURSOR.test(name) || SORT_PARAMS.some((re) => re.test(name)) || DIR_NAME.test(name);
/** 목록 표에 기본으로 보일 열 수 — 넘치는 필드는 숨김(설계표에서 켤 수 있다) */
export const MAX_COLUMNS = 7;

/** 선택지 값 → 배지 색 (이름 규칙 — 모르는 값은 회색) */
const TONE_RULES: [Tone, RegExp][] = [
  ['red', /(fail|error|cancel|reject|refund|expire|stop|block|ban|out|delete|close|denied|invalid)/i],
  ['amber', /(wait|pending|ready|hold|request|review|draft|prepar|process|progress|delay)/i],
  ['blue', /(on|active|open|sale|done|success|complete|paid|approve|confirm|ship|deliver|normal|ok|use|public)/i],
];
export const toneOf = (v: string | number): Tone => TONE_RULES.find(([, re]) => re.test(String(v)))?.[0] ?? 'gray';

/* ───────────────────────── 필드 역할 ───────────────────────── */

const rulesOf = (sh: Shape): ValueRules => (sh.kind === 'prim' ? (sh.rules ?? {}) : {});

/** 필드 하나의 역할 + 근거 */
export function roleOf(key: string, shape0: Shape): { role: FieldRole; why: string } {
  const { shape } = unwrap(shape0);
  const name = key.split('.').pop()!;
  if (shape.kind === 'array') {
    const it = unwrap(shape.item).shape;
    if (it.kind === 'object') return { role: 'list', why: '객체 배열' };
    return { role: 'text', why: '값 배열 — 쉼표로 이어 보임' };
  }
  if (shape.kind === 'object' || shape.kind === 'record') return { role: 'object', why: '중첩 객체' };
  const p = primOf(shape);
  if (!p) return { role: 'text', why: '모양을 모름' };
  const r = rulesOf(shape);
  const has = (k: keyof typeof ROLE_RULES) => ROLE_RULES[k].test(name);
  if (p.t === 'boolean') return { role: 'flag', why: '참 · 거짓 값' };
  if (shape.kind === 'prim' && shape.enum?.length) return { role: 'status', why: `선택지(enum ${shape.enum.length}개)가 있음` };
  if (r.format === 'date' || r.format === 'date-time') return { role: 'date', why: `format: ${r.format}` };
  if (r.format === 'email') return { role: 'email', why: 'format: email' };
  if (r.format === 'uri' || r.format === 'url') return has('image') ? { role: 'image', why: `format: ${r.format} + 이름 "${name}"` } : { role: 'link', why: `format: ${r.format}` };
  if (has('id') && !has('title')) return { role: 'id', why: `이름 "${name}" (id · xxxId)` };
  if (p.t === 'string') {
    if (has('image') && (has('link') || /^(image|img|thumbnail|thumb|photo|avatar|logo|banner)$/i.test(name))) return { role: 'image', why: `이름 "${name}"` };
    if (has('link')) return { role: 'link', why: `이름 "${name}"` };
    if (has('email')) return { role: 'email', why: `이름 "${name}"` };
    if (has('phone')) return { role: 'phone', why: `이름 "${name}"` };
    if (has('date')) return { role: 'date', why: `이름 "${name}"` };
    if ((r.maxLength ?? 0) > 200) return { role: 'longText', why: `maxLength ${r.maxLength}` };
    if (has('longText')) return { role: 'longText', why: `이름 "${name}"` };
    if (has('status')) return { role: 'status', why: `이름 "${name}" (선택지 모름 — 값 그대로 배지)` };
    if (has('title')) return { role: 'title', why: `이름 "${name}"` };
    return { role: 'text', why: '글자' };
  }
  if (has('money')) return { role: 'money', why: `이름 "${name}"` };
  if (has('status')) return { role: 'status', why: `이름 "${name}" (숫자 코드)` };
  return { role: 'number', why: '숫자' };
}

/** 목록 열 순서 — 작을수록 앞 */
const ORDER: Record<FieldRole, number> = { id: 0, image: 1, title: 2, status: 3, text: 4, money: 5, number: 6, flag: 7, date: 8, link: 9, email: 9, phone: 9, longText: 10, object: 11, list: 12 };

/** 설명 → 라벨 (괄호 설명은 뺀다), 없으면 이름. 영어 설명은 아는 이름이면 한국어로 */
const labelFrom = (desc: string | undefined, key: string) => (isEnglish(desc) && koLabel(key, desc)) || rawLabel(desc, key);
const rawLabel = (desc: string | undefined, key: string) => (desc ?? '').replace(/\s*\(.*\)\s*$/, '').trim().slice(0, 24) || key;

/** 행(객체)의 필드 — 단순 값 + 중첩 객체 한 단계 펼친 단순 값 + 묶음 · 하위 목록 그대로 */
function fieldsOf(item: Shape): FieldAccess[] {
  if (item.kind !== 'object') return [];
  const out: FieldAccess[] = [];
  for (const f of item.fields) {
    const u = unwrap(f.shape);
    const maybe = f.optional || u.nullable;
    out.push({ key: f.key, path: [{ key: f.key, maybe }], nullable: maybe, shape: u.shape, desc: f.desc });
    if (u.shape.kind === 'object')
      for (const c of u.shape.fields) {
        const cu = unwrap(c.shape);
        if (cu.shape.kind === 'object' || cu.shape.kind === 'array' || cu.shape.kind === 'record') continue;
        const cm = c.optional || cu.nullable;
        out.push({ key: `${f.key}.${c.key}`, path: [{ key: f.key, maybe }, { key: c.key, maybe: cm }], nullable: maybe || cm, shape: cu.shape, desc: c.desc ?? (f.desc ? `${labelFrom(f.desc, f.key)} ${c.key}` : undefined) });
      }
  }
  return out;
}

const optionsOf = (sh: Shape): ColumnOption[] =>
  sh.kind === 'prim' && sh.enum?.length ? sh.enum.filter((v): v is string | number => typeof v !== 'boolean').map((v) => ({ value: v, label: String(v), tone: toneOf(v) })) : [];

/** 기본 설계표 — 목록은 역할 순서 + 열 수 상한, 상세는 응답 순서 그대로 전부 */
function defaultColumns(kind: 'list' | 'detail', fields: FieldAccess[]): ColumnPlan[] {
  let titled = false;
  const rows = fields.map((f, i) => {
    let { role } = roleOf(f.key, f.shape);
    const child = f.path.length > 1;
    // 제목은 하나만 (첫 번째), 중첩 객체 안의 이름은 글자로
    if (role === 'title') {
      if (titled || child) role = 'text';
      else titled = true;
    }
    if (child && role === 'id') role = 'text';
    const col: ColumnPlan = { key: f.key, label: labelFrom(f.desc, f.key), role, show: true, options: optionsOf(f.shape) };
    return { col, i, child };
  });
  if (kind === 'detail') {
    // 상세는 응답을 빠짐없이 — 중첩 객체는 묶음 하나로 (펼친 조각은 숨김)
    for (const r of rows) r.col.show = !r.child;
    return rows.map((r) => r.col);
  }
  // 목록: 숫자 id · 긴 글 · 묶음 · 하위 목록은 숨기고, 중첩 객체는 안의 이름(제목 같은 것)만
  for (const r of rows) {
    const { col, child } = r;
    const f = fields[r.i];
    // 숫자 id · id 라는 이름은 숨기고, 주문번호 같은 글자 식별자는 보인다
    const numericId = col.role === 'id' && (primOf(f.shape)?.t === 'number' || /^(id|uuid|key)$/i.test(f.key));
    if (numericId || col.role === 'longText' || col.role === 'object' || col.role === 'list') col.show = false;
    if (child) col.show = ROLE_RULES.title.test(f.path[1].key);
  }
  const sorted = [...rows].sort((a, b) => ORDER[a.col.role] - ORDER[b.col.role] || a.i - b.i).map((r) => r.col);
  let shown = 0;
  for (const c of sorted) if (c.show && ++shown > MAX_COLUMNS) c.show = false;
  return sorted;
}

/** 안쪽 값까지 그려야 하는 열 — 객체 · 키가 자유로운 객체 · 객체 배열 */
export const isNested = (f: FieldAccess) => f.shape.kind === 'object' || f.shape.kind === 'record' || (f.shape.kind === 'array' && unwrap(f.shape.item).shape.kind === 'object');

/** 행의 값을 빠짐없이 — 단순 값(응답 순서) → 객체 · 하위 목록. 펼친 조각은 묶음 안에 이미 나오므로 끈 채로 뒤에 */
function fullColumns(columns: ColumnPlan[], fields: FieldAccess[]): ColumnPlan[] {
  const at = (f: FieldAccess) => (f.path.length > 1 ? 2 : isSimple(f.shape) ? 0 : 1);
  return [...fields].sort((a, b) => at(a) - at(b)).map((f) => ({ ...columns.find((c) => c.key === f.key)!, show: f.path.length === 1 }));
}

/* ───────────────────────── 화면 ───────────────────────── */


/** 쿼리 파라미터 → 검색 조건 바 후보 */
/** 검색어를 받는 요청 값 이름 */
export const isWordParam = (name: string) => /^(q|keyword|search|query|term|searchText|searchWord)$/i.test(name);

function searchHints(params: ParamRow[], skip: Set<string>): SearchHint[] {
  const out: SearchHint[] = [];
  for (const p of params) {
    if (p.in !== 'query' || skip.has(p.name) || isPagingParam(p.name)) continue;
    if (isWordParam(p.name)) out.push({ name: p.name, control: 'search', why: '검색어 이름' });
    else if (p.enum?.length) out.push({ name: p.name, control: 'select', why: `선택지 ${p.enum.length}개` });
    else if (p.type === 'boolean') out.push({ name: p.name, control: 'toggle', why: '참 · 거짓' });
    else if (p.rules?.format === 'date' || /^(from|to|start|end)(Date|At)?$|(From|To|Start|End)(Date)?$/.test(p.name)) out.push({ name: p.name, control: 'date', why: '기간 이름' });
    else out.push({ name: p.name, control: p.type === 'number' ? 'number' : 'text', why: p.type === 'number' ? '숫자' : '글자' });
  }
  return out;
}

/** 같은 도메인에 쌓인 상세 API (경로 파라미터 하나 · 객체 응답) 중 목록 행의 필드와 이어지는 것 */
function linkedDetail(api: ApiInput, fields: FieldAccess[], idKey: string | undefined, stack: ApiInput[]): ScreenAnalysis['detail'] {
  for (const d of stack) {
    if (d === api || d.purpose !== 'query' || d.method !== 'GET' || d.fnName === api.fnName) continue;
    const path = d.params.filter((p) => p.in === 'path' && p.name.trim());
    if (path.length !== 1) continue;
    const root = buildSpec(d, defaultApiSettings(), 2).respModel?.root;
    if (!root || root.kind !== 'object' || listOf(root)) continue;
    const param = path[0].name.trim();
    const top = fields.filter((f) => f.path.length === 1);
    // 같은 자원인지 — 도메인이 같거나, 상세 응답 필드가 목록 행 필드와 절반 이상 겹칠 때 (모든 경로가 /pet/… 아래라 공통 앞부분이 빠지면 도메인이 갈린다)
    const rowKeys = new Set(top.map((f) => f.key));
    const detailKeys = root.fields.map((f) => f.key);
    const sameShape = detailKeys.length > 0 && detailKeys.filter((k) => rowKeys.has(k)).length * 2 >= Math.max(detailKeys.length, rowKeys.size);
    if (d.domain !== api.domain && !sameShape) continue;
    // 같은 이름의 필드, 없으면 행 key 가 id 이고 파라미터가 도메인 이름 + Id (product → productId) 이거나 같은 모양의 상세일 때
    const field = top.find((f) => f.key === param)?.key ?? (idKey === 'id' && (param === `${camelCase(singular(api.domain))}Id` || sameShape) ? idKey : undefined);
    if (field) return { fnName: d.fnName, param, field };
  }
  return undefined;
}

/** 정렬 파라미터와 짝인 방향 파라미터 (없으면 undefined) */
export const sortDirOf = (a: ScreenAnalysis, param: string | undefined): ParamRow | undefined => a.sortParams?.find((h) => h.param.name === param)?.dir?.param;

/** 붙여 넣은 본문 예시가 page: 0 — 0부터 세는 서버 (Swagger 구조로 만든 예시의 0 은 뜻이 없다) */
function pastedZero(api: ApiInput, page: ParamRow | undefined): boolean {
  if (page?.in !== 'body' || api.schema?.body || !api.bodyExample.trim()) return false;
  const pr = parseExample(api.bodyExample);
  return pr.ok && (pr.value as Record<string, unknown> | null)?.[page.name] === 0;
}

/** 목록 위 탭 · 정렬로 쓸 수 있는 파라미터 — 경로 · 쿼리 · 본문 행 (이름으로 넘기는 값). 본문 예시(JSON 통째)의 필드는 뺀다 */
function controlHints(rows: ParamRow[], columns: ColumnPlan[]): Pick<ScreenAnalysis, 'tabParams' | 'sortParams'> {
  const hint = (param: ParamRow): ControlHint => ({ param, options: (param.enum ?? []).map((v) => ({ value: String(v), label: String(v) })) });
  const named = rows.filter((p) => p.name.trim() && p.type !== 'boolean');
  const found = SORT_PARAMS.flatMap((re) => named.filter((p) => re.test(p.name) && !p.type.endsWith('[]')));
  // 필드와 방향을 따로 받으면(sortBy · order) 방향은 정렬 선택지에 묶는다. 하나뿐이면 그것이 정렬 값
  const fields = found.filter((p) => !isDirParam(p));
  const dirRow = fields.length ? named.find((p) => isDirParam(p) && !fields.includes(p)) : undefined;
  const sorts = dirRow ? fields : found;
  const dirOf = (re: RegExp, other: string) => String(dirRow?.enum?.find((v) => re.test(String(v))) ?? other);
  const dir = dirRow && { param: dirRow, asc: dirOf(/^asc/i, 'asc'), desc: dirOf(/^desc/i, 'desc') };
  const sortHint = (param: ParamRow): ControlHint => {
    const h = hint(param);
    if (!dir) return h;
    const cols = columns.filter((c) => !c.key.includes('.'));
    const both = (key: string, text: string, role?: FieldRole): ControlOption[] => {
      const [up, down] = role === 'money' || role === 'number' ? ['낮은순', '높은순'] : role === 'date' ? ['오래된순', '최신순'] : ['오름차순', '내림차순'];
      return [{ value: key, label: `${text} ${up}`, dir: dir.asc }, { value: key, label: `${text} ${down}`, dir: dir.desc }];
    };
    const col = (role: FieldRole) => cols.find((c) => c.role === role && /price|amount|createdAt/i.test(c.key)) ?? cols.find((c) => c.role === role);
    const of = (role: FieldRole) => { const c = col(role); return c ? both(c.key, c.label || c.key, role) : []; };
    return {
      ...h,
      dir,
      options: h.options.flatMap((o) => { const c = cols.find((x) => x.key === o.value); return both(o.value, c?.label || o.label, c?.role); }),
      suggest: h.options.length ? undefined : [...of('date').reverse(), ...of('title'), ...of('money'), ...of('number')],
    };
  };
  const rank = (p: ParamRow) => {
    const n = p.enum?.length ?? 0;
    const fits = n >= 2 && n <= TAB_MAX;
    return (fits ? 0 : 2) + (ROLE_RULES.status.test(p.name) ? 0 : 1);
  };
  const tabs = named.filter((p) => !isPagingParam(p.name) && !found.includes(p) && p !== dirRow).sort((a, b) => rank(a) - rank(b));
  return { tabParams: tabs.map(hint), sortParams: sorts.map(sortHint) };
}

/** 요약 카드로 보일 값인지 — 숫자이고, 코드 · 식별자가 아닌 역할(금액 · 숫자)일 때 */
export const isStat = (role: FieldRole, acc: FieldAccess): boolean => (role === 'money' || role === 'number') && acc.shape.kind === 'prim' && acc.shape.t === 'number';
/** 요약 카드로 추천할 최소 숫자 필드 수 */
const STAT_MIN = 3;

/** API 하나를 화면으로 분석 (stack = 함께 쌓인 API — 이어지는 상세 찾기) */
export function analyzeScreen(api: ApiInput, stack: ApiInput[] = []): ScreenAnalysis {
  const none = (why: string[]): ScreenAnalysis => ({ kind: 'none', why, rowsKey: null, pageStart: 1, paging: 'none', fields: [], columns: [], shape: 'cards', search: [] });
  if (api.purpose !== 'query') return { ...none(['변경 API(useMutation) → 입력 화면. 입력칸은 2단계 상태 · 폼의 입력(라벨 · 입력칸 종류 · 규칙)을 그대로 따릅니다.']), kind: 'form' };
  const spec = buildSpec(api, defaultApiSettings(), 2);
  if (spec.respKind === 'blob')
    return {
      ...none(['파일 · 이미지 응답(Blob) → 이미지 화면. 이미지(image/*)면 <img> 로 그리고, 그 밖의 파일은 형식 · 크기와 내려받기 링크를 보여 줍니다.', '응답에 필드가 없어 설계표는 쓰지 않습니다.']),
      kind: 'file',
    };
  if (spec.respKind !== 'json') return none([spec.respKind === 'void' ? '응답 본문이 없습니다.' : '글자 응답 — 목록 · 상세로 나눌 구조가 없습니다.']);
  const root = spec.respModel?.root;
  if (!root) return none(['응답 구조를 모릅니다 — 1단계 ⑥ 응답 예시를 넣어 주세요.']);
  const why: string[] = [];
  // 감싸개를 풀지 않은 응답 — 안쪽이 아니라 success · data 같은 바깥 필드로 그리게 된다
  const wrapKey = spec.wrapper ? undefined : wrapperKeyOf(root);
  const wrapHint = wrapKey ? [`응답이 공통 감싸개 모양({ …, ${wrapKey} }) — 1단계 "공통 래퍼 해제 키" 에 ${wrapKey} 를 넣으면 (Swagger 는 연결 화면의 "공통 응답 래퍼 키") 안쪽 필드로 그립니다.`] : [];
  const list = listOf(root, !!spec.infinite);
  if (list) {
    const item = unwrap(list.item).shape;
    if (item.kind !== 'object' || !item.fields.length) return none(['목록 항목이 객체가 아닙니다 (값 목록) — 표 · 카드로 나눌 필드가 없습니다.']);
    why.push(list.field ? `응답의 ${list.field.key} 가 객체 배열 → 목록 화면` : '응답이 객체 배열 → 목록 화면');
    why.push(...wrapHint);
    const meta = pageMetaOf(root);
    const total = totalOf(meta.shape);
    const totalPages = numField(meta.shape, TOTAL_PAGES);
    // 쿼리와 본문(POST 조회) 어디에 있어도 화면이 정한다 — 본문은 칸으로 적은 것 · JSON 예시 모두
    const bodyPrims = (spec.bodyFields ?? []).flatMap((f) => (f.row ? [f.row] : []));
    const named = [...api.params.filter((p) => p.in === 'query' && p.name.trim()), ...(spec.bodyMode === 'rows' ? spec.bodyRows : bodyPrims)];
    const infiniteName = api.infinite === 'page' ? (api.infiniteParam?.trim() || 'page') : '';
    const numbered = named.find((p) => (infiniteName ? p.name === infiniteName : PAGE_PARAM.test(p.name)) && p.type !== 'boolean' && !p.type.endsWith('[]'));
    const sizeParam = named.find((p) => SIZE_PARAM.test(p.name) && (p.type === 'number' || (p.type === 'string' && !p.enum?.length)));
    // 페이지 번호 대신 건너뛸 개수를 받는 API (limit · skip) — 전체 개수와 크기를 알면 번호로 바꿔 보낸다
    const skipParam = !numbered && !spec.infinite && total && sizeParam ? named.find((p) => OFFSET_PARAM.test(p.name) && (p.type === 'number' || p.type === 'string')) : undefined;
    const pageParam = numbered ?? skipParam;
    const start = skipParam ? 1 : Number(api.infiniteStart?.trim() || (/0\s*부터/.test(pageParam?.desc ?? '') || pastedZero(api, pageParam) ? 0 : 1)) || 0;
    let paging: ScreenAnalysis['paging'] = 'none';
    let respSize: ReturnType<typeof numField>;
    let openEnd = false;
    let nextFlag: ScreenAnalysis['nextFlag'];
    if (total) why.push(`전체 개수 ${total.key} → "총 n건"`);
    if (pageParam && (totalPages || (total && sizeParam))) {
      paging = 'pages';
      why.push(skipParam ? `건너뛸 개수 ${skipParam.name} + 크기 ${sizeParam!.name} + ${total!.key} → 페이지 번호` : totalPages ? `페이지 파라미터 ${pageParam.name} + 전체 페이지 수 ${totalPages.key} → 페이지 번호` : `페이지 파라미터 ${pageParam.name} + ${total!.key} ÷ ${sizeParam!.name} → 페이지 번호`);
    } else if (pageParam && total && !named.some((p) => SIZE_PARAM.test(p.name))) {
      // 크기를 보내지 않는 API — 서버가 정한 개수를 응답에서 읽고, 없으면 사용자가 적는다
      paging = 'pages';
      respSize = numField(meta.shape, SIZE_KEYS);
      why.push(respSize ? `페이지 파라미터 ${pageParam.name} + ${total.key} ÷ 응답의 ${respSize.key} → 페이지 번호` : `페이지 파라미터 ${pageParam.name} + ${total.key} → 페이지 번호. 한 페이지 개수가 요청 · 응답에 없으니 "한 페이지 개수" 를 서버와 같게 적어 주세요.`);
    } else if (pageParam) {
      paging = 'pages';
      openEnd = true;
      nextFlag = nextFlagOf(meta.shape);
      respSize = numField(meta.shape, SIZE_KEYS);
      why.push(`페이지 파라미터 ${pageParam.name} 는 있지만 전체 개수(totalCount · totalPages)가 없음 → ${nextFlag ? `응답의 ${nextFlag.key} 로` : respSize || sizeParam ? `받은 행이 ${respSize ? `응답의 ${respSize.key}` : sizeParam!.name} 만큼 찼는지로` : '받은 행이 있는지로'} 다음 페이지를 판단해 한 쪽씩 넘김`);
    }
    const whole = paging === 'none' && !spec.infinite && !totalPages && !api.params.some((p) => cuts(p.name.trim())) && ![...api.bodyExample.matchAll(/"([\w-]+)"\s*:/g)].some((m) => cuts(m[1]));
    if (whole) why.push('페이지 · 개수를 받지 않아 전부 돌려주는 목록 → 화면에서 나눠 페이지 번호를 둘 수 있음');
    const id = idOf(item);
    if (id) why.push(`행 key ${id.key}`);
    const fields = fieldsOf(item);
    const columns = defaultColumns('list', fields);
    const controls = controlHints([...spec.pathParams, ...spec.queryParams, ...(spec.bodyMode === 'rows' ? spec.bodyRows : bodyPrims)], columns);
    const tab = controls.tabParams?.[0];
    if (tab?.options.length) why.push(`파라미터 ${tab.param.name} 의 선택지 ${tab.options.length}개 → 목록 위 탭으로 쓸 수 있음`);
    const sort = controls.sortParams?.[0];
    if (sort) why.push(`정렬 파라미터 ${sort.param.name}${sort.options.length ? ` (선택지 ${sort.options.length}개)` : ' (선택지는 직접 적기)'} → 정렬 선택 상자로 쓸 수 있음`);
    if (spec.infinite) why.push(`1단계 무한 스크롤(${spec.infinite.param.name}) → "더 보기" 목록으로 만들 수 있음 (L2 부터)`);
    const detail = linkedDetail(api, fields, id?.key, stack);
    if (detail) why.push(`상세 API ${detail.fnName}(${detail.param}) 가 함께 쌓여 있음 → 행을 누르면 ${detail.field} 를 넘김`);
    const shown = columns.filter((c) => c.show).length;
    const skip = new Set([pageParam?.name, ...(paging === 'pages' && sizeParam ? [sizeParam.name] : [])].filter((x): x is string => !!x));
    return {
      kind: 'list',
      why,
      rowsKey: list.field?.key ?? '',
      rowsOptional: list.field?.optional || undefined,
      totalKey: total?.key,
      totalOptional: total?.optional || meta.optional || undefined,
      totalPagesKey: totalPages?.key,
      totalPagesOptional: totalPages?.optional || meta.optional || undefined,
      metaKey: meta.key,
      metaOptional: meta.optional || undefined,
      respSizeKey: respSize?.key,
      manualSize: (paging === 'pages' && !openEnd && !totalPages && !sizeParam && !respSize) || undefined,
      openEnd: openEnd || undefined,
      nextFlag,
      pageParam: paging === 'pages' ? pageParam : undefined,
      sizeParam: paging === 'pages' && (!totalPages || skipParam) ? sizeParam : undefined,
      offset: !!skipParam || undefined,
      pageStart: start,
      paging,
      whole: whole || undefined,
      idKey: id?.key,
      idOptional: id?.optional || undefined,
      fields,
      columns,
      fullColumns: fullColumns(columns, fields),
      shape: shown <= MAX_COLUMNS ? 'table' : 'cards',
      detail,
      search: searchHints(api.params, skip),
      source: item,
      ...controls,
      more: !!spec.infinite,
    };
  }
  const obj = unwrap(root).shape;
  if (obj.kind === 'object' && obj.fields.length) {
    const path = api.params.filter((p) => p.in === 'path' && p.name.trim());
    why.push(path.length ? `경로 파라미터 ${path.map((p) => p.name).join(', ')} + 객체 응답 → 상세 화면` : '객체 응답 → 상세 화면 (항목 : 값)');
    why.push(...wrapHint);
    const fields = fieldsOf(obj);
    const columns = defaultColumns('detail', fields);
    const shown = columns.filter((c) => c.show);
    const statKeys = columns.filter((c) => isStat(c.role, fields.find((f) => f.key === c.key)!)).map((c) => c.key);
    // 하나를 가리키는 경로 값이 없고 숫자가 절반을 넘으면 집계 응답 (상품 상세의 가격 · 재고는 아님)
    const top = shown.filter((c) => statKeys.includes(c.key)).length;
    const recommended = !path.length && top >= STAT_MIN && top * 2 > shown.length;
    if (recommended) why.push(`경로 파라미터가 없고 ${shown.length}개 중 ${top}개가 숫자 → 요약 카드 (큰 숫자)로 보일 수 있음`);
    return { kind: 'detail', why, rowsKey: null, pageStart: 1, paging: 'none', idKey: undefined, fields, columns, shape: 'cards', search: [], source: obj, stats: { keys: statKeys, recommended } };
  }
  // 키가 자유로운 객체 (재고 수 · 상태별 개수 같은 집계) → 키 · 값 목록 — 행 { key, value }, 열 "항목 | 값"
  if (obj.kind === 'record') {
    const entry: Shape = {
      kind: 'object',
      fields: [
        { key: 'key', shape: { kind: 'prim', t: 'string' }, optional: false, desc: '응답 객체의 키' },
        { key: 'value', shape: obj.value, optional: false, desc: '그 키의 값' },
      ],
    };
    const fields = fieldsOf(entry);
    const columns: ColumnPlan[] = fields.map((f) => {
      const role = f.key === 'key' ? 'title' : roleOf('value', f.shape).role;
      return { key: f.key, label: f.key === 'key' ? '항목' : '값', role: role === 'title' ? 'text' : role, show: f.path.length === 1, options: optionsOf(f.shape) };
    });
    why.push('응답이 키가 자유로운 객체 → 키 · 값 목록 ("항목 | 값", 키마다 한 줄 — 행은 Object.entries)');
    return { kind: 'list', why, rowsKey: null, entries: true, pageStart: 1, paging: 'none', idKey: 'key', fields, columns, shape: 'table', search: searchHints(api.params, new Set()), source: entry };
  }
  return none(['응답이 값 하나라 목록 · 상세로 나누지 않습니다.']);
}

/** 설계표를 지금 응답에 맞춘다 — 사라진 필드는 빼고, 새 필드는 기본값으로 뒤에 (사용자가 고친 라벨 · 역할 · 순서는 지킨다) */
export function mergeColumns(saved: ColumnPlan[], fresh: ColumnPlan[]): ColumnPlan[] {
  const keys = new Set(fresh.map((c) => c.key));
  const kept = saved.filter((c) => keys.has(c.key));
  const have = new Set(kept.map((c) => c.key));
  return [...kept, ...fresh.filter((c) => !have.has(c.key)).map((c) => ({ ...c, show: false }))];
}

/** 예전에 저장한 설계표의 영어 설명 라벨을 새 규칙으로 — 직접 고친 라벨은 그대로 (바뀐 것이 없으면 받은 것 그대로) */
export function refreshColumnLabels(saved: ColumnPlan[], fields: FieldAccess[]): ColumnPlan[] {
  let changed = false;
  const next = saved.map((c) => {
    const f = fields.find((x) => x.key === c.key);
    if (!f || !isEnglish(f.desc) || c.label !== rawLabel(f.desc, c.key)) return c;
    const label = labelFrom(f.desc, c.key);
    if (label === c.label) return c;
    changed = true;
    return { ...c, label };
  });
  return changed ? next : saved;
}

/** 필드 이름 → 접근 경로 정보 */
export const fieldAccess = (a: ScreenAnalysis, key: string): FieldAccess | undefined => a.fields.find((f) => f.key === key);

