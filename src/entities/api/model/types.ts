/** API 한 개의 입력 모델 — 타입 선언만 둔다 (기본값은 defaults.ts, 상수는 constants.ts) */
import type { StructureId } from '@/shared/config/structure';
import type { Shape, ValueRules } from './shape';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
/** query = 조회용(useQuery), mutation = 변경용(useMutation) */
export type Purpose = 'query' | 'mutation';
/** File · File[] = 파일 업로드 — body 위치에만 쓰고, 하나라도 있으면 본문을 FormData(multipart/form-data)로 보낸다 */
export type ParamType = 'string' | 'number' | 'boolean' | 'string[]' | 'number[]' | 'File' | 'File[]';

export type ParamIn = 'path' | 'query' | 'body';

export interface ParamRow {
  id: string;
  name: string;
  type: ParamType;
  in: ParamIn;
  required: boolean;
  desc: string;
  /** 값 제약 (Swagger 에서 가져온 경우) — 상태 · 폼 단계의 검증 규칙 */
  rules?: ValueRules;
  /** 선택지 (Swagger enum) — 상태 · 폼 단계의 선택 상자. API 함수 타입에는 아직 쓰지 않는다 */
  enum?: (string | number)[];
  /** 문서의 예시 값 (Swagger example · examples · x-example · 스키마 example · default — 배열은 쉼표로). 사용 가이드 · API 테스트 처음 값에 쓴다 */
  example?: string;
}

/**
 * queryKey 구성 방식
 * - factory      : createQueryKeys('product', { products: … }) → ['product', 'products', categoryId]   (기본)
 * - fnName       : ['fetchProducts', categoryId]
 * - domainPrefix : ['product', 'fetchProducts', categoryId]   (도메인 단위 일괄 무효화 가능)
 * - paramsObject : ['fetchProducts', { categoryId }]          (파라미터 순서 무관)
 * - static       : ['fetchProducts']                          (파라미터 없는 API 전용)
 * - hierarchical : ['product', 'list', 'fetchProducts', params] (도메인 › 목록/상세 › 함수 — 범위별 무효화)
 */
export type KeyStyle = 'factory' | 'fnName' | 'domainPrefix' | 'paramsObject' | 'static' | 'hierarchical';

/** 무한 스크롤 방식 — page: 페이지 번호, cursor: 다음 커서 값. '' = 만들지 않음 */
export type InfiniteMode = '' | 'page' | 'cursor';

/** 변경 후 캐시 직접 갱신 — setData: 응답으로 대상 캐시 덮어쓰기, optimistic: 요청 전에 화면부터 바꾸고 실패하면 되돌리기 */
export type CacheMode = '' | 'setData' | 'optimistic';

/** blob = 파일 · 이미지 (image/* · application/pdf · octet-stream …) — response.blob() */
export type ResponseKind = 'auto' | 'json' | 'text' | 'void' | 'blob';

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
  /** 추가 enabled 조건의 타입 — string(값이 있을 때) · boolean(참일 때, 예: 팝업이 열렸을 때 isOpen). 없으면 string */
  enabledByType?: 'string' | 'boolean';
  /** 화면을 떠난 뒤 캐시를 지우기까지의 ms 식. '' = 기본값(5분) */
  gcTime?: string;
  /** 주기적 재조회 ms 식. '' = 안 함 */
  refetchInterval?: string;
  /** 실패했을 때 재시도 — 'false' · 횟수. '' = 기본값(3번) */
  retry?: string;
  /** 파라미터가 바뀌는 동안 이전 데이터 유지 (keepPreviousData, L2+). '' = 자동(L5 만) */
  keepPrevious?: '' | 'on' | 'off';
  /** 옵션을 그렇게 정한 이유 — 생성 코드의 옵션 위 주석 */
  queryNote?: string;
  /** mutation 성공 시 무효화할 query 함수명들 (쉼표 구분) */
  invalidateKeys: string;
  /** 무한 스크롤 훅(useInfiniteQuery)도 만든다 — 조회 · GET 만 (L2+) */
  infinite?: InfiniteMode;
  /** 페이지 번호 · 커서를 보내는 쿼리 파라미터 이름 (비우면 page / cursor) */
  infiniteParam?: string;
  /** 첫 페이지 번호 (page 방식, 비우면 1) */
  infiniteStart?: string;
  /** 다음 페이지 판단식 (lastPage · allPages · lastPageParam 사용). 비우면 응답 구조로 자동 */
  infiniteNext?: string;
  /** 변경 후 캐시 직접 갱신 방식 (L4+) */
  cacheMode?: CacheMode;
  /** 직접 갱신할 조회 함수명 (예: fetchProduct) — 함께 쌓여 있어야 키 · 타입을 맞출 수 있다 */
  cacheTarget?: string;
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
  /** 폴더 구조 (shared/config/structure) — 생성 파일 경로 · import 를 정한다. 없으면 FSD.
   *  화면에서는 프레임 공통 값(shared/lib/project)을 넣어 넘긴다 (loadApiSettings · 작업 화면) — 여기 저장된 값은 예전 버전 것 */
  structure?: StructureId;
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
  /** 훅의 오류 타입 (L3+). Error · DefaultError(Register 를 따름) · 직접 만든 타입(예: ApiError). 비우면 Error */
  errorType?: string;
  /** 오류 타입 import 문 (예: import type { ApiError } from '@/shared/api';) */
  errorImport?: string;
  /** 실사용 화면 코드(sharedUI 버전)가 가져올 sharedUI 폴더 경로 (예: @/shared/ui/sharedUI → @/shared/ui/sharedUI/Button) */
  sharedUiPath?: string;
}
