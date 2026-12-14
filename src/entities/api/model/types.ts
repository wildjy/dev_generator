import type { Shape } from '../lib/inferType';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

/** query = 조회용(useQuery), mutation = 변경용(useMutation) */
export type Purpose = 'query' | 'mutation';
export type ParamType = 'string' | 'number' | 'boolean' | 'string[]' | 'number[]';

/** 배열 타입인지 (같은 쿼리 키를 여러 번 보내는 파라미터) */
export const isArrayType = (t: string) => t.endsWith('[]');
export type ParamIn = 'path' | 'query' | 'body';

export interface ParamRow {
  id: string;
  name: string;
  type: ParamType;
  in: ParamIn;
  required: boolean;
  desc: string;
}

/**
 * queryKey 구성 방식
 * - fnName       : ['getProducts', categoryId]              (기본)
 * - domainPrefix : ['product', 'getProducts', categoryId]   (도메인 단위 일괄 무효화 가능)
 * - paramsObject : ['getProducts', { categoryId }]          (파라미터 순서 무관)
 * - static       : ['getProducts']                          (파라미터 없는 API 전용)
 */
export type KeyStyle = 'fnName' | 'domainPrefix' | 'paramsObject' | 'static';

export type ResponseKind = 'auto' | 'json' | 'text' | 'void';

export interface ApiInput {
  url: string;
  method: HttpMethod;
  purpose: Purpose;
  domain: string;
  fnName: string;
  hookName: string;
  description: string;
  params: ParamRow[];
  keyStyle: KeyStyle;
  /** '' = 기본값 사용, 그 외 ms 식 (예: 1000 * 60 * 10) */
  staleTime: string;
  refetchOnWindowFocus: 'default' | 'true' | 'false';
  /** 추가 enabled 조건 인자 (예: userId) */
  enabledBy: string;
  /** mutation 성공 시 무효화할 query 함수명들 (쉼표 구분) */
  invalidateKeys: string;
  typeName: string;
  responseKind: ResponseKind;
  responseExample: string;
  /** 공통 응답 래퍼에서 꺼낼 키 (예: data). 빈 값이면 래퍼 없음 */
  unwrapKey: string;
  bodyExample: string;
  /**
   * Swagger 에서 가져온 구조 (nullable · optional · enum · 설명 포함).
   * 예시 텍스트가 가져온 그대로일 때만 타입 생성에 쓰고, 예시를 고치면 예시로 추론한다.
   */
  schema?: { response?: SchemaSource; body?: SchemaSource; from?: string };
}

export interface SchemaSource {
  /** 스키마로 만든 예시 (이 텍스트와 입력칸이 같을 때만 shape 사용) */
  example: string;
  shape: Shape;
}

/** 입력칸 예시가 Swagger 에서 가져온 그대로면 그 구조를 돌려준다 */
export const schemaShape = (src: SchemaSource | undefined, text: string): Shape | undefined =>
  src && src.example.trim() === text.trim() ? src.shape : undefined;

export interface ApiSettings {
  /** apiClient import 문 */
  apiClientImport: string;
  /** ky 인스턴스를 얻는 식 */
  apiClientCall: string;
  /** 타입 파일 import 경로. {domain} 치환 */
  typesImportPath: string;
  /** api 파일 import 경로 (queries 파일 기준) */
  apiImportPath: string;
  /** URL 에서 제거할 prefix (apiClient prefixUrl 에 포함된 부분) */
  stripPrefix: string;
}

let seq = 0;
export const newParamId = () => `p${Date.now().toString(36)}${(seq++).toString(36)}`;

export const emptyParam = (partial: Partial<ParamRow> = {}): ParamRow => ({
  id: newParamId(),
  name: '',
  type: 'string',
  in: 'query',
  required: true,
  desc: '',
  ...partial,
});

export const defaultApiInput = (): ApiInput => ({
  url: '',
  method: 'GET',
  purpose: 'query',
  domain: 'common',
  fnName: '',
  hookName: '',
  description: '',
  params: [],
  keyStyle: 'fnName',
  staleTime: '',
  refetchOnWindowFocus: 'default',
  enabledBy: '',
  invalidateKeys: '',
  typeName: '',
  responseKind: 'auto',
  responseExample: '',
  unwrapKey: '',
  bodyExample: '',
});

export const defaultApiSettings = (): ApiSettings => ({
  apiClientImport: "import apiClient from '@/shared/api';",
  apiClientCall: 'apiClient()',
  typesImportPath: '../model/{domain}.types',
  apiImportPath: '../api',
  stripPrefix: '',
});
