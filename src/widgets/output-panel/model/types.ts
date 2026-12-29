import type { ReactNode } from 'react';
import type { GenerateResult, Level, LevelInfo, VariantGroup, Variants, StackNeed } from '@/shared/lib/generator';

/** 쌓기 목록 (쌓기를 지원하는 생성기일 때) */
export interface StackProps {
  items: { key: string; label: string }[];
  /** 현재 입력과 같은 항목의 위치 (-1 이면 목록에 없음) */
  currentIndex: number;
  currentLabel: string;
  /** 고른 항목 키 (null = 전체) — 칩을 누르거나 출력하면 그 API 가 골라진다 */
  focusKey: string | null;
  /** "전체" 칩 */
  onAll: () => void;
  onLoad: (i: number) => void;
  onRemove: (i: number) => void;
  onClear: () => void;
  /** 순서 바꾸기 (끌어 놓기 · ‹ ›) — 결과는 바로 다시 만들어진다 */
  onMove: (from: number, to: number) => void;
  /** 함께 쌓을 항목 (필수 · 권장) — canLoad = 불러올 곳(예시 · Swagger 문서)에서 찾음 */
  needs: (StackNeed & { from: string | null })[];
  onLoadNeed: (name: string) => void;
  /** 골라서 합치기 — 고른 항목만으로 합친 파일을 만든다 (목록은 그대로) */
  pick: {
    on: boolean;
    /** 고른 항목 키 (목록 순서) */
    keys: string[];
    onToggle: (on: boolean) => void;
    onChange: (keys: string[]) => void;
    /** 고른 항목이 필요로 하는데 고르지 않은 항목 — key 가 있으면 목록에 있다 (함께 고르기) */
    needs: (StackNeed & { key: string | null })[];
  };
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
  /** 고른 항목 하나만 생성한 결과 ("이 API 코드만") */
  focusResult?: GenerateResult | null;
  /** 골라서 합치기로 고른 항목만 생성한 결과 — 아무것도 고르지 않았으면 null */
  pickResult?: GenerateResult | null;
  /** "생성 파일" 머리 아래 붙는 설정 고르기 (생성기가 FilesAside 를 줄 때 — 예: 폴더 구조) */
  filesAside?: ReactNode;
  /** 미리 보기 패널 (생성기가 Preview 를 줄 때) — "코드 / 미리 보기" 전환 */
  preview?: ReactNode;
}
