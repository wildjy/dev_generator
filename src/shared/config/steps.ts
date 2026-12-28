import { API_QUERY_ID, COMPONENT_ID, MOCK_TEST_ID, PAGE_ID, STATE_FORM_MENU_ID, STORAGE_KEY } from './storage';

/** 작업 순서 한 칸 — id 는 메뉴 id (menuHref) */
export interface WorkStep {
  id: string;
  /** 페이지 생성 단계 번호 (API 테스트는 번호 없음 — 1단계 코드 확인) */
  no?: number;
  label: string;
  /** 모바일 단계 줄의 짧은 이름 */
  short: string;
  /** 이 화면이 열릴 때 읽는 API 키(apiItemKey) 저장 자리 */
  pickKey: string;
}

/** 작업 순서 — 단계 줄(StepNav) · 이전 · 다음 단계 버튼(PrevStepLink · NextStepLink)이 같이 쓴다. 단계를 더하면 여기에 */
export const WORK_STEPS: WorkStep[] = [
  { id: API_QUERY_ID, no: 1, label: 'API 연동', short: 'API', pickKey: STORAGE_KEY.apiQuery.pick },
  { id: 'api-test', label: 'API 테스트', short: '테스트', pickKey: STORAGE_KEY.tester.selected },
  { id: STATE_FORM_MENU_ID, no: 2, label: '상태 · 폼', short: '폼', pickKey: STORAGE_KEY.form.pick },
  { id: COMPONENT_ID, no: 3, label: 'UI 컴포넌트', short: 'UI', pickKey: STORAGE_KEY.component.pick },
  { id: PAGE_ID, no: 4, label: '페이지 조립', short: '페이지', pickKey: STORAGE_KEY.page.pick },
  { id: MOCK_TEST_ID, no: 5, label: '목 · 테스트', short: '목', pickKey: STORAGE_KEY.mockTest.pick },
];
