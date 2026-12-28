import { type ApiInput, apiItemKey, camelCase, parseExample, schemaShape } from '@/entities/api';
import type { MockInput } from '../model/types';

const jsonLike = (a: ApiInput) => a.responseKind === 'json' || a.responseKind === 'auto';

/** 입력 검증 — 비면 통과 */
export function validateMock(v: MockInput): string[] {
  if (!v.apis.length) return ['① 에서 시험할 API 를 하나 이상 고르세요.'];
  const errs: string[] = [];
  const keys = v.apis.map(apiItemKey);
  const dup = keys.find((k, i) => keys.indexOf(k) !== i);
  if (dup) errs.push(`① ${dup} 가 두 번 들어 있습니다.`);
  for (const a of v.apis) {
    const name = camelCase(a.fnName) || 'callApi';
    if (!a.url.trim()) errs.push(`① ${name}: 1단계에서 API 주소를 적어 주세요.`);
    if (jsonLike(a) && a.responseExample.trim() && !schemaShape(a.schema?.response, a.responseExample) && a.responseKind === 'json' && !parseExample(a.responseExample).ok) errs.push(`① ${name}: 1단계 응답 예시가 올바른 JSON 이 아닙니다.`);
  }
  return errs;
}
