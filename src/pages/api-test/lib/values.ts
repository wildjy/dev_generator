/** 요청 값 입력칸 ↔ 실행 값 (초기값 · 타입 변환 · 검사) */
import type { ApiInput, ParamRow, Spec } from '@/entities/api';
import { defaultValue } from '@/features/api-test';
import type { Texts } from '../model/types';
import { pretty } from './format';

export const rowsOf = (s: Spec): ParamRow[] => [...s.pathParams, ...s.queryParams, ...(s.bodyMode === 'rows' ? s.bodyRows : [])];

export function initialTexts(input: ApiInput, s: Spec): Texts {
  const t: Texts = {};
  for (const r of rowsOf(s)) {
    const d = defaultValue(r.type);
    t[r.name] = r.required ? (Array.isArray(d) ? d.join(', ') : String(d)) : '';
  }
  if (s.enabledBy) t[s.enabledBy] = 'test';
  if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole') t.__body = pretty(input.bodyExample);
  return t;
}

export function toValues(s: Spec, t: Texts): { values: Record<string, unknown>; errors: string[] } {
  const values: Record<string, unknown> = {};
  const errors: string[] = [];
  for (const r of rowsOf(s)) {
    const raw = (t[r.name] ?? '').trim();
    if (raw === '') {
      if (r.required) errors.push(`${r.name} 은(는) 필수입니다.`);
      continue;
    }
    if (r.type.endsWith('[]')) {
      // 배열: 쉼표로 구분 (예: 2026, 2025)
      const items = raw.split(',').map((x) => x.trim()).filter(Boolean);
      if (r.type === 'number[]') {
        if (items.some((x) => Number.isNaN(Number(x)))) errors.push(`${r.name} 은(는) 쉼표로 구분한 숫자여야 합니다.`);
        values[r.name] = items.map(Number);
      } else values[r.name] = items;
    } else if (r.type === 'number') {
      if (Number.isNaN(Number(raw))) errors.push(`${r.name} 은(는) 숫자여야 합니다.`);
      values[r.name] = Number(raw);
    } else if (r.type === 'boolean') values[r.name] = raw === 'true';
    else values[r.name] = raw;
  }
  if (s.enabledBy) values[s.enabledBy] = t[s.enabledBy] ?? '';
  if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole') {
    try {
      values.body = JSON.parse(t.__body || 'null');
    } catch (e) {
      errors.push(`요청 본문 JSON 오류: ${(e as Error).message}`);
    }
  }
  return { values, errors };
}
