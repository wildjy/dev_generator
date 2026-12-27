/**
 * 미리 보기 목 서버의 검색 — 조회 조건을 응답 항목의 필드와 이어 실제 서버처럼 거른다 (맞는 항목이 없으면 빈 목록).
 * 조건 이름 · 형식과 화면 분석의 필드 역할로 잇는다: 기간(from · to · startDate …) · 범위(minPrice …) · 검색어(부분 일치) · 연도 · 월 · 같은 값.
 * 이을 필드가 없는 조건(field: null)은 거르지 않고 화면에 알린다. API 테스트 페이지는 같은 값만 보는 check.ts 의 filterBody 를 그대로 쓴다
 * (거기서는 'test' 같은 임시 값을 자동으로 보내므로 검색어까지 거르면 늘 빈 목록이 된다).
 */
import { analyzeScreen, type ApiInput, type FieldRole, isPagingParam, type Spec } from '@/entities/api';
import { isObj, listKeyOf, type Obj, TOTAL_KEYS } from './listShape';

type How = 'same' | 'contains' | 'keyword' | 'from' | 'to' | 'min' | 'max' | 'day' | 'year' | 'month';
export interface FilterRule {
  /** 조건 이름 (본문 안쪽은 priceRange.min) */
  name: string;
  how: How;
  /** 견줄 필드 경로 — 검색어는 여러 개. null 이면 이을 필드가 없음 */
  fields: string[] | null;
}

const KEYWORD = /^(q|keyword|search|query|term|searchText|searchWord|searchKeyword|kwd)$/i;
const SORTING = /^(sort|order)(ing|By|Type|Key|Order|Dir|Direction)?$|^(dir|direction|ordering)$/i;
const START = new Set(['from', 'start', 'begin', 'since', 'after', 'min', 'gte', 'gt']);
const END = new Set(['to', 'end', 'until', 'before', 'max', 'lte', 'lt']);
/** 줄임말은 날짜 낱말과 함께일 때만 (stDt · bgnDe · edDt) */
const SHORT_START = new Set(['st', 'str', 'strt', 'bgn', 'fr', 'frm']);
const SHORT_END = new Set(['ed', 'en']);
const DATE_WORDS = new Set(['date', 'at', 'day', 'dt', 'de', 'time', 'datetime', 'ymd']);
const NUMERIC = new Set(['min', 'max', 'gte', 'lte', 'gt', 'lt']);
const TEXT_ROLES: FieldRole[] = ['id', 'title', 'text', 'longText', 'email', 'phone'];

const words = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const plain = (s: string) => words(s).join('');
const singular = (s: string) => s.replace(/ies$/, 'y').replace(/(s|x|z|ch|sh)es$/, '$1').replace(/([^s])s$/, '$1');

interface Column {
  key: string;
  role: FieldRole;
  /** 숫자 값 — 검색어로는 찾지 않는다 ("1" 에 숫자 id 가 걸리지 않게) */
  numeric: boolean;
}

function ruleFor(name: string, type: string, hasOptions: boolean, format: string | undefined, cols: Column[]): FilterRule {
  const none = (how: How): FilterRule => ({ name, how, fields: null });
  const to = (how: How, c: Column | undefined): FilterRule => (c ? { name, how, fields: [c.key] } : none(how));
  if (KEYWORD.test(name)) {
    const text = cols.filter((c) => TEXT_ROLES.includes(c.role) && !c.numeric).map((c) => c.key);
    return text.length ? { name, how: 'keyword', fields: text } : none('keyword');
  }
  // 1) 이름이 같은 필드 — status · statuses · categoryId(category.id)
  const exact = cols.find((c) => plain(c.key) === plain(name)) ?? cols.find((c) => plain(c.key) === singular(plain(name)));
  if (exact && exact.role !== 'object' && exact.role !== 'list') {
    if (exact.role === 'date') return to('day', exact);
    return to(!hasOptions && type === 'string' && ['title', 'text', 'longText', 'email', 'phone'].includes(exact.role) ? 'contains' : 'same', exact);
  }
  if (exact) return to('same', exact);
  // 2) 기간 · 범위
  const ws = words(name);
  const dated = ws.some((w) => DATE_WORDS.has(w));
  const start = ws.find((w) => START.has(w) || (dated && SHORT_START.has(w)));
  const end = ws.find((w) => END.has(w) || (dated && SHORT_END.has(w)));
  const dates = cols.filter((c) => c.role === 'date');
  const numbers = cols.filter((c) => c.role === 'money' || c.role === 'number');
  /** 이름에 든 낱말로 필드 고르기 — createdFrom → createdAt, minPrice → totalPrice. 낱말이 없으면 첫 필드, 있는데 못 찾으면 후보가 하나뿐일 때만 */
  const near = (list: Column[], base: string[]) => {
    const b = base.join('');
    if (!b) return list[0];
    return list.find((c) => plain(c.key).includes(b)) ?? (list === dates && list.length === 1 ? list[0] : undefined);
  };
  if (start || end) {
    const word = (start ?? end)!;
    const base = ws.filter((w) => w !== word && !DATE_WORDS.has(w) && w !== 'range' && w !== 'period' && w !== 'search');
    const asNumber = type === 'number' || (NUMERIC.has(word) && !dated && format !== 'date' && format !== 'date-time' && !near(dates, base.length ? base : ['?']));
    return asNumber ? to(start ? 'min' : 'max', near(numbers, base)) : to(start ? 'from' : 'to', near(dates, base));
  }
  // 3) 연도 · 월 · 하루
  const unit = ws.find((w) => w === 'year' || w === 'month');
  if (unit) return to(unit as How, near(dates, ws.filter((w) => w !== unit)));
  if (format === 'date' || dated) return to('day', near(dates, ws.filter((w) => !DATE_WORDS.has(w) && w !== 'search')));
  return none('same');
}

/** 조회 API 의 조건마다 어떤 필드를 어떻게 볼지 — 목록이 아니면 빈 배열 */
export function filterRules(input: ApiInput, spec: Spec): FilterRule[] {
  const a = analyzeScreen(input);
  if (input.purpose !== 'query' || a.kind !== 'list' || a.entries) return [];
  const numeric = new Set(a.fields.filter((f) => f.shape.kind === 'prim' && f.shape.t === 'number').map((f) => f.key));
  const cols: Column[] = a.columns.map((c) => ({ key: c.key, role: c.role, numeric: numeric.has(c.key) }));
  const skip = (n: string) => isPagingParam(n) || SORTING.test(n) || n === spec.infinite?.param.name;
  const out: FilterRule[] = [];
  for (const r of [...spec.queryParams, ...(spec.bodyMode === 'rows' ? spec.bodyRows : [])]) if (!skip(r.name)) out.push(ruleFor(r.name, r.type.replace('[]', ''), !!r.enum?.length, r.rules?.format, cols));
  // 본문 예시(JSON) — 한 단계 안쪽까지 (priceRange.min)
  if (spec.method !== 'GET' && spec.bodyMode !== 'rows') {
    try {
      const body: unknown = JSON.parse(input.bodyExample || '{}');
      for (const [name, v] of flat(isObj(body) ? body : {})) if (!skip(name)) out.push(ruleFor(name, typeof (Array.isArray(v) ? v[0] : v), false, undefined, cols));
    } catch {
      /* 본문 예시를 읽을 수 없으면 쿼리 조건만 */
    }
  }
  return out;
}

const flat = (o: Obj): [string, unknown][] => Object.entries(o).flatMap(([k, v]) => (isObj(v) ? Object.entries(v).map(([c, x]) => [`${k}.${c}`, x] as [string, unknown]) : [[k, v] as [string, unknown]]));

/** 필드 경로의 값 — 배열을 지나면 모두 */
function valuesAt(row: unknown, path: string[]): unknown[] {
  if (Array.isArray(row)) return row.flatMap((x) => valuesAt(x, path));
  if (!path.length) return isObj(row) ? Object.values(row).filter((x) => !isObj(x) && !Array.isArray(x)) : [row];
  return isObj(row) ? valuesAt(row[path[0]], path.slice(1)) : [];
}
/** 날짜를 숫자만으로 — 2026-12-20T10:00 · 20261220 · 밀리초 숫자를 같은 모양으로 */
const digits = (v: unknown) => (typeof v === 'number' && v > 1e11 ? new Date(v).toISOString() : String(v)).replace(/\D/g, '');

function pass(row: unknown, rule: FilterRule, wanted: string[]): boolean {
  const got = rule.fields!.flatMap((f) => valuesAt(row, f.split('.'))).filter((v) => v !== null && v !== undefined && v !== '');
  const [w] = wanted;
  const q = digits(w);
  /** 입력한 자리까지만 견준다 — 종료일 2026-12-20 은 그날 끝까지 포함 */
  const head = (v: unknown) => digits(v).slice(0, q.length);
  const has = (v: unknown) => String(v).toLowerCase().includes(w.trim().toLowerCase());
  switch (rule.how) {
    case 'keyword':
    case 'contains':
      return got.some((v) => wanted.length > 1 && rule.how === 'contains' ? wanted.includes(String(v)) : has(v));
    case 'from':
      return got.some((v) => head(v) >= q);
    case 'to':
      return got.some((v) => head(v) <= q);
    case 'day':
      return got.some((v) => head(v) === q);
    case 'year':
      return got.some((v) => digits(v).slice(0, 4) === q);
    case 'month':
      return got.some((v) => (q.length > 2 ? head(v) === q : Number(digits(v).slice(4, 6)) === Number(q)));
    case 'min':
      return got.some((v) => Number(v) >= Number(w));
    case 'max':
      return got.some((v) => Number(v) <= Number(w));
    default:
      return got.some((v) => wanted.includes(String(v)));
  }
}

/** 요청의 조건 값 — 쿼리와 본문에서 (빈 값은 조건 없음) */
function askedValues(rule: FilterRule, url: URL, body: Map<string, unknown>): string[] {
  const inBody = body.get(rule.name);
  const raw = url.searchParams.has(rule.name) ? url.searchParams.getAll(rule.name) : (Array.isArray(inBody) ? inBody : [inBody]).filter((v) => v !== undefined && v !== null).map(String);
  // 여러 값을 쉼표로 잇는 서버 방식 — 글자를 찾는 조건은 쉼표도 검색어
  const list = rule.how === 'same' ? raw.flatMap((v) => v.split(',')) : raw;
  return list.map((v) => v.trim()).filter(Boolean);
}

/** 응답 본문의 목록을 조건으로 거르고 전체 개수도 맞춘다 — 조건이 없으면 그대로 */
export function searchBody(spec: Spec, body: string, url: URL, reqBody: string | null, rules: FilterRule[]): string {
  if (!body) return body;
  try {
    const sent: unknown = reqBody ? JSON.parse(reqBody) : null;
    const values = new Map(isObj(sent) ? flat(sent) : []);
    const active = rules.filter((r) => r.fields).map((r) => ({ r, wanted: askedValues(r, url, values) })).filter((x) => x.wanted.length);
    if (!active.length) return body;
    const rowsOf = (list: unknown[]) => list.filter((row) => active.every(({ r, wanted }) => pass(row, r, wanted)));
    const holder = (h: Obj): Obj => {
      const key = listKeyOf(h);
      if (!key) return h;
      const list = rowsOf(h[key] as unknown[]);
      const out: Obj = { ...h, [key]: list };
      for (const k of TOTAL_KEYS) if (typeof out[k] === 'number') out[k] = list.length;
      return out;
    };
    const fix = (x: unknown) => (Array.isArray(x) ? rowsOf(x) : isObj(x) ? holder(x) : x);
    const parsed: unknown = JSON.parse(body);
    if (spec.wrapper && isObj(parsed)) return JSON.stringify({ ...parsed, [spec.wrapper.key]: fix(parsed[spec.wrapper.key]) });
    return JSON.stringify(fix(parsed));
  } catch {
    return body;
  }
}

const HOW_LABEL: Record<How, string> = { same: '같은 값', contains: '글자 포함', keyword: '글자 포함', from: '이후', to: '이전', min: '이상', max: '이하', day: '그날', year: '그 해', month: '그 달' };
/** 화면 안내 — 조건마다 견주는 필드, 이을 필드가 없는 조건 이름 */
export function describeRules(rules: FilterRule[]): { applied: string[]; skipped: string[] } {
  return {
    applied: rules.filter((r) => r.fields).map((r) => `${r.name} → ${r.fields!.join(' · ')} (${HOW_LABEL[r.how]})`),
    skipped: rules.filter((r) => !r.fields).map((r) => r.name),
  };
}
