import { UI_KITS } from '@/entities/api';
import type { Level, LevelInfo, VariantGroup } from '@/shared/lib/generator';

export type KitKind = 'sharedui' | 'tailwind';
export type ShapeKind = 'table' | 'cards';

export const COMPONENT_VARIANTS: VariantGroup[] = [
  {
    key: 'kit',
    label: 'UI 키트',
    // 2단계 상태 · 폼과 같은 선택지 (같은 키트 = 같은 부품)
    options: UI_KITS,
  },
  {
    key: 'shape',
    // 목록 · 상세 화면 모두 (상세: 표 = 항목 | 값 두 칸 표, 카드 = 테두리 상자 안 항목 : 값)
    label: '모양',
    options: [
      { value: 'table', label: '표' },
      { value: 'cards', label: '카드' },
    ],
  },
];

export const COMPONENT_LEVELS: Record<Level, LevelInfo> = {
  1: { title: '기본', summary: '컴포넌트 한 파일 — 1단계 API 함수를 useQuery 로 바로 부르고, 고른 열을 그대로 그립니다 (비면 -).' },
  2: { title: '분리', summary: '1단계 조회 훅을 부르고, 열 정의(columns)와 로딩 · 오류(다시 시도) · 빈 화면 · 페이지 번호를 나눕니다.' },
  3: { title: '팀 표준', summary: '표시 규칙 파일 — 코드 → 라벨 · 배지 색 맵(모르는 값은 그대로 · 회색), 금액 · 날짜 표기, 이미지 · 링크, 열마다 주석.' },
  4: { title: '타입 안전', summary: '뷰모델 — API 행 → 화면 값 순수 함수(toXxxView), 맵은 응답 타입의 선택지를 빠짐없이 채우게(satisfies).' },
  5: { title: '고급', summary: '열 정렬(누르면 오름 · 내림), 목록 표는 모바일(md 미만)에서 카드로, 상세 카드는 PC 에서 두 칸.' },
};
