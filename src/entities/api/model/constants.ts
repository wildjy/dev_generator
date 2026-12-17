import type { HttpMethod, ParamIn, ParamType } from './types';

/** 화면 · 주소 해석이 쓰는 메서드 순서 */
export const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

/** 메서드 하나에 맞는 정규식 원본 — "GET|POST|PUT|PATCH|DELETE" (앞뒤 조건은 쓰는 곳에서 붙인다: new RegExp(`^(${METHOD_PATTERN})\\s+`, 'i')) */
export const METHOD_PATTERN = METHODS.join('|');

/** 값 타입 선택지 — API 파라미터 · 상태 · 폼 입력칸이 같이 쓴다 */
export const PARAM_TYPE_OPTIONS: { value: ParamType; label: string }[] = [
  { value: 'string', label: 'string' },
  { value: 'number', label: 'number' },
  { value: 'boolean', label: 'boolean' },
  { value: 'string[]', label: 'string[]' },
  { value: 'number[]', label: 'number[]' },
];

/** 값 위치 선택지 (path · query · body) — GET 이면 body 를 뺀다 (본문 없음) */
export const paramInOptions = (method?: HttpMethod): { value: ParamIn; label: string }[] => [
  { value: 'path', label: 'path' },
  { value: 'query', label: 'query' },
  ...(method === 'GET' ? [] : [{ value: 'body' as const, label: 'body' }]),
];
