/**
 * API 테스트에서 "저장" 한 요청 값으로 입력칸 기본값 채우기 (공통 — 상태 · 폼 미리 보기 · "기본값으로 넣기" 버튼).
 * 입력칸 이름(요청 키) = API 테스트 입력칸 이름이라 이름으로 맞춘다. 빈 값 · 본문 JSON 통째(__body)는 쓰지 않는다.
 */
import type { FormInput } from './types';

export interface AppliedValue {
  name: string;
  value: string;
}

/** saved(입력칸 이름 → 글자)에서 이름이 같은 입력칸의 기본값을 바꾼 입력과, 바꾼 값 목록 */
export function withTestValues(input: FormInput, saved: Record<string, string>): { input: FormInput; applied: AppliedValue[] } {
  const applied: AppliedValue[] = [];
  const fields = input.fields.map((f) => {
    const name = f.name.trim();
    const value = name && name !== '__body' ? saved[name]?.trim() : undefined;
    if (!value || value === f.defaultValue) return f;
    applied.push({ name, value });
    return { ...f, defaultValue: value };
  });
  return { input: applied.length ? { ...input, fields } : input, applied };
}
