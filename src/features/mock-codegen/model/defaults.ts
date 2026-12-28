import { type ApiInput, apiItemKey, camelCase } from '@/entities/api';
import type { MockInput, MockSettings } from './types';

export const defaultMockInput = (): MockInput => ({ apis: [] });
export const defaultMockSettings = (): MockSettings => ({ withConfig: true });

export const domainOf = (a: ApiInput) => camelCase(a.domain) || 'common';

/** 1단계에서 고친 API 를 따라간다 — 예시처럼 쌓이지 않은 API 는 그대로 */
export function freshenApis(v: MockInput, stack: ApiInput[]): MockInput {
  const apis = v.apis.map((a) => stack.find((s) => apiItemKey(s) === apiItemKey(a)) ?? a);
  return JSON.stringify(apis) === JSON.stringify(v.apis) ? v : { apis };
}

/** 다른 단계에서 들고 온 API — 그 도메인의 쌓인 API 를 함께 고른다 (이미 고른 것은 그대로) */
export function addDomainOf(v: MockInput, key: string, stack: ApiInput[]): MockInput {
  const api = stack.find((a) => apiItemKey(a) === key);
  if (!api || v.apis.some((a) => apiItemKey(a) === key)) return v;
  const more = stack.filter((a) => domainOf(a) === domainOf(api) && !v.apis.some((x) => apiItemKey(x) === apiItemKey(a)));
  return { apis: [...v.apis, ...more] };
}
