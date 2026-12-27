/**
 * API 테스트에서 "저장" 한 요청 값으로 입력칸 기본값 채우기 (공통 — 상태 · 폼 미리 보기 · "기본값으로 넣기" 버튼).
 * 입력칸 이름(요청 키) = API 테스트 입력칸 이름이라 이름으로 맞춘다 (경로 · 쿼리).
 * 본문은 API 테스트가 JSON 통째(__body)로 저장하므로, 그 안의 같은 이름 필드(점 경로 a.b 도)를 꺼내 쓴다 — 값 배열은 쉼표로, 객체는 쓰지 않는다.
 */
import { isFileType } from '@/entities/api';
import type { FormInput } from './form';

export interface AppliedValue {
  name: string;
  value: string;
}

/** saved(입력칸 이름 → 글자)에서 이름이 같은 입력칸의 기본값을 바꾼 입력과, 바꾼 값 목록 */
export function withTestValues(input: FormInput, saved: Record<string, string>): { input: FormInput; applied: AppliedValue[] } {
  const applied: AppliedValue[] = [];
  const body = parseBody(saved.__body);
  const fields = input.fields.map((f) => {
    const name = f.name.trim();
    if (isFileType(f.type)) return f; // 파일은 기본값으로 넣을 수 없다
    const value = name && name !== '__body' ? saved[name]?.trim() || (f.in === 'body' ? bodyText(body, name) : undefined) : undefined;
    if (!value || value === f.defaultValue) return f;
    applied.push({ name, value });
    return { ...f, defaultValue: value };
  });
  return { input: applied.length ? { ...input, fields } : input, applied };
}

function parseBody(text: string | undefined): unknown {
  try {
    return text?.trim() ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}

/** 본문 JSON 에서 이름(점 경로)의 값 → 입력칸 글자. 원시 값 · 원시 값 배열만 */
function bodyText(body: unknown, name: string): string | undefined {
  let v: unknown = body;
  for (const k of name.split('.')) v = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>)[k] : undefined;
  const prim = (x: unknown) => typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean';
  if (prim(v)) return String(v).trim() || undefined;
  if (Array.isArray(v) && v.length && v.every(prim)) return v.map(String).join(', ');
  return undefined;
}
