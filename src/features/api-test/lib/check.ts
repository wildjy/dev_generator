/**
 * 목 서버의 요청 검사 · 검색 거르기 — 실제 서버처럼 "값이 맞지 않으면 알려 준다".
 *
 * 1) checkRequest: 받은 요청(쿼리 · 본문)을 API 정보(필수 · 형식 · 선택지 · 규칙)로 검사 → 틀린 칸 목록 (있으면 400)
 * 2) filterBody : 조회 응답의 목록을 검색 조건으로 거른다 — 쿼리 이름과 같은 필드가 항목에 있으면 값이 같은 항목만 (없으면 빈 목록)
 *
 * 미리 보기(2 · 3단계)는 기간 · 검색어 · 범위까지 보는 filterRows.ts 를 쓴다.
 * 같은 값인지만 본다 (부분 검색 · 기간 · 크다/작다는 서버마다 달라 거르지 않는다). 페이지 · 크기 · 정렬 · 커서는 빼고 본다.
 */
import { acceptsFile, type ApiInput, isFileType, isPagingParam, type ParamRow, schemaShape, type Shape, type Spec, type ValueRules } from '@/entities/api';
import { isObj, listKeyOf, type Obj, TOTAL_KEYS } from './listShape';

export interface RequestIssue {
  /** 틀린 칸 (본문 안쪽은 a.b · a[0].b) */
  field: string;
  message: string;
}

const empty = (v: unknown) => v === undefined || v === null || v === '';

const FORMATS: Record<string, [RegExp, string]> = {
  email: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, '이메일 형식'],
  date: [/^\d{4}-\d{2}-\d{2}$/, '날짜 형식(YYYY-MM-DD)'],
  'date-time': [/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/, '날짜 · 시간 형식(YYYY-MM-DDTHH:mm)'],
  uuid: [/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'UUID 형식'],
  uri: [/^[a-z][a-z0-9+.-]*:\/\//i, '주소(URI) 형식'],
};

/** 값 하나의 규칙 검사 — 틀리면 문구 */
function ruleMessage(v: unknown, t: 'string' | 'number' | 'boolean', rules: ValueRules | undefined, options: (string | number | boolean)[] | undefined): string | null {
  if (t === 'number') {
    const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
    if (!Number.isFinite(n)) return `숫자여야 합니다 (받은 값: ${JSON.stringify(v)})`;
    if (rules?.integer && !Number.isInteger(n)) return '정수여야 합니다';
    if (rules?.min !== undefined && (rules.exclusiveMin ? n <= rules.min : n < rules.min)) return `${rules.min} ${rules.exclusiveMin ? '보다 커야' : '이상이어야'} 합니다`;
    if (rules?.max !== undefined && (rules.exclusiveMax ? n >= rules.max : n > rules.max)) return `${rules.max} ${rules.exclusiveMax ? '보다 작아야' : '이하여야'} 합니다`;
  } else if (t === 'boolean') {
    if (!(typeof v === 'boolean' || v === 'true' || v === 'false')) return `true / false 여야 합니다 (받은 값: ${JSON.stringify(v)})`;
  } else {
    if (typeof v !== 'string') return `문자열이어야 합니다 (받은 값: ${JSON.stringify(v)})`;
    if (rules?.minLength !== undefined && v.length < rules.minLength) return `${rules.minLength}자 이상이어야 합니다`;
    if (rules?.maxLength !== undefined && v.length > rules.maxLength) return `${rules.maxLength}자 이하여야 합니다`;
    if (rules?.pattern) {
      try {
        if (!new RegExp(rules.pattern).test(v)) return `형식(${rules.pattern})에 맞지 않습니다`;
      } catch {
        /* 잘못된 패턴은 건너뛴다 */
      }
    }
    const f = rules?.format && FORMATS[rules.format];
    if (f && !f[0].test(v)) return `${f[1]}이 아닙니다`;
  }
  if (options?.length && !options.some((o) => String(o) === String(v))) return `선택지(${options.join(' · ')})에 없는 값입니다 (받은 값: ${JSON.stringify(v)})`;
  return null;
}

/** 파일 검사 — readBody 가 적은 { name, size, type } */
function fileMessage(v: unknown, rules: ValueRules | undefined): string | null {
  if (!isObj(v) || typeof v.name !== 'string') return '파일이어야 합니다';
  if (!acceptsFile(rules?.accept, { name: v.name, type: String(v.type ?? '') })) return `받는 형식(${rules?.accept})이 아닙니다 (받은 파일: ${v.name})`;
  if (rules?.maxMb !== undefined && Number(v.size) > rules.maxMb * 1024 * 1024) return `${rules.maxMb}MB 이하여야 합니다`;
  return null;
}

/** 파라미터 행(쿼리 · 본문 행) 검사 — values 는 받은 값들 (배열 파라미터는 여러 개) */
function checkRow(r: ParamRow, values: unknown[], issues: RequestIssue[]) {
  const got = values.filter((v) => !empty(v));
  if (!got.length) {
    if (r.required) issues.push({ field: r.name, message: '필수 값이 없습니다' });
    return;
  }
  const t = r.type.startsWith('number') ? 'number' : r.type === 'boolean' ? 'boolean' : 'string';
  const many = r.type.endsWith('[]');
  if (many && r.rules?.minItems !== undefined && got.length < r.rules.minItems) issues.push({ field: r.name, message: `${r.rules.minItems}개 이상 골라야 합니다` });
  if (many && r.rules?.maxItems !== undefined && got.length > r.rules.maxItems) issues.push({ field: r.name, message: `${r.rules.maxItems}개 이하로 골라야 합니다` });
  for (const v of many ? got : got.slice(0, 1)) {
    const m = isFileType(r.type) ? fileMessage(v, r.rules) : ruleMessage(t !== 'string' || typeof v === 'string' ? v : String(v), t, r.rules, r.enum);
    if (m) {
      issues.push({ field: r.name, message: m });
      return;
    }
  }
}

/** 본문 값을 Swagger 스키마 구조로 검사 (안쪽 객체 · 배열까지) */
function checkShape(v: unknown, s: Shape, path: string, issues: RequestIssue[], depth = 0) {
  if (depth > 6 || empty(v)) return;
  if (s.kind === 'prim') {
    const m = ruleMessage(v, s.t, s.rules, s.enum);
    if (m) issues.push({ field: path, message: m });
  } else if (s.kind === 'array') {
    if (!Array.isArray(v)) return void issues.push({ field: path, message: '목록(배열)이어야 합니다' });
    if (s.rules?.minItems !== undefined && v.length < s.rules.minItems) issues.push({ field: path, message: `${s.rules.minItems}개 이상이어야 합니다` });
    if (s.rules?.maxItems !== undefined && v.length > s.rules.maxItems) issues.push({ field: path, message: `${s.rules.maxItems}개 이하여야 합니다` });
    v.forEach((x, i) => checkShape(x, s.item, `${path}[${i}]`, issues, depth + 1));
  } else if (s.kind === 'object') {
    if (!isObj(v)) return void issues.push({ field: path, message: '객체여야 합니다' });
    for (const f of s.fields) {
      const key = path ? `${path}.${f.key}` : f.key;
      if (empty(v[f.key])) {
        if (!f.optional) issues.push({ field: key, message: '필수 값이 없습니다' });
      } else checkShape(v[f.key], f.shape, key, issues, depth + 1);
    }
  }
}

/** 경로 파라미터 검사 — 주소에서 값을 꺼내 형식 · 규칙과 비교 (목 서버의 400 에는 쓰지 않고 오류가 난 곳을 찾을 때 쓴다) */
export function checkPathParams(spec: Spec, url: URL): RequestIssue[] {
  const names: string[] = [];
  const re = spec.relPath
    .split(/(\{[^}]+\})/)
    .map((seg) => (seg.startsWith('{') ? (names.push(seg.slice(1, -1)), '([^/]*)') : seg.replace(/[.*+?^$()|[\]\\]/g, '\\$&')))
    .join('');
  const m = url.pathname.match(new RegExp(`(?:^|/)${re}/?$`));
  if (!m) return [];
  const issues: RequestIssue[] = [];
  names.forEach((name, i) => {
    let v = m[i + 1];
    try {
      v = decodeURIComponent(v);
    } catch {
      /* 잘못된 % 표기는 그대로 */
    }
    const row = spec.pathParams.find((p) => p.name === name);
    if (['undefined', 'null', 'NaN'].includes(v)) issues.push({ field: name, message: `값이 없이 "${v}" 로 보냈습니다` });
    else if (row) checkRow({ ...row, required: true }, [v], issues);
  });
  return issues;
}

/** 받은 요청을 API 정보로 검사한다 — 틀린 칸이 없으면 빈 배열 */
export function checkRequest(input: ApiInput, spec: Spec, url: URL, body: string | null): RequestIssue[] {
  const issues: RequestIssue[] = [];
  for (const r of spec.queryParams) {
    const raw = url.searchParams.getAll(r.name);
    checkRow(r, r.type.endsWith('[]') ? raw.flatMap((x) => x.split(',')) : raw, issues);
  }
  if (spec.method !== 'GET' && (spec.bodyRows.length || input.schema?.body)) {
    let parsed: unknown;
    try {
      parsed = body ? JSON.parse(body) : undefined;
    } catch {
      return [...issues, { field: '', message: '본문이 JSON 이 아닙니다' }];
    }
    const shape = spec.multipart ? undefined : schemaShape(input.schema?.body, input.bodyExample);
    if (shape) {
      if (parsed === undefined) issues.push({ field: '', message: '본문이 없습니다' });
      else checkShape(parsed, shape, '', issues);
    } else {
      const o = isObj(parsed) ? parsed : {};
      for (const r of spec.bodyRows) checkRow(r, Array.isArray(o[r.name]) ? (o[r.name] as unknown[]) : [o[r.name]], issues);
    }
  }
  return issues;
}

/** 필드 값이 검색 값 중 하나와 같은지 — 배열은 하나라도, 객체(예: tags 의 { id, name })는 그 안의 값 하나라도 */
function matches(v: unknown, wanted: string[]): boolean {
  if (Array.isArray(v)) return v.some((x) => matches(x, wanted));
  if (isObj(v)) return Object.values(v).some((x) => !isObj(x) && !Array.isArray(x) && matches(x, wanted));
  return !empty(v) && wanted.includes(String(v));
}

/** 목록에서 검색 조건에 맞는 항목만 — 항목에 그 이름의 필드가 없는 조건은 건너뛴다 */
function filterList(list: unknown[], conds: [string, string[]][]): unknown[] {
  const usable = conds.filter(([name]) => list.some((x) => isObj(x) && name in x));
  if (!usable.length) return list;
  return list.filter((x) => isObj(x) && usable.every(([name, wanted]) => !(name in x) || matches(x[name], wanted)));
}

/** 목록을 담은 객체 — 목록을 거르고 전체 개수도 맞춘다 */
function filterHolder(o: Obj, conds: [string, string[]][]): Obj {
  const key = listKeyOf(o);
  if (!key) return o;
  const list = filterList(o[key] as unknown[], conds);
  const out: Obj = { ...o, [key]: list };
  for (const k of TOTAL_KEYS) if (typeof out[k] === 'number') out[k] = list.length;
  return out;
}

/** 조회 응답 본문을 검색 조건으로 거른다 — 거를 수 없으면 원래 본문 */
export function filterBody(spec: Spec, body: string, url: URL): string {
  if (spec.method !== 'GET' || !body) return body;
  const skip = new Set([spec.infinite?.param.name].filter(Boolean));
  const conds: [string, string[]][] = spec.queryParams
    .filter((r) => !skip.has(r.name) && !isPagingParam(r.name))
    .map((r) => [r.name, url.searchParams.getAll(r.name).flatMap((x) => x.split(',')).map((x) => x.trim()).filter(Boolean)] as [string, string[]])
    .filter(([, wanted]) => wanted.length > 0);
  if (!conds.length) return body;
  try {
    const parsed = JSON.parse(body);
    if (Array.isArray(parsed)) return JSON.stringify(filterList(parsed, conds));
    if (!isObj(parsed)) return body;
    if (spec.wrapper && isObj(parsed[spec.wrapper.key])) return JSON.stringify({ ...parsed, [spec.wrapper.key]: filterHolder(parsed[spec.wrapper.key] as Obj, conds) });
    if (spec.wrapper && Array.isArray(parsed[spec.wrapper.key])) return JSON.stringify({ ...parsed, [spec.wrapper.key]: filterList(parsed[spec.wrapper.key] as unknown[], conds) });
    return JSON.stringify(filterHolder(parsed, conds));
  } catch {
    return body;
  }
}
