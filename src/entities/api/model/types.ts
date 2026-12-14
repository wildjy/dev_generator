/** API 한 개의 입력 모델 — 타입 선언만 둔다 (기본값은 defaults.ts, 상수는 constants.ts) */
import type { Shape } from './shape';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
/** query = 조회용(useQuery), mutation = 변경용(useMutation) */
export type Purpose = 'query' | 'mutation';
export type ParamType = 'string' | 'number' | 'boolean' | 'string[]' | 'number[]';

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
