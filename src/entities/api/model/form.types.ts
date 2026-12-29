/** 상태 · 폼(2단계) 입력 모델 — 타입 선언만 둔다 (기본값은 defaults.ts) */
import type { ApiInput, ParamType } from './types';
import type { ValueRules } from './shape';
import type { FieldMatch } from './screen.types';

/** form = 입력 폼(변경 API → useMutation), search = 검색 조건 폼(조회 API → useQuery) */
export type FormKind = 'form' | 'search';

/** 입력칸 종류 */
export type Control = 'text' | 'password' | 'number' | 'textarea' | 'date' | 'select' | 'radio' | 'checkbox' | 'checks' | 'list' | 'file';

/**
 * 값 타입 — 요청 타입의 원시 값 · 원시 값 배열.
 * 폼 안에서는 입력칸 그대로(숫자도 문자열) 들고 있다가, 검증을 통과하면 이 타입으로 바꿔 요청에 넣는다.
 */
export type FieldType = ParamType;

/** 요청에서 이 값이 들어가는 곳 — body 는 본문 필드(이름에 점 하나까지 중첩 가능: address.city) */
export type FieldIn = 'path' | 'query' | 'body';

export interface FormField {
  id: string;
  /** 요청 키 (본문 중첩은 parent.child) */
  name: string;
  label: string;
  type: FieldType;
  control: Control;
  in: FieldIn;
  required: boolean;
  /** 비었을 때 null 로 보낸다 (Swagger nullable) — 아니면 요청에서 뺀다 */
  nullable: boolean;
  /** 기본값 (입력칸 글자 그대로, 체크박스는 'true' / 'false', 배열은 쉼표 구분) */
  defaultValue: string;
  /** 선택지 (쉼표 구분) — select · radio · checks */
  options: string;
  rules: ValueRules;
  /** 오류 문구 (비우면 규칙별 기본 문구) */
  message: string;
  /** 입력 폼의 경로 값(상품 ID 등) — 입력칸 대신 화면이 props 로 받는다. 없으면 입력칸 (전에 저장한 입력) */
  fromProps?: boolean;
  /**
   * 날짜 칸을 시각으로 바꿔 보낸다 (조회 조건의 기간 — 시각까지 받는 API). 없으면 고른 날짜 그대로.
   * start = 그날 0시, end = 그날 23:59:59 (세계 표준시 …Z), Local = 시간대 없이
   */
  sendAs?: 'start' | 'end' | 'startLocal' | 'endLocal';
  /** 입력칸 아래 작은 안내 글 — 무엇을 적는지 · 예시 (비우면 없음) */
  hint?: string;
  /** 다른 칸의 값에 따라 보이기(show) · 꼭 넣게 하기(require). 없으면 늘 보이고 필수는 required 대로 */
  when?: FieldMatch & { act: 'show' | 'require' };
}

/** 입력칸이 없는 본문 값 (객체 배열 · 깊은 중첩) — 예시 값 그대로 요청에 넣는다 */
export interface FixedValue {
  name: string;
  /** JSON 예시 */
  json: string;
}

export interface FormInput {
  /** 가져온 API (1단계 쌓인 목록의 값을 그대로 복사해 둔다 — 레벨별 훅 이름 · 인자 모양을 여기서 계산) */
  api: ApiInput | null;
  kind: FormKind;
  /** 이름 바탕 (PascalCase) — 예: CreateProduct → CreateProductForm · useCreateProductForm */
  name: string;
  description: string;
  fields: FormField[];
  fixed: FixedValue[];
  /** 제출(검색)에 성공하면 입력을 기본값으로 되돌린다 — 입력 폼 */
  resetAfterSubmit: boolean;
  /** 검색 버튼을 누르지 않아도 입력을 멈추면 검색한다 (디바운스) — 검색 조건. 예전 저장값은 비어 있음 = 버튼으로만 */
  autoSearch?: boolean;
}

/** 폼 방식 — 직접 useState / react-hook-form + zod */
export type FlavorKind = 'state' | 'rhf';
/** 화면 상태 방식 */
export type StoreKind = 'slice' | 'zustand' | 'context' | 'rtkQuery' | 'query';

export interface FormSettings {
  /** L1 API 함수 import 경로 (폼 파일 기준) */
  apiImportPath: string;
  /** 조회 훅 import 경로. {domain} 치환 */
  queriesImportPath: string;
  /** 변경 훅 import 경로. {domain} 치환 */
  mutationsImportPath: string;
  /** 서버 검증 오류 응답 — 목록 키 · 필드 키 · 메시지 키 (예: { errors: [{ field, message }] }) */
  serverErrorsKey: string;
  serverFieldKey: string;
  serverMessageKey: string;
  /** UI 키트 sharedUI 일 때 부품을 가져올 경로 */
  sharedUiPath: string;
}
