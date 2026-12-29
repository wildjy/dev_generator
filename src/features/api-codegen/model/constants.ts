import type { ApiInput, CacheMode, InfiniteMode, KeyStyle } from '@/entities/api';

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

/** gcTime(화면을 떠난 뒤 캐시 보관) 선택지 */
export const GC_PRESETS = [
  { label: '기본값 (5분)', value: '' },
  { label: '0 — 떠나면 바로 지움', value: '0' },
  { label: '10분', value: '1000 * 60 * 10' },
  { label: '30분', value: '1000 * 60 * 30' },
  { label: '1시간', value: '1000 * 60 * 60' },
  { label: '24시간', value: '1000 * 60 * 60 * 24' },
  { label: 'Infinity — 지우지 않음', value: 'Infinity' },
  { label: '직접 입력…', value: '__custom' },
];

/** refetchInterval(주기적 재조회) 선택지 */
export const INTERVAL_PRESETS = [
  { label: '안 함', value: '' },
  { label: '5초마다', value: '1000 * 5' },
  { label: '10초마다', value: '1000 * 10' },
  { label: '30초마다', value: '1000 * 30' },
  { label: '1분마다', value: '1000 * 60' },
  { label: '직접 입력…', value: '__custom' },
];

/** retry 선택지 */
export const RETRY_OPTIONS = [
  { label: 'false — 재시도 안 함', value: 'false' },
  { label: '1번', value: '1' },
  { label: '2번', value: '2' },
  { label: '5번', value: '5' },
];

/** 조회 성격별 옵션 조합 — 고르면 아래 옵션 다섯 개를 한 번에 채운다 (하나씩 다시 바꿀 수 있다) */
type QueryPresetValues = Required<Pick<ApiInput, 'staleTime' | 'gcTime' | 'refetchOnWindowFocus' | 'refetchInterval' | 'retry'>>;
const plain: QueryPresetValues = { staleTime: '', gcTime: '', refetchOnWindowFocus: 'default', refetchInterval: '', retry: '' };
export const QUERY_PRESETS: { value: string; label: string; hint: string; set: QueryPresetValues }[] = [
  { value: 'plain', label: '기본값', hint: '옵션을 적지 않고 프로젝트의 QueryClient 설정을 따릅니다.', set: plain },
  { value: 'once', label: '한 번만 조회', hint: '조회할 때마다 서버에 기록이 남는 API (열람 횟수 · 차감). 새로 고침 전까지 다시 요청하지 않습니다.', set: { ...plain, staleTime: 'Infinity', gcTime: 'Infinity', retry: 'false' } },
  { value: 'static', label: '거의 안 바뀌는 값', hint: '공통 코드 · 카테고리 · 약관. 하루 동안 받은 값을 씁니다.', set: { ...plain, staleTime: '1000 * 60 * 60 * 24', gcTime: '1000 * 60 * 60 * 24' } },
  { value: 'fresh', label: '항상 최신', hint: '재고 · 잔액 · 권한. 화면에 들어올 때마다 다시 요청하고, 떠나면 캐시를 지워 옛값이 잠깐 보이지 않게 합니다.', set: { ...plain, staleTime: '0', gcTime: '0' } },
  { value: 'live', label: '실시간 현황', hint: '대시보드 · 처리 상태. 화면이 열려 있는 동안 10초마다 다시 조회합니다.', set: { ...plain, staleTime: '0', refetchInterval: '1000 * 10' } },
  { value: 'heavy', label: '무거운 조회', hint: '통계 · 보고서처럼 서버 부담이 큰 API. 10분 동안 다시 쓰고 탭 복귀 · 재시도를 줄입니다.', set: { ...plain, staleTime: '1000 * 60 * 10', gcTime: '1000 * 60 * 30', refetchOnWindowFocus: 'false', retry: '1' } },
];

/** 지금 옵션과 똑같은 조합 (없으면 undefined — 직접 고른 상태) */
export const queryPresetOf = (v: ApiInput) => QUERY_PRESETS.find((p) => (Object.keys(p.set) as (keyof QueryPresetValues)[]).every((k) => (v[k] ?? '') === p.set[k]));

/** queryKey 구성 방식 선택지 */
export const KEY_STYLES: { value: KeyStyle; label: string; hint: string }[] = [
  { value: 'factory', label: 'createQueryKeys', hint: '기본 · L3 이상은 @lukemorales/query-key-factory 설치 필요' },
  { value: 'fnName', label: '함수명 기반', hint: '패키지 없이 가장 단순' },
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
/** 값 타입 선택지 — 공통(entities/api) */
export { PARAM_TYPE_OPTIONS as TYPE_OPTIONS } from '@/entities/api';
