import type { GenerateResult, Level, LevelInfo } from '@/shared/lib/generator';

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
  stale: boolean;
  onGenerate: () => void;
  /** 쌓기 지원 생성기일 때 */
  stack?: StackProps;
}
