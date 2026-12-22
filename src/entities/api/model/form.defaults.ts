import type { Control, FlavorKind, FormField, FormInput, FormSettings, StoreKind } from './form.types';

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
});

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
export const CONTROL_OPTIONS: { value: Control; label: string }[] = [
  { value: 'text', label: '글자' },
  { value: 'number', label: '숫자' },
  { value: 'textarea', label: '여러 줄' },
  { value: 'date', label: '날짜' },
  { value: 'select', label: '선택 상자' },
  { value: 'radio', label: '라디오' },
  { value: 'checkbox', label: '체크박스' },
  { value: 'checks', label: '여러 개 체크' },
  { value: 'list', label: '쉼표 목록' },
];
