/** UI 컴포넌트(3단계) 입력 모델 — 타입 선언만 둔다 (기본값은 lib/screen/fromApi). 4단계 페이지 조립도 같은 모델을 읽는다 */
import type { ColumnPlan, ControlOption, ScreenAnalysis } from '../lib/uiPlan';
import type { FlavorKind, FormInput, StoreKind } from './form.types';
import type { ApiInput } from './types';

/** 목록 위에서 고르는 요청 값 하나 (탭 · 정렬) */
export interface ControlPlan {
  /** 요청 파라미터 이름 */
  param: string;
  options: ControlOption[];
}

/** 조건 하나 — 응답의 필드 하나가 이 값들 중 하나일 때 (값은 쉼표로) */
export interface FieldMatch {
  field: string;
  values: string;
}
/** 막을 수 있는 버튼 — 상세의 수정 · 삭제, 목록의 체크박스(일괄 처리) */
export type ButtonKey = 'edit' | 'remove' | 'bulk';
export interface ButtonRule extends FieldMatch {
  /** 끄고 이유를 보이는 대신 아예 숨긴다 */
  hide?: boolean;
  /** 버튼 옆에 보일 이유 — 비우면 기본 문구 */
  reason: string;
}
/** 상태 값마다 상세 위에 보일 안내 */
export interface StatusNotice {
  field: string;
  items: { value: string; text: string; tone: 'info' | 'warn' | 'error' }[];
}
/** 조회 오류의 HTTP 번호별 안내 */
export interface ErrorPlan {
  status: number;
  text: string;
  /** 서버 메시지(error.message)를 보인다 — 비어 있으면 text */
  server: boolean;
  /** 함께 보일 버튼 — back: 목록으로 (onBack), retry: 다시 시도 */
  act: 'back' | 'retry' | 'none';
}

/** 폼을 보내기 전에 끝내야 하는 확인 — 끝나야 보내기가 켜진다 */
export interface FormChecks {
  /** 보내기 버튼 글자 — 비면 API 를 보고 정한다 */
  submit?: string;
  /** 중복 확인을 하는 입력칸 — 확인 버튼은 화면이 renderCheck 로 받는다 */
  unique?: string;
  /** 휴대폰 인증이 채우는 입력칸 (번호 · 확인 결과). 이 칸들은 그리지 않고 renderVerify 를 대신 놓는다 */
  verify?: { phone?: string; token?: string };
  /** 한 번 더 적어 비교하는 입력칸. into = 요청에 확인칸이 따로 있으면 그 칸 */
  again?: { key: string; into?: string };
  /** 약관 — key 를 적으면 요청의 그 값(예 · 아니오)도 함께 바뀐다 */
  terms?: { label: string; required: boolean; key?: string }[];
}

export interface ComponentInput {
  /** 가져온 API (1단계 쌓인 목록의 값을 복사 — 레벨별 훅 이름 · 인자 모양 · 응답 구조를 여기서 계산) */
  api: ApiInput | null;
  /** 컴포넌트 이름 (PascalCase) — 예: ProductList · ProductDetail */
  name: string;
  description: string;
  /** 화면 설계표 — 분석 결과에서 시작해 사용자가 고친 열 (보임 · 라벨 · 역할 · 순서 · 선택지 라벨 / 색) */
  columns: ColumnPlan[];
  /** 목록에 행의 값을 빠짐없이 — 2단계 결과 화면과 같은 모양. 객체 · 하위 목록이 켜져 있으면 카드로 그린다 (예전 저장값은 비어 있음 = 고른 열만) */
  fullRows?: boolean;
  /** 가져올 때 함께 쌓여 있던 상세 API — 목록 행을 누르면 그 값을 넘긴다 (onSelect) */
  detail: ScreenAnalysis['detail'] | null;
  /** 행을 누르면 상세로 (detail 이 있을 때만) */
  linkDetail: boolean;
  /** 크기 파라미터(size)로 페이지 수를 셀 때 한 페이지 개수 */
  pageSize: number;
  /**
   * 입력 · 검색 화면의 입력칸 — 2단계 상태 · 폼 입력. 같은 API 를 2단계에서 다듬었으면 그 값, 아니면 API 에서 새로 만든다.
   * 변경 API = 입력 화면, 조회 API = 목록 위 검색 조건. 쓰지 않으면 null
   */
  form: FormInput | null;
  /** 수정 화면 — 지금 값을 채울 상세 조회 API (함께 쌓인 것 중에서). 없으면 빈 입력으로 시작 */
  source?: ApiInput | null;
  /** 입력 화면을 처음부터 연다 — 열기 버튼 · 저장 횟수 없이 바로 폼, 저장한 뒤 할 일은 onSuccess props (등록 페이지에 놓을 때). 예전 저장값은 비어 있음 */
  openForm?: boolean;
  /** 입력 화면을 단계로 나눈다 — 단계마다 제목과 입력칸 이름. 비면 한 번에. 어느 단계에도 없는 칸은 마지막 단계에 (openForm 과 함께) */
  formSteps?: { title: string; keys: string[] }[];
  /** 보내기 전에 끝내야 하는 확인 — 중복 확인 · 휴대폰 인증 · 비밀번호 확인 · 약관 (회원가입 · 비밀번호 바꾸기. openForm 과 함께) */
  formChecks?: FormChecks;
  /** 목록 위에 검색 조건 (조회 API 이고 2단계 검색 조건에 입력칸이 있을 때) */
  withSearch: boolean;
  /** 목록 위 탭 — 고른 값을 이 파라미터로 보낸다 (선택 파라미터면 맨 앞에 "전체"). 없으면 null (예전 저장값은 비어 있음) */
  tabs?: ControlPlan | null;
  /** 정렬 선택 상자 — 서버에 정렬 값을 보낸다 */
  sort?: ControlPlan | null;
  /** 행을 체크해 한꺼번에 처리할 변경 API (함께 쌓인 것 중에서). 없으면 체크박스 없음 */
  bulk?: ApiInput | null;
  /** 페이지 번호 대신 "더 보기" (1단계 무한 스크롤 훅, L2+) */
  more?: boolean;
  /** 더 보기 — 목록 끝이 화면에 들어오면 스스로 다음을 부른다 (버튼은 그대로 둔다) */
  autoMore?: boolean;
  /** 페이지 번호를 두지 않는다 — 첫 페이지만 보인다 (전체 페이지 수를 아는 목록에서만 뜻이 있다) */
  noPages?: boolean;
  /** 페이지를 나눠 주지 않는 API — 받은 목록을 화면에서 pageSize 개씩 나눠 페이지 번호를 둔다 (예전 저장값은 비어 있음 = 전부 보임) */
  clientPages?: boolean;
  /** 전부 돌려주는 API — 받은 목록 안에서 찾는다: 검색어(글자 열) + 상태 선택 상자 (예전 저장값은 비어 있음 = 없음) */
  clientSearch?: boolean;
  /** 상세 화면의 숫자 항목(금액 · 숫자)을 요약 카드로 — 나머지 항목은 아래에 표 · 카드 그대로 */
  summary?: boolean;
  /** 상태 값에 따른 버튼 막기 (예전 저장값은 비어 있음 = 막지 않음) */
  rules?: Partial<Record<ButtonKey, ButtonRule>>;
  /** 상세 — 상태 값마다 안내 문구 */
  notice?: StatusNotice;
  /** 조회 오류의 번호별 안내 — 비면 모든 오류가 "다시 시도" */
  errors?: ErrorPlan[];
  /** 2단계 출력 방식 — 같은 값으로 만든 2단계 폼 훅 · 화면 상태 훅을 가져온다 */
  flavor: FlavorKind;
  store: StoreKind;
}

export interface ComponentSettings {
  /** L1 API 함수 import 경로 (평면 구조 — 화면 파일 기준) */
  apiImportPath: string;
  /** 조회 훅 import 경로 (평면 구조). {domain} 치환 */
  queriesImportPath: string;
  /** sharedUI 폴더 경로 (예: @/shared/ui/sharedUI → @/shared/ui/sharedUI/Button) */
  sharedUiPath: string;
}
