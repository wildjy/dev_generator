import type { Level, LevelInfo, VariantGroup } from '@/shared/lib/generator';
import type { Control, FieldType, FormKind } from './form';

export type FlavorKind = 'state' | 'rhf';
export type StoreKind = 'slice' | 'zustand' | 'context' | 'rtkQuery' | 'query';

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

export const FORM_VARIANTS: VariantGroup[] = [
  { key: 'flavor', label: '폼 방식', options: FLAVORS },
  { key: 'store', label: '화면 상태', options: STORES, levels: [2, 3, 4, 5], hiddenNote: 'L1 은 한 파일 안의 useState 로 둡니다. L2 부터 화면 상태(검색 조건 · 열림 등)를 고른 방식의 파일로 나눕니다.' },
];

export const FORM_LEVELS: Record<Level, LevelInfo> = {
  1: { title: '기본', summary: '컴포넌트 한 파일 — 입력 값 · 검증 · 1단계 API 함수를 바로 부르는 useMutation / useQuery 까지 안에 둡니다.' },
  2: { title: '분리', summary: '폼 모델(값 · 기본값 · 검증 · 요청 값 변환) · 폼 훅 · 화면 상태 · 화면 예시로 파일을 나누고, 1단계 훅을 부릅니다.' },
  3: { title: '팀 표준', summary: 'JSDoc(필드 설명), 선택지 상수, 값 → 입력칸 변환, 검색 조건을 URL 쿼리와 맞춤(Next.js · React Query 만 방식).' },
  4: { title: '타입 안전', summary: '서버 검증 오류(400)를 필드 오류로, 바뀐 입력 여부(isDirty), 제출 중 · 변경 없음 막기.' },
  5: { title: '고급', summary: '저장 안 하고 나갈 때 경고, 작성 중 값 임시 저장 · 복원(sessionStorage), 마지막 검색 조건 기억.' },
};

export const KIND_OPTIONS: { value: FormKind; label: string }[] = [
  { value: 'form', label: '입력 폼 (변경 → useMutation)' },
  { value: 'search', label: '검색 조건 (조회 → useQuery)' },
];

export const TYPE_OPTIONS: { value: FieldType; label: string }[] = [
  { value: 'string', label: 'string' },
  { value: 'number', label: 'number' },
  { value: 'boolean', label: 'boolean' },
  { value: 'string[]', label: 'string[]' },
  { value: 'number[]', label: 'number[]' },
];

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
