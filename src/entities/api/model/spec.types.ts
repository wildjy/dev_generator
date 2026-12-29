import type { Level } from '@/shared/lib/generator';
import type { TypeModel } from '../lib/printType';
import type { Shape } from './shape';
import type { ApiInput, ApiSettings, CacheMode, InfiniteMode, ParamRow } from './types';

export type BodyMode = 'none' | 'rows' | 'exampleFields' | 'exampleWhole';

/** 입력값 → 코드 생성에 필요한 정규화된 명세 */
export interface Spec {
  level: Level;
  settings: ApiSettings;
  method: ApiInput['method'];
  isMutation: boolean;
  domain: string;
  apiObj: string;
  keysObj: string;
  queriesObj: string;
  fnName: string;
  hookName: string;
  desc: string;
  /** 원본 경로 (예: /api/v1/products/{productId}/reviews) */
  rawPath: string;
  /** origin 포함 원본 경로 (L1 fetch 용) */
  fullPath: string;
  /** ky 상대 경로 (예: products/{productId}/reviews) */
  relPath: string;
  pathParams: ParamRow[];
  queryParams: ParamRow[];
  bodyRows: ParamRow[];
  /** 위치 인자 순서 (path+query, 필수 먼저) */
  posArgs: ParamRow[];
  /**
   * exampleWhole = 본문을 body 키로 따로 넘김 — 본문이 배열일 때, 또는 본문 객체 필드가 쿼리 파라미터와 이름이 겹칠 때.
   * 겹친 경우 bodyClash 에 그 이름들 (L4 · L5 처럼 한 객체로 펼치면 같은 키가 둘이 되어 본문 값이 빠지므로. 쿼리 이름은 서버로 가는 키라 바꿀 수 없다)
   */
  bodyMode: BodyMode;
  /** 본문 예시(JSON 객체)의 필드 — exampleFields 일 때. 화면이 정하는 값(페이지 · 정렬)을 본문 안에서 찾는다. 객체 · 객체 배열은 type 이 없다 */
  bodyFields?: { name: string; row?: ParamRow }[];
  /** 파일(File) 이 있어 본문을 FormData(multipart/form-data)로 보낸다 — bodyMode 는 rows */
  multipart: boolean;
  bodyClash?: string[];
  /**
   * 본문 필드와 이름이 같아 바꾼 경로 파라미터 (원래 이름 → 바꾼 이름, 예: categoryCode → currentCategoryCode).
   * pathParams · rawPath · relPath 는 이미 바꾼 이름. 경로 이름은 서버로 가지 않아 요청은 같다
   */
  pathRenamed?: Record<string, string>;
  bodyTypeName: string;
  bodyModel?: TypeModel;
  paramsTypeName: string;
  /** L4+ 단일 인자 타입 (없으면 '') */
  paramsArgType: string;
  /** blob = 파일 · 이미지 응답 (Blob) */
  respKind: 'json' | 'text' | 'void' | 'blob';
  /** 응답(래퍼 해제 후) 타입식 */
  respExpr: string;
  respModel?: TypeModel;
  /** 래퍼 정보 — concreteName: L1 ~ L3 의 API 별 타입, sharedName: L4+ 의 공통 래퍼 타입 (래퍼 키마다 하나) */
  wrapper?: { key: string; fields: { key: string; shape: Shape }[]; concreteName: string; sharedName: string };
  typesImport: string;
  enabledBy: string;
  enabledByType: 'string' | 'boolean';
  invalidate: string[];
  keyStyle: ApiInput['keyStyle'];
  /** createQueryKeys 의 항목 이름 — 겹치면 쌓을 때 바뀐다 (settleKeyNames) */
  keyName: string;
  /** hierarchical 키의 범위 — 경로 파라미터가 있으면 detail(하나), 없으면 list(목록) */
  keyScope: 'list' | 'detail';
  /** 무한 스크롤 훅 (없으면 만들지 않음) */
  infinite?: InfiniteSpec;
  /** 변경 후 캐시 직접 갱신 (L4+) */
  cacheMode: CacheMode;
  cacheTarget: string;
  /** 훅 오류 타입 (L3+) · 그 import 문 */
  errorType: string;
  errorImport: string;
  staleTime: string;
  refetchOnWindowFocus: ApiInput['refetchOnWindowFocus'];
  gcTime: string;
  refetchInterval: string;
  retry: string;
  keepPrevious: '' | 'on' | 'off';
  /** 옵션을 그렇게 정한 이유 (줄마다) */
  queryNote: string[];
  warnings: string[];
}

/** 함수 · 훅 인자 하나 */
export interface Arg {
  name: string;
  type: string;
  optional: boolean;
  desc?: string;
  /** enabled 판단에 쓸 원시 타입 (body 객체는 undefined) */
  prim?: ParamRow['type'];
}

/** 무한 스크롤 명세 (lib/infinite.ts) */
export interface InfiniteSpec {
  mode: Exclude<InfiniteMode, ''>;
  /** 페이지 번호 · 커서를 보내는 쿼리 파라미터 */
  param: ParamRow;
  /** initialPageParam 식 (예: 1, undefined as string | undefined) */
  initial: string;
  /** API 함수에 넘길 식 (보통 pageParam) */
  pageArg: string;
  /** getNextPageParam 본문 식 */
  next: string;
  /** 판단식 설명 (주석용) */
  how: string;
}
