/** Swagger 가져오기 타입 — 해석한 문서 · API(Operation) · 변환 결과 */
import type { ApiInput, HttpMethod } from '@/entities/api';

/** OpenAPI 원문 JSON (스키마가 자유로워 any 로 다룬다) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Json = any;

export interface OpenApiDoc {
  raw: Json;
  version: string;
  title: string;
  /** servers[0].url (3.x) 또는 host + basePath (2.0) */
  serverUrl: string;
  ops: Operation[];
  /** 모든 경로의 공통 앞부분 (예: /shop/api) */
  commonPrefix: string;
}

export interface Operation {
  /** 목록 안의 고유 키 (METHOD path) */
  key: string;
  method: HttpMethod;
  path: string;
  tag: string;
  summary: string;
  description: string;
  operationId: string;
  deprecated: boolean;
  /** 인증이 필요한 API 인지 (security 지정) */
  secured: boolean;
  node: Json;
  /** path 레벨 공통 파라미터 */
  pathLevelParams: Json[];
}

export interface ConvertResult {
  input: ApiInput;
  /** 변환하며 알게 된 주의점 */
  notes: string[];
}

/** toApiInput 옵션 */
export interface ConvertOptions {
  /** 공통 응답 래퍼 키 (예: data). 응답 스키마 최상위에 이 키가 있을 때만 적용 */
  unwrapKey?: string;
}
