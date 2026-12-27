/**
 * 미리 보기의 "데이터 개수" — 응답 예시의 행을 원하는 개수로 늘리거나 줄인다 (생성 코드 · 저장된 응답 예시는 그대로).
 * 늘린 행은 예시 행을 돌려쓰되 행 key 는 겹치지 않게, 제목 · 금액 · 날짜는 조금씩 다르게(정렬이 눈에 보이도록) 바꾼다.
 * 그 밖의 값은 그대로 둔다 — 별점 같은 숫자는 범위를 벗어날 수 있고, categoryId 같은 값은 검색 조건과 맞아야 한다.
 */
import type { FieldRole, Spec } from '@/entities/api';
import { isObj, listKeyOf, type Obj, TOTAL_KEYS } from './listShape';

/** 직접 입력할 수 있는 최대 개수 */
export const MAX_ROWS = 1000;

export interface GrowPlan {
  count: number;
  /** 행 key 필드 — 겹치지 않게 바꾼다 */
  idKey?: string | null;
  /** 바꿀 열 — 화면 분석의 역할과 선택지 */
  columns: { key: string; role: FieldRole; options: { value: string | number }[] }[];
}

const DAY = 86_400_000;
/** 날짜 글자를 n 일 앞으로 — 시각 부분은 그대로 */
function daysBefore(v: string, n: number): string {
  const m = /^(\d{4}-\d{2}-\d{2})(.*)$/s.exec(v);
  const t = m ? Date.parse(`${m[1]}T00:00:00Z`) : NaN;
  return m && Number.isFinite(t) ? new Date(t - n * DAY).toISOString().slice(0, 10) + m[2] : v;
}
/** 금액을 한 자리 아래 단위로 조금 더한다 (39000 → 40000 …) */
const vary = (v: number, i: number) => {
  // 9.99 + 14 이 23.990000000000002 가 되지 않게 원래 소수 자리로 맞춘다
  const digits = Math.min(10, String(v).split('.')[1]?.length ?? 0);
  return v ? Number((v + 10 ** Math.max(0, Math.floor(Math.log10(Math.abs(v))) - 1) * ((i * 7) % 10)).toFixed(digits)) : v;
};

export function growRows(rows: unknown[], plan: GrowPlan): unknown[] {
  const n = rows.length;
  if (!n || plan.count <= n) return rows.slice(0, plan.count);
  const objs = rows.filter(isObj);
  const ids = plan.idKey ? objs.map((r) => r[plan.idKey!]).filter((v): v is number => typeof v === 'number') : [];
  const span = ids.length ? Math.max(...ids) - Math.min(...ids) + 1 : 1;
  /** 예시에 한 가지 상태만 있으면(Swagger 예시는 1건) 선택지를 돌아가며 — 탭마다 데이터가 나오게 */
  const cycled = plan.columns.filter((c) => c.role === 'status' && c.options.length > 1 && new Set(objs.map((r) => r[c.key])).size === 1);
  return Array.from({ length: plan.count }, (_, i) => {
    const src = rows[i % n];
    if (i < n || !isObj(src)) return src;
    const round = Math.floor(i / n);
    const out: Obj = { ...src };
    for (const { key, role } of plan.columns) {
      if (key === plan.idKey) continue;
      const v = out[key];
      // 안쪽 날짜(meta.updatedAt)도 — 기간 조건이 눈에 보이게
      const [box, inner] = key.split('.');
      const nested = inner && isObj(out[box]) ? out[box] : undefined;
      if (nested && role === 'date' && typeof nested[inner] === 'string') out[box] = { ...nested, [inner]: daysBefore(nested[inner], round * n) };
      if (role === 'title' && typeof v === 'string') out[key] = `${v} ${i + 1}`;
      // Swagger 로 만든 예시는 숫자가 모두 0 — 정렬이 눈에 보이도록 채운다 (그 밖의 숫자는 별점일 수 있어 1~5)
      else if (role === 'money' && typeof v === 'number') out[key] = v ? vary(v, i) : (((i * 7) % 10) + 1) * 1000;
      else if (role === 'number' && v === 0 && !key.includes('.')) out[key] = ((i * 3) % 5) + 1;
      else if (role === 'date' && typeof v === 'string') out[key] = daysBefore(v, round * n);
    }
    for (const c of cycled) if (typeof out[c.key] === 'string' || typeof out[c.key] === 'number') out[c.key] = c.options[i % c.options.length].value;
    const id = plan.idKey ? out[plan.idKey] : undefined;
    if (typeof id === 'number') out[plan.idKey!] = id + round * span;
    else if (typeof id === 'string') out[plan.idKey!] = `${id}-${round + 1}`;
    return out;
  });
}

/** 응답 본문의 목록을 늘리고 전체 개수도 맞춘다 (페이지 수는 나눌 때 listBody 가) — 목록이 없으면 그대로 */
export function growBody(spec: Spec, body: string, plan: GrowPlan): string {
  const holder = (h: Obj): Obj => {
    const key = listKeyOf(h);
    if (!key) return h;
    const out: Obj = { ...h, [key]: growRows(h[key] as unknown[], plan) };
    for (const k of TOTAL_KEYS) if (typeof out[k] === 'number') out[k] = (out[key] as unknown[]).length;
    return out;
  };
  const fix = (x: unknown) => (Array.isArray(x) ? growRows(x, plan) : isObj(x) ? holder(x) : x);
  try {
    const parsed: unknown = JSON.parse(body);
    if (spec.wrapper && isObj(parsed)) return JSON.stringify({ ...parsed, [spec.wrapper.key]: fix(parsed[spec.wrapper.key]) });
    return JSON.stringify(fix(parsed));
  } catch {
    return body;
  }
}

/** 응답 예시의 행 수 — 0 이면 늘릴 본보기가 없다 */
export function exampleRowCount(spec: Spec, body: string): number {
  try {
    const parsed: unknown = JSON.parse(body);
    const data = spec.wrapper && isObj(parsed) ? parsed[spec.wrapper.key] : parsed;
    if (Array.isArray(data)) return data.length;
    const key = isObj(data) ? listKeyOf(data) : undefined;
    return key ? ((data as Obj)[key] as unknown[]).length : 0;
  } catch {
    return 0;
  }
}
