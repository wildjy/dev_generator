/** 일괄 처리 미리 보기 — 목 서버가 성공시킨 삭제 · 변경을 목록 응답에 반영한다 (다시 불러오면 지운 행이 빠지고 바꾼 값이 보이게) */
import type { Spec } from '@/entities/api';
import { isObj, listKeyOf, type Obj, TOTAL_KEYS } from './listShape';

export interface RowEditPlan {
  /** 변경 API */
  spec: Spec;
  /** 목록 행의 ID 필드 */
  rowKey: string;
  /** 요청에서 ID 를 담은 값 이름 — null 이면 주소의 경로 값 */
  idName: string | null;
  /** 바꾸는 값의 이름 (행의 같은 이름 필드) — null 이면 행을 지운다. undefined 면 행은 그대로 (취소 · 승인 등 결과를 모름) */
  field: string | null | undefined;
}

export interface RowEdits {
  record: (method: string, url: URL, body: string | null) => void;
  apply: (spec: Spec, body: string) => string;
}

export function createRowEdits(plan: RowEditPlan): RowEdits {
  const gone = new Set<string>();
  const changed = new Map<string, unknown>();
  const segs = plan.spec.rawPath.split('?')[0].split('/').reverse();
  const at = segs.findIndex((s) => s.includes('{'));
  const read = (name: string, url: URL, body: string | null): unknown => {
    const q = url.searchParams.getAll(name);
    if (q.length) return q.flatMap((x) => x.split(','));
    try {
      const b: unknown = JSON.parse(body || 'null');
      return isObj(b) ? b[name] : undefined;
    } catch {
      return undefined;
    }
  };
  const rows = (list: unknown[]) =>
    list
      .filter((r) => !isObj(r) || !gone.has(String(r[plan.rowKey])))
      .map((r) => (isObj(r) && plan.field && plan.field in r && changed.has(String(r[plan.rowKey])) ? { ...r, [plan.field]: changed.get(String(r[plan.rowKey])) } : r));
  const holder = (h: Obj): Obj => {
    const key = listKeyOf(h);
    if (!key) return h;
    const before = h[key] as unknown[];
    const out: Obj = { ...h, [key]: rows(before) };
    for (const k of TOTAL_KEYS) if (typeof out[k] === 'number') out[k] = Math.max(0, (out[k] as number) - before.length + (out[key] as unknown[]).length);
    return out;
  };
  const fix = (x: unknown) => (Array.isArray(x) ? rows(x) : isObj(x) ? holder(x) : x);
  return {
    record(method, url, body) {
      if (method !== plan.spec.method || plan.field === undefined) return;
      const raw = plan.idName ? read(plan.idName, url, body) : decodeURIComponent(url.pathname.split('/').reverse()[at] ?? '');
      const value = plan.field ? read(plan.field, url, body) : undefined;
      for (const id of (Array.isArray(raw) ? raw : [raw]).filter((x) => x != null && x !== '').map(String)) {
        if (plan.field === null) gone.add(id);
        else changed.set(id, Array.isArray(value) ? value[0] : value);
      }
    },
    apply(spec, body) {
      if (!gone.size && !changed.size) return body;
      try {
        const parsed: unknown = JSON.parse(body);
        if (spec.wrapper && isObj(parsed)) return JSON.stringify({ ...parsed, [spec.wrapper.key]: fix(parsed[spec.wrapper.key]) });
        return JSON.stringify(fix(parsed));
      } catch {
        return body;
      }
    },
  };
}

/** 여러 API 의 반영을 하나로 (일괄 처리 + 삭제 버튼) */
export const mergeRowEdits = (all: RowEdits[]): RowEdits => ({
  record: (method, url, body) => all.forEach((e) => e.record(method, url, body)),
  apply: (spec, body) => all.reduce((b, e) => e.apply(spec, b), body),
});
