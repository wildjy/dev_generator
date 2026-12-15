import type { ReactNode } from 'react';
import type { GenerateResult, Level, LevelInfo, VariantGroup, Variants } from '@/shared/lib/generator';

/** 쌓기 목록 (쌓기를 지원하는 생성기일 때) */
export interface StackProps {
  items: { key: string; label: string }[];
  /** 현재 입력과 같은 항목의 위치 (-1 이면 목록에 없음) */
  currentIndex: number;
  currentLabel: string;
  onLoad: (i: number) => void;
  onRemove: (i: number) => void;
  onClear: () => void;
}

/** 출력 패널 속성 */
export interface OutputPanelProps {
  result: GenerateResult | null;
  level: Level;
  onLevel: (l: Level) => void;
  levels: Record<Level, LevelInfo>;
  /** 출력 방식 탭 (생성기가 정의할 때) */
  variantGroups?: VariantGroup[];
  variants?: Variants;
  onVariant?: (key: string, value: string) => void;
  /** 출력 전 빈 화면의 안내 순서 */
  emptyGuide?: string[];
  stale: boolean;
  onGenerate: () => void;
  /** 쌓기 지원 생성기일 때 */
  stack?: StackProps;
  /** 미리 보기 패널 (생성기가 Preview 를 줄 때) — "코드 / 미리 보기" 전환 */
  preview?: ReactNode;
}
