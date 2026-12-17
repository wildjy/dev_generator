/**
 * features/form-codegen — 상태 · 폼(2단계) 생성: 1단계 API → 입력 폼 / 검색 조건 폼 (L1~L5)
 * 폼 방식 2가지(직접 useState · react-hook-form + zod) × 화면 상태 5가지(createSlice · zustand · createContext · Redux Toolkit + React Query · React Query 만)
 */
export { stateFormGenerator, STATE_FORM_ID } from './model/generator';
export { generateForm } from './lib/generate';
export { validateForm } from './lib/validate';
export { withTestValues, type AppliedValue } from './model/testValues';
export { FORM_SAMPLES } from './model/samples';
export type { FormInput, FormSettings, FormKind } from './model/types';
