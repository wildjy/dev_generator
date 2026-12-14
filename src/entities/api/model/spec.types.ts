import type { Level } from '@/shared/lib/generator';
import type { TypeModel } from '../lib/printType';
import type { Shape } from './shape';
import type { ApiInput, ApiSettings, ParamRow } from './types';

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
  bodyMode: BodyMode;
  bodyTypeName: string;
  bodyModel?: TypeModel;
  paramsTypeName: string;
  /** L4+ 단일 인자 타입 (없으면 '') */
  paramsArgType: string;
  respKind: 'json' | 'text' | 'void';
  /** 응답(래퍼 해제 후) 타입식 */
  respExpr: string;
  respModel?: TypeModel;
  /** 래퍼 정보 */
  wrapper?: { key: string; fields: { key: string; shape: Shape }[]; concreteName: string };
  typesImport: string;
  enabledBy: string;
  invalidate: string[];
  keyStyle: ApiInput['keyStyle'];
  staleTime: string;
  refetchOnWindowFocus: ApiInput['refetchOnWindowFocus'];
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
