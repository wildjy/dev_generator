import type { KeyStyle } from '@/entities/api';

/** staleTime 선택지 ('__custom' = 직접 입력) */
export const STALE_PRESETS = [
  { label: '기본값 (설정 안 함)', value: '' },
  { label: '0 — 항상 새로 요청', value: '0' },
  { label: '1분', value: '1000 * 60' },
  { label: '5분', value: '1000 * 60 * 5' },
  { label: '10분', value: '1000 * 60 * 10' },
  { label: '1시간', value: '1000 * 60 * 60' },
  { label: '12시간', value: '1000 * 60 * 60 * 12' },
  { label: '24시간', value: '1000 * 60 * 60 * 24' },
  { label: 'Infinity — 다시 요청 안 함', value: 'Infinity' },
  { label: '직접 입력…', value: '__custom' },
];

/** queryKey 구성 방식 선택지 */
export const KEY_STYLES: { value: KeyStyle; label: string; hint: string }[] = [
  { value: 'fnName', label: '함수명 기반', hint: '기본' },
  { value: 'domainPrefix', label: '도메인 prefix', hint: '도메인 단위 일괄 무효화' },
  { value: 'paramsObject', label: '파라미터 객체', hint: '인자 순서 무관' },
  { value: 'static', label: '고정 키', hint: '파라미터 없는 API 전용' },
];

/** 파라미터 타입 선택지 */
export const TYPE_OPTIONS = [
  { value: 'string' as const, label: 'string' },
  { value: 'number' as const, label: 'number' },
  { value: 'boolean' as const, label: 'boolean' },
  { value: 'string[]' as const, label: 'string[]' },
  { value: 'number[]' as const, label: 'number[]' },
];
