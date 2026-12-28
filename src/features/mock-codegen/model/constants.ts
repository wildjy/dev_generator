import type { Level, LevelInfo, VariantGroup } from '@/shared/lib/generator';

export const MOCK_VARIANTS: VariantGroup[] = [
  {
    key: 'mock',
    label: '목 방식',
    options: [
      { value: 'msw', label: 'MSW' },
      { value: 'fetch', label: 'fetch 대역 (패키지 없음)' },
    ],
  },
  {
    key: 'runner',
    label: '테스트 도구',
    options: [
      { value: 'vitest', label: 'Vitest' },
      { value: 'jest', label: 'Jest' },
    ],
  },
];

export const MOCK_LEVELS: Record<Level, LevelInfo> = {
  1: { title: '기본', summary: '도메인마다 목 파일 하나(응답 값 + 요청 처리)와 API 함수 테스트 — 보낸 주소 · 메서드 · 본문, 돌려받은 값, 오류 응답.' },
  2: { title: '분리', summary: '목 데이터와 요청 처리를 나누고, 훅 테스트를 더합니다 — 조회 훅의 결과와 enabled 조건, 변경 훅이 보낸 요청.' },
  3: { title: '팀 표준', summary: '일부 값만 바꿔 쓰는 목 데이터 만들기 함수(make…)와 훅의 오류 테스트(isError)를 더합니다.' },
  4: { title: '요청 검사', summary: '목 서버가 필수 쿼리 · 본문을 확인해 빠지면 400 으로 답합니다 — 잘못 보낸 요청이 성공으로 지나가지 않게.' },
  5: { title: '고급', summary: '개발 화면에서 쓰는 상황 스위치(scenario) — 응답 지연과 API 별 오류를 켜고 끕니다.' },
};
