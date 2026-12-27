import { isFileType } from '../lib/params';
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
  { value: 'File', label: 'File (파일)' },
  { value: 'File[]', label: 'File[] (여러 개)' },
];

/** 그 위치에 쓸 수 있는 값 타입 — 파일은 본문에만 */
export const paramTypeOptions = (where: ParamIn) => (where === 'body' ? PARAM_TYPE_OPTIONS : PARAM_TYPE_OPTIONS.filter((o) => !isFileType(o.value)));

/** 값 위치 선택지 (path · query · body) — GET 이면 body 를 뺀다 (본문 없음) */
export const paramInOptions = (method?: HttpMethod): { value: ParamIn; label: string }[] => [
  { value: 'path', label: 'path' },
  { value: 'query', label: 'query' },
  ...(method === 'GET' ? [] : [{ value: 'body' as const, label: 'body' }]),
];
