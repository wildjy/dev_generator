import type { Control, FlavorKind, FormField, FormInput, FormSettings, StoreKind } from './form.types';
import type { UsageFlavor } from '../lib/viewKit';

let seq = 0;
export const newFieldId = () => `f${Date.now().toString(36)}${(seq++).toString(36)}`;

export const emptyField = (partial: Partial<FormField> = {}): FormField => ({
  id: newFieldId(),
  name: '',
  label: '',
  type: 'string',
  control: 'text',
  in: 'body',
  required: false,
  nullable: false,
  defaultValue: '',
  options: '',
  rules: {},
  message: '',
  ...partial,
});

export const defaultFormInput = (): FormInput => ({
  api: null,
  kind: 'form',
  name: '',
  description: '',
  fields: [],
  fixed: [],
  resetAfterSubmit: true,
});

export const defaultFormSettings = (): FormSettings => ({
  apiImportPath: '../api',
  queriesImportPath: '../queries/{domain}.queries',
  mutationsImportPath: '../queries/{domain}.mutations',
  serverErrorsKey: 'errors',
  serverFieldKey: 'field',
  serverMessageKey: 'message',
  sharedUiPath: '@/shared/ui/sharedUI',
});

/** 화면 부품(UI 키트) 선택지 — 2단계 화면 예시 · 3단계 화면이 같이 쓴다 (같은 키트면 같은 부품 · 같은 모양) */
export const UI_KITS: { value: UsageFlavor; label: string }[] = [
  { value: 'sharedui', label: 'sharedUI' },
  { value: 'tailwind', label: 'Tailwind' },
];

export const FLAVORS: { value: FlavorKind; label: string }[] = [
  { value: 'state', label: '직접 useState' },
  { value: 'rhf', label: 'react-hook-form + zod' },
];

export const STORES: { value: StoreKind; label: string }[] = [
  { value: 'slice', label: 'createSlice' },
  { value: 'zustand', label: 'create (zustand)' },
  { value: 'context', label: 'createContext + useContext' },
  { value: 'rtkQuery', label: 'Redux Toolkit + React Query' },
  { value: 'query', label: 'useQuery (React Query 만)' },
];

/** 입력칸 종류 이름 */
/** 조회 조건의 날짜 칸이 보내는 값 */
export const SEND_AS_OPTIONS: { value: 'date' | NonNullable<FormField['sendAs']>; label: string }[] = [
  { value: 'date', label: '날짜 그대로 (2026-12-01)' },
  { value: 'start', label: '그날 시작 · 세계 표준시 (…Z)' },
  { value: 'end', label: '그날 끝 · 세계 표준시 (…Z)' },
  { value: 'startLocal', label: '그날 시작 · 시간대 없음 (T00:00:00)' },
  { value: 'endLocal', label: '그날 끝 · 시간대 없음 (T23:59:59)' },
];
export const CONTROL_OPTIONS: { value: Control; label: string }[] = [
  { value: 'text', label: '글자' },
  { value: 'password', label: '비밀번호' },
  { value: 'number', label: '숫자' },
  { value: 'textarea', label: '여러 줄' },
  { value: 'date', label: '날짜' },
  { value: 'select', label: '선택 상자' },
  { value: 'radio', label: '라디오' },
  { value: 'checkbox', label: '체크박스' },
  { value: 'checks', label: '여러 개 체크' },
  { value: 'list', label: '쉼표 목록' },
  { value: 'file', label: '파일' },
];
