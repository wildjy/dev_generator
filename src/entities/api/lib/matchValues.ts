import type { FieldMatch } from '../model/screen.types';

/** 쉼표로 적은 값 목록 (조건 규칙 · 입력칸 조건) */
export const matchValues = (m: Pick<FieldMatch, 'values'>): string[] => [...new Set(m.values.split(',').map((x) => x.trim()).filter(Boolean))];
