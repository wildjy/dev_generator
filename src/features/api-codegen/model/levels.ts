/** 레벨 1~5 설명 (출력 패널의 레벨 탭) */
import type { Level, LevelInfo } from '@/shared/lib/generator';

export const API_LEVELS: Record<Level, LevelInfo> = {
  1: {
    title: '기본',
    summary: 'fetch 직접 호출 · 인라인 type 하나 · 컴포넌트 안에서 바로 useQuery/useMutation',
  },
  2: {
    title: '분리',
    summary: '공통 apiClient(ky) · 중첩 객체를 interface 로 분리 · 커스텀 훅 + enabled · 무한 스크롤 훅',
  },
  3: {
    title: '팀 표준',
    summary: '도메인 API 객체(xxxApi) · JSDoc/예시 주석 · createQueryKeys + queryOptions 객체 + 훅',
  },
  4: {
    title: '타입 안전',
    summary: 'Params 단일 객체 · searchParams/AbortSignal · Key Factory + v5 queryOptions() / infiniteQueryOptions() · select 제네릭 · mutationOptions() · 캐시 직접 갱신',
  },
  5: {
    title: '고급',
    summary: '엔드포인트 상수 · 런타임 타입가드 · Suspense/prefetch/invalidate 헬퍼 · keepPreviousData · onSettled 로 서버와 다시 맞추기',
  },
};
