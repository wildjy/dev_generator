/** 응답 값이 생성된 타입(Shape)과 맞는지 필드 단위로 검사 */
import type { Shape } from '@/entities/api';
import type { TypeRow } from '../model/types';

export const describeShape = (s: Shape): string => {
  switch (s.kind) {
    case 'prim':
      return s.t;
    case 'null':
      return 'null';
    case 'unknown':
      return 'unknown';
    case 'array':
      return `${s.item.kind === 'union' ? `(${describeShape(s.item)})` : describeShape(s.item)}[]`;
    case 'object':
      return 'object';
    case 'record':
      return `Record<string, ${describeShape(s.value)}>`;
    case 'union':
      return s.options.map(describeShape).join(' | ');
  }
};
export const describeValue = (v: unknown): string => {
  if (v === null) return 'null';
  if (Array.isArray(v)) return `array(${v.length})`;
  if (typeof v === 'string') return `string "${v.length > 24 ? `${v.slice(0, 24)}…` : v}"`;
  if (typeof v === 'object') return 'object';
  if (typeof v === 'undefined') return '없음';
  return `${typeof v} ${String(v)}`;
};

export function matches(s: Shape, v: unknown): boolean {
  const rows: TypeRow[] = [];
  walk(s, v, '', rows, false);
  return !rows.some((r) => r.status === 'missing' || r.status === 'type');
}

export function walk(s: Shape, v: unknown, path: string, rows: TypeRow[], record = true) {
  const add = (status: TypeRow['status'], expected = describeShape(s)) => rows.push({ path: path || '(응답 전체)', expected, actual: describeValue(v), status });
  switch (s.kind) {
    case 'unknown':
      if (record) add('ok');
      return;
    case 'null':
      add(v === null ? 'ok' : 'type');
      return;
    case 'prim':
      add(typeof v === s.t ? 'ok' : 'type');
      return;
    case 'union': {
      const hit = s.options.find((o) => matches(o, v));
      if (!hit) add('type');
      else if (hit.kind === 'object' || hit.kind === 'array' || hit.kind === 'record') walk(hit, v, path, rows, record);
      else add('ok');
      return;
    }
    case 'array':
      if (!Array.isArray(v)) {
        add('type');
        return;
      }
      if (record) add('ok');
      v.forEach((item, i) => {
        const sub: TypeRow[] = [];
        walk(s.item, item, `${path}[${i}]`, sub, i === 0);
        rows.push(...(i === 0 ? sub : sub.filter((r) => r.status !== 'ok')));
      });
      return;
    case 'object': {
      if (!v || typeof v !== 'object' || Array.isArray(v)) {
        add('type');
        return;
      }
      if (record && path) add('ok');
      const o = v as Record<string, unknown>;
      for (const f of s.fields) {
        const p = path ? `${path}.${f.key}` : f.key;
        if (!(f.key in o) || o[f.key] === undefined) {
          if (!f.optional) rows.push({ path: p, expected: describeShape(f.shape), actual: '없음', status: 'missing' });
          else if (record) rows.push({ path: p, expected: `${describeShape(f.shape)} (선택)`, actual: '없음', status: 'ok' });
          continue;
        }
        walk(f.shape, o[f.key], p, rows, record);
      }
      for (const k of Object.keys(o))
        if (!s.fields.some((f) => f.key === k)) rows.push({ path: path ? `${path}.${k}` : k, expected: '(타입에 없음)', actual: describeValue(o[k]), status: 'extra' });
      return;
    }
    case 'record': {
      // 키는 자유 — 값마다 같은 모양인지 (첫 값은 결과에 남기고, 나머지는 틀린 것만)
      if (!v || typeof v !== 'object' || Array.isArray(v)) {
        add('type');
        return;
      }
      if (record) add('ok');
      Object.entries(v as Record<string, unknown>).forEach(([k, val], i) => {
        const sub: TypeRow[] = [];
        walk(s.value, val, path ? `${path}.${k}` : k, sub, record && i === 0);
        rows.push(...(i === 0 ? sub : sub.filter((r) => r.status !== 'ok')));
      });
      return;
    }
  }
}

export function checkType(s: Shape, v: unknown): TypeRow[] {
  const rows: TypeRow[] = [];
  walk(s, v, '', rows);
  return rows;
}
