/**
 * API 사용 가이드 — 가져온 API(ApiInput · Spec)를 사람이 읽고 따라 할 수 있는 설명으로 바꾼다.
 * 꼭 넣을 값 · 선택 값(들어가는 곳 · 타입 · 규칙 문장 · 선택지 · 예시 값), 본문 · 응답 모양, 예시 요청 주소,
 * 지금 넣은 값 점검(checkGuideValue). 화면(ApiGuideModal)과 API 테스트의 "예시 값으로 채우기" 가 함께 쓴다.
 */
import type { Field, Shape, ValueRules } from '../model/shape';
import type { Spec } from '../model/spec.types';
import type { ApiInput, ParamRow } from '../model/types';
import { infer, parseExample } from './inferType';
import { acceptTokens, isFileType, schemaShape } from './params';
import { enabledSample } from './queryOptions';
import { isPagingParam } from './uiPlan';

/** 값이 들어가는 곳 — path · query · body(본문 행 · 본문 필드) · gate(enabled 조건) */
export type GuideWhere = 'path' | 'query' | 'body' | 'gate';

export const GUIDE_WHERE_LABEL: Record<GuideWhere, string> = {
  path: '주소 경로',
  query: '주소 뒤 쿼리',
  body: '요청 본문',
  gate: 'enabled 조건',
};

export interface GuideItem {
  /** 이름 (본문 중첩은 address.city) */
  name: string;
  where: GuideWhere;
  /** 값 타입 (number · string · boolean · string[] · 객체 · 객체[] …) */
  type: string;
  required: boolean;
  desc: string;
  /** 규칙을 말로 (예: "1 ~ 100", "정수", "이메일 형식") */
  rules: string[];
  /** 고를 수 있는 값 */
  options: string[];
  /** 넣어 볼 수 있는 예시 값 (입력칸에 넣는 글자 — 배열은 쉼표로) */
  example: string;
  /** 예시 값이 문서에서 왔는지 — swagger: 문서의 example · default, desc: 설명에 적힌 값 (없으면 이름 · 타입으로 지어낸 값) */
  /** 예시 출처 — 문서 example · 설명에 적힌 값 · 응답 예시의 같은 이름 필드 (검색 조건) */
  exampleFrom?: 'swagger' | 'desc' | 'response';
  /** 비워 두면 */
  ifEmpty: string;
  /** 점검용 원래 규칙 · 원시 타입 */
  raw: { rules?: ValueRules; prim: 'string' | 'number' | 'boolean' | 'other'; array: boolean };
}

export interface GuideField {
  name: string;
  type: string;
  required: boolean;
  desc: string;
}

export interface ApiGuide {
  method: string;
  path: string;
  isMutation: boolean;
  title: string;
  /** 한눈에 보기 — 한 줄씩 */
  summary: string[];
  required: GuideItem[];
  optional: GuideItem[];
  /** enabled 조건 (없으면 undefined) */
  gate?: GuideItem;
  /** 본문 — 'fields' 객체(필드는 위 목록에 있음) · 'whole' 배열 등 통째로 · 'rows' 본문 행(위 목록) */
  body?: { mode: 'fields' | 'whole' | 'rows'; typeName: string; example: string };
  response: { kind: 'json' | 'text' | 'void' | 'blob'; shape: string; fields: GuideField[]; example: string; unwrap: string };
  /** 예시 값을 채운 요청 주소 (예: GET /api/v1/orders/me?year=2025) */
  requestLine: string;
  /** 1단계 명세 경고 (주소 · 파라미터가 맞지 않는 등) */
  warnings: string[];
  /** API 테스트의 요청 값 입력칸에 넣을 예시 (이름 → 글자, 본문은 __body) */
  fill: Record<string, string>;
}

/* ───────────── 규칙 → 문장 ───────────── */

const FORMAT_LABEL: Record<string, string> = {
  email: '이메일 형식',
  date: '날짜 (YYYY-MM-DD)',
  'date-time': '날짜 · 시간 (예: 2026-01-01T09:00:00Z)',
  uri: '주소(URL) 형식',
  url: '주소(URL) 형식',
  uuid: 'UUID 형식',
};

export function ruleTexts(r: ValueRules | undefined, array: boolean): string[] {
  if (!r) return [];
  const out: string[] = [];
  if (r.integer) out.push('정수');
  const lo = r.min != null ? `${r.min} ${r.exclusiveMin ? '초과' : '이상'}` : '';
  const hi = r.max != null ? `${r.max} ${r.exclusiveMax ? '미만' : '이하'}` : '';
  if (r.min != null && r.max != null && !r.exclusiveMin && !r.exclusiveMax) out.push(`${r.min} ~ ${r.max}`);
  else if (lo || hi) out.push([lo, hi].filter(Boolean).join(' · '));
  if (r.minLength != null && r.maxLength != null) out.push(`${r.minLength} ~ ${r.maxLength}자`);
  else if (r.minLength != null) out.push(`${r.minLength}자 이상`);
  else if (r.maxLength != null) out.push(`${r.maxLength}자 이하`);
  if (r.format) out.push(FORMAT_LABEL[r.format] ?? `${r.format} 형식`);
  if (r.pattern) out.push(`패턴 ${r.pattern}`);
  if (r.accept) out.push(`형식 ${r.accept}`);
  if (r.maxMb != null) out.push(`한 파일 ${r.maxMb}MB 이하`);
  if (array) {
    if (r.minItems != null && r.maxItems != null) out.push(`${r.minItems} ~ ${r.maxItems}개`);
    else if (r.minItems != null) out.push(`${r.minItems}개 이상`);
    else if (r.maxItems != null) out.push(`${r.maxItems}개 이하`);
  }
  return out;
}

/* ───────────── 예시 값 ───────────── */

const FORMAT_EXAMPLE: Record<string, string> = {
  email: 'user@example.com',
  date: '2026-01-01',
  'date-time': '2026-01-01T09:00:00Z',
  uri: 'https://example.com',
  url: 'https://example.com',
  uuid: '123e4567-e89b-12d3-a456-426614174000',
};

function numberExample(r: ValueRules | undefined, name: string): number {
  const lc = name.toLowerCase();
  let v = /^(size|limit|pagesize|perpage)$/.test(lc) ? 20 : /year$/.test(lc) ? 2026 : 1;
  if (r?.min != null) v = Math.max(v, r.exclusiveMin ? r.min + 1 : r.min);
  if (r?.max != null) v = Math.min(v, r.exclusiveMax ? r.max - 1 : r.max);
  if (r?.min != null && v < r.min) v = r.min;
  return r?.integer ? Math.ceil(v) : v;
}

function stringExample(r: ValueRules | undefined, name: string): string {
  if (r?.format && FORMAT_EXAMPLE[r.format]) return FORMAT_EXAMPLE[r.format];
  const lc = name.toLowerCase();
  let v = /email/.test(lc) ? 'user@example.com' : /(id|no|code)$/.test(lc) ? '1' : /(keyword|query|search|^q$)/.test(lc) ? '마우스' : /date$/.test(lc) ? '2026-01-01' : 'test';
  if (r?.minLength != null && v.length < r.minLength) v = v.padEnd(r.minLength, 'a');
  if (r?.maxLength != null && v.length > r.maxLength) v = v.slice(0, Math.max(r.maxLength, 1));
  return v;
}

/** 원시 값 하나의 예시 (선택지가 있으면 첫 값) */
function primExample(prim: GuideItem['raw']['prim'], r: ValueRules | undefined, options: string[], name: string, given?: unknown): string {
  if (given !== undefined && given !== null && typeof given !== 'object') return String(given);
  if (options.length) return options[0];
  if (prim === 'number') return String(numberExample(r, name));
  if (prim === 'boolean') return 'true';
  return stringExample(r, name);
}

function arrayExample(prim: GuideItem['raw']['prim'], r: ValueRules | undefined, options: string[], name: string, given?: unknown): string {
  if (Array.isArray(given) && given.every((x) => typeof x !== 'object')) return given.map(String).join(', ');
  const want = Math.max(1, Math.min(r?.maxItems ?? 2, Math.max(r?.minItems ?? 1, 1)));
  const pool = options.length ? options : prim === 'number' ? ['1', '2', '3'] : ['a', 'b', 'c'];
  return pool.slice(0, want).join(', ');
}

/**
 * 설명에 적힌 예시 값 하나 — "Use user1 for testing" · "e.g. 10" · "예: abc" · "example: abc" · "ex) abc".
 * 문서에 example 이 없을 때 예시 값으로 쓴다 (실제 서버에 있는 값을 알려 주는 경우가 많다)
 */
export function descExample(desc: string): string | undefined {
  const pats = [
    /\buse\s+['"`]?([^\s'"`,;)]+)['"`]?\s+(?:for|to)\s+test/i,
    /\be\.\s?g\.?,?\s*[:：]?\s*['"`]?([^\s'"`,;)]+)/i,
    /(?:^|[\s(])(?:예|예시|예\)|ex\)|example|for example)\s*[:：)]?\s+['"`]?([^\s'"`,;)]+)/i,
  ];
  for (const re of pats) {
    const m = desc.match(re);
    if (m?.[1] && !/^(for|the|a|an)$/i.test(m[1])) return m[1].replace(/[.。]$/, '');
  }
  return undefined;
}

/** 문서 예시 값이 타입에 맞는지 (숫자 칸에 글자 예시 등은 쓰지 않는다) */
function fitsType(prim: GuideItem['raw']['prim'], array: boolean, v: string): boolean {
  const items = array ? v.split(',').map((x) => x.trim()).filter(Boolean) : [v.trim()];
  if (!items.length || items.some((x) => !x)) return false;
  if (prim === 'number') return items.every((x) => Number.isFinite(Number(x)));
  if (prim === 'boolean') return items.every((x) => x === 'true' || x === 'false');
  return true;
}

/**
 * 설명에 적힌 값 목록 — "정렬 ('latest' | 'price')" 처럼 따옴표 값이 | 또는 , 로 2개 이상 이어진 경우.
 * 선택지(enum)가 없을 때 예시 값 · 안내에만 쓴다 (점검에는 쓰지 않는다 — 설명은 정확하지 않을 수 있음)
 */
export function descOptions(desc: string): string[] {
  const m = desc.match(/(['"`])[^'"`]+\1(\s*[|,/]\s*(['"`])[^'"`]+\3)+/);
  if (!m) return [];
  return [...m[0].matchAll(/(['"`])([^'"`]+)\1/g)].map((x) => x[2]);
}

/* ───────────── 값 점검 ───────────── */

/** 지금 넣은 값이 맞는지 — 오류 문장 (맞으면 null). 빈 값은 필수일 때만 오류 */
export function checkGuideValue(it: GuideItem, text: string | undefined): string | null {
  const raw = (text ?? '').trim();
  if (!raw) return it.required ? '비어 있음 — 꼭 넣어야 합니다' : null;
  const r = it.raw.rules ?? {};
  const items = it.raw.array ? raw.split(',').map((x) => x.trim()).filter(Boolean) : [raw];
  if (it.raw.array) {
    if (r.minItems != null && items.length < r.minItems) return `${r.minItems}개 이상 넣어야 합니다`;
    if (r.maxItems != null && items.length > r.maxItems) return `${r.maxItems}개까지만 넣을 수 있습니다`;
  }
  for (const v of items) {
    if (it.options.length && !it.options.includes(v)) return `"${v}" 는 고를 수 있는 값이 아닙니다 (${it.options.join(' · ')})`;
    if (it.raw.prim === 'number') {
      const n = Number(v);
      if (Number.isNaN(n)) return `"${v}" 는 숫자가 아닙니다`;
      if (r.integer && !Number.isInteger(n)) return '정수여야 합니다';
      if (r.min != null && (r.exclusiveMin ? n <= r.min : n < r.min)) return `${r.min} ${r.exclusiveMin ? '보다 커야' : '이상이어야'} 합니다`;
      if (r.max != null && (r.exclusiveMax ? n >= r.max : n > r.max)) return `${r.max} ${r.exclusiveMax ? '보다 작아야' : '이하여야'} 합니다`;
    } else if (it.raw.prim === 'boolean') {
      if (v !== 'true' && v !== 'false') return 'true 또는 false 여야 합니다';
    } else if (it.raw.prim === 'string') {
      if (r.minLength != null && v.length < r.minLength) return `${r.minLength}자 이상이어야 합니다`;
      if (r.maxLength != null && v.length > r.maxLength) return `${r.maxLength}자 이하여야 합니다`;
      if (r.pattern) {
        try {
          if (!new RegExp(r.pattern).test(v)) return `패턴 ${r.pattern} 에 맞지 않습니다`;
        } catch {
          /* 브라우저가 못 읽는 패턴은 건너뜀 */
        }
      }
      if (r.format === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return '이메일 형식이 아닙니다';
      if (r.format === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return '날짜 형식(YYYY-MM-DD)이 아닙니다';
      if (r.format === 'uuid' && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) return 'UUID 형식이 아닙니다';
      if ((r.format === 'uri' || r.format === 'url') && !/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) return '주소(URL) 형식이 아닙니다';
    }
  }
  return null;
}

/**
 * 덮어쓸 값 — 상태 · 폼의 ③ 입력칸(필수 · 규칙 · 선택지 · 라벨)처럼 API 를 가져온 뒤 사람이 고친 설정.
 * 이름이 같은 항목에 적용한다 (본문 중첩은 address.city)
 */
export interface GuideOverride {
  required?: boolean;
  rules?: ValueRules;
  options?: string[];
  label?: string;
}

function applyOverride(it: GuideItem, o: GuideOverride | undefined): GuideItem {
  if (!o) return it;
  const rules = o.rules ?? it.raw.rules;
  const options = o.options ?? it.options;
  const required = it.where === 'path' ? true : (o.required ?? it.required);
  const next: GuideItem = {
    ...it,
    required,
    desc: o.label && o.label !== it.name ? (it.desc && it.desc !== o.label ? `${o.label} — ${it.desc}` : o.label) : it.desc,
    rules: ruleTexts(rules, it.raw.array),
    options,
    ifEmpty: required ? (it.where === 'body' ? '— (서버가 거절할 수 있음)' : '— (요청이 막힘)') : IF_EMPTY[it.where],
    raw: { ...it.raw, rules },
  };
  // 예시가 고친 규칙에 맞지 않으면 다시 고른다
  if (next.raw.prim !== 'other' && checkGuideValue(next, next.example))
    next.example = next.raw.array ? arrayExample(next.raw.prim, rules, options, it.name) : primExample(next.raw.prim, rules, options, it.name);
  return next;
}

/* ───────────── 만들기 ───────────── */

const IF_EMPTY: Record<GuideWhere, string> = {
  path: '— (주소에 꼭 들어감)',
  query: '주소에 붙이지 않음',
  body: '본문에서 빠짐',
  gate: '요청하지 않음',
};

/**
 * 응답 예시에서 같은 이름 필드의 값 (처음 나오는 것) — 검색 조건 예시를 응답과 맞춰 목 서버가 거른 결과가 비지 않게.
 * 값 배열은 첫 값, 객체 배열(tags: [{ id, name }])은 첫 객체 안의 원시 값 (prim 이 string 이면 글자 우선) — 목 서버 거르기 규칙과 같다.
 */
function responseValue(resp: unknown, name: string, prim: GuideItem['raw']['prim']): string | undefined {
  const isPrim = (x: unknown): x is string | number | boolean => typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean';
  const pick = (v: unknown): string | undefined => {
    if (isPrim(v)) return String(v);
    if (Array.isArray(v)) return v.length ? pick(v[0]) : undefined;
    if (v && typeof v === 'object') {
      const vals = Object.values(v).filter(isPrim);
      return (vals.find((x) => typeof x === prim) ?? vals[0])?.toString();
    }
    return undefined;
  };
  const seen = new Set<unknown>();
  const walk = (o: unknown): string | undefined => {
    if (!o || typeof o !== 'object' || seen.has(o)) return undefined;
    seen.add(o);
    const rec = o as Record<string, unknown>;
    if (!Array.isArray(o) && name in rec) {
      const r = pick(rec[name]);
      if (r?.trim()) return r;
    }
    for (const x of Array.isArray(o) ? o : Object.values(rec)) {
      const r = walk(x);
      if (r !== undefined) return r;
    }
    return undefined;
  };
  return walk(resp);
}

/** 파일 예시 이름 — 받을 형식의 첫 번째에 맞춘다 */
function fileExample(accept: string | undefined): string {
  const t = acceptTokens(accept)[0] ?? '.png';
  if (t.startsWith('.')) return `sample${t}`;
  const sub = t.split('/')[1];
  return `sample.${sub === '*' ? (({ image: 'png', video: 'mp4', audio: 'mp3', text: 'txt' }) as Record<string, string>)[t.split('/')[0]] ?? 'bin' : sub === 'jpeg' ? 'jpg' : /^[a-z0-9]{2,4}$/.test(sub) ? sub : 'bin'}`;
}

function fromRow(r: ParamRow, resp?: unknown): GuideItem {
  const array = r.type.endsWith('[]');
  const prim = r.type.startsWith('number') ? 'number' : r.type === 'boolean' ? 'boolean' : 'string';
  const options = (r.enum ?? []).map(String);
  const where: GuideWhere = r.in;
  const required = r.in === 'path' ? true : r.required;
  // 선택지가 없으면 설명에 적힌 값으로 예시를 고른다
  const hinted = options.length || prim === 'boolean' ? [] : descOptions(r.desc);
  const pick = options.length ? options : hinted;
  // 문서 예시 값 — Swagger example · default, 없으면 설명에 적힌 값 ("Use user1 for testing"). 선택지에 없거나 타입이 다르면 쓰지 않는다
  // 검색 조건(쿼리)은 그다음 응답 예시의 같은 이름 필드 값 (findByTags 의 tags → 응답 tags[0].name)
  const docEx = [
    { v: r.example, from: 'swagger' as const },
    { v: descExample(r.desc), from: 'desc' as const },
    { v: r.in === 'query' && resp !== undefined && !isPagingParam(r.name) ? responseValue(resp, r.name, prim) : undefined, from: 'response' as const },
  ].find((x) => x.v !== undefined && fitsType(prim, array, x.v) && (!options.length || x.v.split(',').every((p) => options.includes(p.trim()))));
  return {
    name: r.name,
    where,
    type: r.type,
    required,
    desc: r.desc,
    rules: [...ruleTexts(r.rules, array), ...(hinted.length ? [`설명에 적힌 값: ${hinted.join(' · ')}`] : [])],
    options,
    example: isFileType(r.type) ? fileExample(r.rules?.accept) : docEx ? docEx.v!.trim() : array ? arrayExample(prim, r.rules, pick, r.name) : primExample(prim, r.rules, pick, r.name),
    ...(docEx ? { exampleFrom: docEx.from } : {}),
    ifEmpty: required ? '— (요청이 막힘)' : IF_EMPTY[where],
    raw: { rules: r.rules, prim, array },
  };
}

/** Shape → 사람이 읽는 타입 */
export function shapeLabel(s: Shape): string {
  switch (s.kind) {
    case 'prim':
      return s.t;
    case 'null':
      return 'null';
    case 'unknown':
      return '알 수 없음';
    case 'array':
      return `${shapeLabel(s.item)}[]`;
    case 'object':
      return '객체';
    case 'record':
      return `객체 (키 자유 · 값 ${shapeLabel(s.value)})`;
    case 'union':
      return s.options.map(shapeLabel).join(' | ');
  }
}

const unwrapNull = (s: Shape): Shape => (s.kind === 'union' ? (s.options.find((o) => o.kind !== 'null') ?? s) : s);

/** 본문 필드 → 항목 (원시 값 · 원시 값 배열, 객체는 한 단계 펼침) */
function bodyItems(fields: Field[], sample: Record<string, unknown> | undefined, prefix = '', parentOptional = false): GuideItem[] {
  const out: GuideItem[] = [];
  for (const f of fields) {
    const s = unwrapNull(f.shape);
    const name = prefix ? `${prefix}.${f.key}` : f.key;
    const given = sample?.[f.key];
    const required = !f.optional && !parentOptional;
    if (s.kind === 'object' && !prefix) {
      out.push(...bodyItems(s.fields, given && typeof given === 'object' && !Array.isArray(given) ? (given as Record<string, unknown>) : undefined, f.key, f.optional));
      continue;
    }
    const array = s.kind === 'array';
    const el = array ? unwrapNull(s.item) : s;
    const prim = el.kind === 'prim' ? el.t : 'other';
    const rules = el.kind === 'prim' ? { ...(el.rules ?? {}), ...(array && s.kind === 'array' ? (s.rules ?? {}) : {}) } : array && s.kind === 'array' ? s.rules : undefined;
    const options = el.kind === 'prim' ? (el.enum ?? []).map(String) : [];
    const example =
      prim === 'other'
        ? given !== undefined ? JSON.stringify(given) : array ? '[]' : '{}'
        : array
          ? arrayExample(prim, rules, options, f.key, given)
          : primExample(prim, rules, options, f.key, given);
    out.push({
      name,
      where: 'body',
      type: shapeLabel(s),
      required,
      desc: f.desc ?? '',
      rules: ruleTexts(rules, array),
      options,
      example,
      ifEmpty: required ? '— (서버가 거절할 수 있음)' : IF_EMPTY.body,
      raw: { rules, prim, array },
    });
  }
  return out;
}

function responseFields(s: Shape): { shape: string; fields: GuideField[] } {
  const t = unwrapNull(s);
  const list = (fields: Field[], prefix: string): GuideField[] =>
    fields.flatMap((f) => {
      const inner = unwrapNull(f.shape);
      const row = { name: `${prefix}${f.key}`, type: shapeLabel(f.shape), required: !f.optional, desc: f.desc ?? '' };
      // 한 단계 더 — 객체 · 객체 배열의 필드
      const sub = inner.kind === 'object' ? inner.fields : inner.kind === 'array' && unwrapNull(inner.item).kind === 'object' ? (unwrapNull(inner.item) as { fields: Field[] }).fields : null;
      return sub && !prefix ? [row, ...list(sub, `${f.key}${inner.kind === 'array' ? '[]' : ''}.`)] : [row];
    });
  if (t.kind === 'array') {
    const item = unwrapNull(t.item);
    return { shape: `목록(배열) — 항목 ${shapeLabel(item)}`, fields: item.kind === 'object' ? list(item.fields, '[].') : [] };
  }
  if (t.kind === 'object') return { shape: '객체', fields: list(t.fields, '') };
  return { shape: shapeLabel(t), fields: [] };
}

const pretty = (text: string) => {
  const p = parseExample(text);
  return p.ok ? JSON.stringify(p.value, null, 2) : text.trim();
};

export function buildApiGuide(input: ApiInput, spec: Spec, overrides?: Record<string, GuideOverride>): ApiGuide {
  const resp = spec.isMutation ? undefined : parseExample(input.responseExample);
  const rows = [...spec.pathParams, ...spec.queryParams, ...(spec.bodyMode === 'rows' ? spec.bodyRows : [])].map((r) => fromRow(r, resp?.ok ? resp.value : undefined));
  /** 본문 필드의 필수 여부를 스키마가 아닌 예시에서 짐작했는지 */
  let guessed = false;

  // 본문 (예시 · 스키마)
  let body: ApiGuide['body'];
  if (spec.bodyMode === 'exampleFields' || spec.bodyMode === 'exampleWhole') {
    const pr = parseExample(input.bodyExample);
    const shape = schemaShape(input.schema?.body, input.bodyExample) ?? (pr.ok ? infer(pr.value) : undefined);
    guessed = spec.bodyMode === 'exampleFields' && !schemaShape(input.schema?.body, input.bodyExample) && !overrides;
    if (spec.bodyMode === 'exampleFields' && shape?.kind === 'object')
      rows.push(...bodyItems(shape.fields, pr.ok && pr.value && typeof pr.value === 'object' ? (pr.value as Record<string, unknown>) : undefined));
    body = { mode: spec.bodyMode === 'exampleFields' ? 'fields' : 'whole', typeName: spec.bodyTypeName, example: pretty(input.bodyExample) };
  } else if (spec.bodyMode === 'rows') body = { mode: 'rows', typeName: spec.bodyTypeName, example: '' };

  const gate: GuideItem | undefined = spec.enabledBy
    ? {
        name: spec.enabledBy,
        where: 'gate',
        type: spec.enabledByType,
        required: true,
        desc: '요청을 보내도 되는지 정하는 값 (로그인 토큰 · 선택된 ID 등). 서버로 보내지는 않습니다.',
        rules: [],
        options: [],
        example: String(enabledSample(spec)),
        ifEmpty: IF_EMPTY.gate,
        raw: { prim: spec.enabledByType, array: false },
      }
    : undefined;

  // 응답
  let response: ApiGuide['response'] = { kind: spec.respKind, shape: spec.respKind === 'void' ? '없음' : spec.respKind === 'text' ? '글자(text)' : spec.respKind === 'blob' ? '파일 · 이미지(Blob)' : '알 수 없음', fields: [], example: '', unwrap: input.unwrapKey.trim() };
  const ex = input.responseExample.trim();
  if (spec.respKind === 'json' && ex) {
    const pr = parseExample(ex);
    let shape = schemaShape(input.schema?.response, ex) ?? (pr.ok ? infer(pr.value) : undefined);
    const key = input.unwrapKey.trim();
    if (shape && key && shape.kind === 'object') shape = shape.fields.find((f) => f.key === key)?.shape ?? shape;
    if (shape) response = { ...response, ...responseFields(shape), example: pretty(ex) };
  }

  const items = overrides ? rows.map((r) => applyOverride(r, overrides[r.name])) : rows;
  const required = items.filter((r) => r.required);
  const optional = items.filter((r) => !r.required);

  // 예시 요청 주소 — 경로는 예시 값, 쿼리는 필수만
  const path = spec.rawPath.replace(/\{(\w+)\}/g, (m, n: string) => encodeURIComponent(items.find((r) => r.name === n)?.example ?? m));
  const qs = required.filter((r) => r.where === 'query').flatMap((r) => (r.raw.array ? r.example.split(',').map((v) => `${r.name}=${encodeURIComponent(v.trim())}`) : [`${r.name}=${encodeURIComponent(r.example)}`]));
  const requestLine = `${spec.method} ${path}${qs.length ? `?${qs.join('&')}` : ''}`;

  // 한눈에 보기
  const summary: string[] = [
    spec.isMutation ? '변경 API — 서버의 데이터를 만들거나 바꿉니다 (useMutation). 실제 서버로 테스트하면 데이터가 정말 바뀝니다.' : '조회 API — 서버의 데이터를 읽기만 합니다 (useQuery).',
    required.length || optional.length
      ? `꼭 넣을 값 ${required.length}개${required.length ? ` (${required.map((r) => r.name).join(', ')})` : ''} · 넣어도 되는 값 ${optional.length}개`
      : '넣을 값이 없습니다 — 그대로 실행하면 됩니다.',
  ];
  if (guessed) summary.push('본문 필드의 필수 여부는 Swagger 스키마가 없어 알 수 없습니다 — 예시에 있는 값을 모두 꼭 넣을 값으로 보여 줍니다.');
  if (overrides) summary.push('필수 · 규칙 · 고를 수 있는 값은 ③ 입력칸 설정을 따릅니다 (고치면 여기도 바뀝니다).');
  if (gate) summary.push(`${gate.name} 이(가) ${spec.enabledByType === 'boolean' ? 'false 면' : '비어 있으면'} 화면에서 요청하지 않습니다 (enabled 조건).`);
  if (body?.mode === 'whole') summary.push(`요청 본문은 JSON 통째로 (${body.typeName}) — 예시를 고쳐서 보냅니다.`);
  summary.push(
    response.kind === 'void'
      ? '응답: 없음 (성공 여부만)'
      : response.kind === 'text'
        ? '응답: 글자(text)'
        : response.kind === 'blob'
          ? '응답: 파일 · 이미지 (Blob) — 이미지면 URL.createObjectURL 로 <img> 에, 아니면 내려받기 링크로'
          : `응답: ${response.shape}${response.unwrap ? ` — 공통 래퍼의 "${response.unwrap}" 안의 값` : ''}${response.fields.length ? ` · 필드 ${response.fields.filter((f) => !f.name.replace(/^\[\]\./, '').includes('.')).length}개` : ''}`,
  );

  // API 테스트 입력칸 채우기 (본문 행 · 쿼리 · 경로 · 조건 · 본문 JSON)
  const fill: Record<string, string> = {};
  for (const r of items) if (r.where !== 'body' || spec.bodyMode === 'rows') fill[r.name] = r.example;
  if (gate) fill[gate.name] = gate.example;
  if (body && body.mode !== 'rows') fill.__body = body.example;

  return {
    method: spec.method,
    path: spec.rawPath,
    isMutation: spec.isMutation,
    title: input.description || spec.fnName,
    summary,
    required,
    optional,
    gate,
    body,
    response,
    requestLine,
    warnings: spec.warnings,
    fill,
  };
}
