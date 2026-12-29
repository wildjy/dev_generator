import type { FC } from 'react';
import type { StructureId } from '@/shared/config/structure';

export type Level = 1 | 2 | 3 | 4 | 5;
export const LEVELS: Level[] = [1, 2, 3, 4, 5];

/** 생성 결과 파일 하나 */
export interface OutputFile {
  /** 탭 라벨 (예: types.ts) */
  label: string;
  /** 프로젝트 내 추천 경로 */
  path: string;
  code: string;
  /** (쌓기 생성기) 이 파일에 들어 있는 쌓기 항목 키 — 출력 패널이 API 별로 파일을 거르고 표시한다. 없으면 모든 항목 */
  items?: string[];
}

export interface GenerateResult {
  files: OutputFile[];
  /** 입력값 기반 경고 (캐시 키 누락 등) */
  warnings: string[];
}

export interface LevelInfo {
  title: string;
  summary: string;
}

/**
 * 출력 방식 탭 한 묶음 — 같은 입력 · 레벨을 다른 방식으로 만든다 (예: 폼 방식 useState / react-hook-form + zod).
 * 출력 패널 레벨 탭 아래에 칩으로 보이고, 고른 값은 generate 의 variants[key] 로 넘어간다.
 */
export interface VariantGroup {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  /** 이 레벨에서만 보인다 (비우면 모든 레벨) */
  levels?: Level[];
  /** 이 묶음이 쓰이지 않는 레벨에서 보일 안내 */
  hiddenNote?: string;
  /** 지금 입력에는 쓰이지 않음 — 선택지 대신 이 안내를 보인다 (variantsFor 가 채움) */
  unusedNote?: string;
}
/** 고른 출력 방식 — VariantGroup.key → option.value */
export type Variants = Record<string, string>;

/** 미리 보기 패널 속성 — 출력한 입력 · 설정 · 레벨 · 출력 방식과 그 결과 */
export interface PreviewProps<Input = unknown, Settings = unknown> {
  input: Input;
  settings: Settings;
  level: Level;
  variants: Variants;
  result: GenerateResult;
}

/**
 * 프레임에 꽂히는 생성기 플러그인.
 * 새 생성기(폼, 테이블 등)는 이 인터페이스만 구현해서 registry 에 추가하면 된다.
 */
/** (쌓기 생성기) 쌓인 항목이 필요로 하는데 목록에 없는 항목 — 함수명 등 이름으로 찾는다 */
export interface StackNeed {
  name: string;
  /** 필수(없으면 코드 일부를 못 만듦) / 권장 */
  required: boolean;
  /** 이 항목을 필요로 하는 쌓인 항목 이름 */
  by: string[];
  why: string;
}

/** 프레임 공통 설정 — 작업 화면이 생성 함수에 넘긴다 (shared/lib/project) */
export interface ProjectInfo {
  /** 폴더 구조 — 생성 파일 경로 · import 를 정한다 */
  structure: StructureId;
}

export interface Generator<Input, Settings> {
  id: string;
  name: string;
  description: string;
  defaultInput: () => Input;
  defaultSettings: () => Settings;
  /** 입력 패널 */
  Form: FC<{ value: Input; onChange: (next: Input) => void; settings: Settings; onSettingsChange?: (next: Settings) => void; /** steps 가 있을 때 지금 단계 (0부터) */ step?: number }>;
  /** 설정 패널 (프로젝트 관례: import 경로 등) */
  SettingsForm: FC<{ value: Settings; onChange: (next: Settings) => void }>;
  levels: Record<Level, LevelInfo>;
  /** project: 프레임 공통 설정 (작업 화면이 항상 넘긴다 · 검사 스크립트는 생략할 수 있음) */
  generate: (input: Input, settings: Settings, level: Level, variants: Variants, project?: ProjectInfo) => GenerateResult;
  /** (선택) 저장된 입력 바로잡기 — 입력 · 쌓인 목록 · 프리셋을 불러올 때 (예전 버전에서 저장한, 지금은 고를 수 없는 값) */
  fixInput?: (input: Input) => Input;
  /** 입력 검증. 오류 메시지 배열 (비면 통과) */
  validate: (input: Input) => string[];
  /** 예시 입력들 */
  samples: { name: string; input: () => Input; /** 이 예시에 맞는 출력 방식 (예: 카드 모양) */ variants?: Variants }[];
  /**
   * (선택) 쌓기 — 여러 입력을 한 번에 생성해 같은 파일로 합친다.
   * 구현하면 "출력" 때마다 입력이 목록에 쌓이고 결과가 누적된다.
   */
  generateMany?: (inputs: Input[], settings: Settings, level: Level, variants: Variants, project?: ProjectInfo) => GenerateResult;
  /** 쌓기 목록에서 같은 항목으로 볼 기준 (같으면 새로 쌓지 않고 갱신) */
  itemKey?: (input: Input) => string;
  /** (2단계부터) 입력이 가져온 1단계 API 키(apiItemKey) — 단계 이동 때 넘긴다. 쌓기 생성기는 itemKey 가 그 키 */
  apiKeyOf?: (input: Input) => string | null;
  /** 쌓기 목록에 보일 이름 */
  itemLabel?: (input: Input) => string;
  /** (선택) 출력 방식 탭 — 레벨과 따로 고른다 */
  variants?: VariantGroup[];
  /** (선택) 입력에 따라 출력 방식 탭을 조정 — 쓰이지 않는 묶음에 unusedNote (예: 입력 화면의 목록 모양) */
  variantsFor?: (input: Input) => VariantGroup[];
  /**
   * (선택) 입력을 여러 화면으로 — 다음 단계를 누르면 옆으로 밀리고, 마지막은 늘 출력 결과다.
   * Form 은 단계마다 `SlidePane` 하나씩을 그린다. full = 창에 가득 차는 편집 화면(격자 등)
   */
  steps?: { label: string; full?: boolean }[];
  /** (선택) 출력 전 빈 화면의 안내 순서 (비우면 API 연동 안내) */
  emptyGuide?: string[];
  /** (선택) 미리 보기 — 생성 코드를 실제로 그려 보는 패널. 있으면 출력 패널에 "코드 / 미리 보기" 전환이 생긴다 */
  Preview?: FC<PreviewProps<Input, Settings>>;
  /** (쌓기) 함께 쌓아야 할 항목 — 쌓인 목록 아래 안내 · 예시 목록 표시 */
  stackNeeds?: (inputs: Input[]) => StackNeed[];
  /** (쌓기) 이름으로 불러올 항목 찾기 — 안내의 "불러오기". from = 어디서 찾았는지 (예: 'Swagger 문서', '예시') */
  findItem?: (name: string, stack: Input[]) => { input: Input; from: string } | null;
  /** 출력 패널 "생성 파일" 머리에 붙는 설정 고르기 (예: 폴더 구조) — 바꾸면 결과가 바로 다시 만들어진다 */
  FilesAside?: FC<{ settings: Settings; onSettingsChange: (next: Settings) => void }>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGenerator = Generator<any, any>;
