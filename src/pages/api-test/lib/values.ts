/** 요청 값 입력칸 ↔ 실행 값 (초기값 · 타입 변환 · 검사) */
import { type ApiInput, buildApiGuide, enabledSample, isFileType, type ParamRow, type Spec } from '@/entities/api';
import { defaultValue, sampleFile } from '@/features/api-test';
import type { Texts } from '../model/types';
import { pretty } from './format';

export const rowsOf = (s: Spec): ParamRow[] => [...s.pathParams, ...s.queryParams, ...(s.bodyMode === 'rows' ? s.bodyRows : [])];

/**
 * 실제 서버 HTTP 오류의 단서 — 보낸 값이 문서 예시(Swagger example · 설명에 적힌 값)와 다른 칸.
 * 없는 데이터를 찾으면 404 대신 500 을 돌려주는 서버도 있어, 오류 원인 옆에 알려 준다
 */
export function exampleHints(input: ApiInput, s: Spec, t: Texts): string[] {
  const g = buildApiGuide(input, s);
  return [...g.required, ...g.optional]
    // 응답 예시에서 고른 값은 실제 서버 데이터와 무관하다 — 문서 · 설명의 예시만 단서로
    .filter((it) => (it.exampleFrom === 'swagger' || it.exampleFrom === 'desc') && it.where !== 'body' && (t[it.name] ?? '').trim() && (t[it.name] ?? '').trim() !== it.example)
    .map((it) => `보낸 값 ${it.name} = ${(t[it.name] ?? '').trim()} 은(는) 문서의 예시 값(${it.example}${it.exampleFrom === 'desc' ? ` — 설명: "${it.desc}"` : ''})과 다릅니다. 서버에 없는 데이터를 찾으면 404 대신 500 을 돌려주는 서버도 있습니다 — 사용 가이드의 "예시 값으로 채우기" 로 바꿔 다시 실행해 보세요.`);
}

/** 처음 값 — 필수 값은 사용 가이드의 예시 값(문서 example · 설명에 적힌 값 · 선택지 · 규칙에 맞춘 값)과 같게, 선택 값은 비움 */
export function initialTexts(input: ApiInput, s: Spec): Texts {
  const t: Texts = {};
  const fill = buildApiGuide(input, s).fill;
  for (const r of rowsOf(s)) {
    const d = defaultValue(r.type);
    t[r.name] = r.required ? (fill[r.name] ?? (Array.isArray(d) ? d.join(', ') : String(d))) : '';
  }
  if (s.enabledBy) t[s.enabledBy] = String(enabledSample(s));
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
    if (isFileType(r.type)) {
      // 파일은 이름만 저장하고, 보낼 때 그 이름의 시험용 파일을 만든다
      const files = raw.split(',').map((x) => x.trim()).filter(Boolean).map(sampleFile);
      values[r.name] = r.type === 'File' ? files[0] : files;
    } else if (r.type.endsWith('[]')) {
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
  if (s.enabledBy) values[s.enabledBy] = s.enabledByType === 'boolean' ? t[s.enabledBy] === 'true' : (t[s.enabledBy] ?? '');
  if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole') {
    try {
      values.body = JSON.parse(t.__body || 'null');
    } catch (e) {
      errors.push(`요청 본문 JSON 오류: ${(e as Error).message}`);
    }
  }
  return { values, errors };
}
