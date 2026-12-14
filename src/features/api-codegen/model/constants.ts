import type { CacheMode, InfiniteMode, KeyStyle } from '@/entities/api';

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
  { value: 'hierarchical', label: '계층형', hint: '도메인 › 목록/상세 › 함수 — 범위별 무효화' },
];

/** 무한 스크롤 방식 */
export const INFINITE_MODES: { value: InfiniteMode; label: string }[] = [
  { value: '', label: '만들지 않음' },
  { value: 'page', label: '페이지 번호' },
  { value: 'cursor', label: '커서' },
];

/** 변경 후 캐시 직접 갱신 방식 */
export const CACHE_MODES: { value: CacheMode; label: string }[] = [
  { value: '', label: '안 함 (무효화만)' },
  { value: 'setData', label: '응답으로 덮어쓰기' },
  { value: 'optimistic', label: '낙관적 업데이트' },
];

/** 훅 오류 타입 선택지 ('__custom' = 직접 입력) */
export const ERROR_TYPES = [
  { value: 'Error', label: 'Error — 기본', importLine: '' },
  { value: 'DefaultError', label: 'DefaultError — Register 로 정한 전역 오류 타입을 따름 (권장)', importLine: '' },
  { value: 'HTTPError', label: 'HTTPError — ky 가 던지는 오류', importLine: "import type { HTTPError } from 'ky';" },
  { value: '__custom', label: '직접 만든 타입 (예: ApiError)…', importLine: "import type { ApiError } from '@/shared/api';" },
];

/** 파라미터 타입 선택지 */
export const TYPE_OPTIONS = [
  { value: 'string' as const, label: 'string' },
  { value: 'number' as const, label: 'number' },
  { value: 'boolean' as const, label: 'boolean' },
  { value: 'string[]' as const, label: 'string[]' },
  { value: 'number[]' as const, label: 'number[]' },
];
