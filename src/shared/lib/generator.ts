import type { FC } from 'react';

export type Level = 1 | 2 | 3 | 4 | 5;
export const LEVELS: Level[] = [1, 2, 3, 4, 5];

/** 생성 결과 파일 하나 */
export interface OutputFile {
  /** 탭 라벨 (예: types.ts) */
  label: string;
  /** 프로젝트 내 추천 경로 */
  path: string;
  code: string;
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
 * 프레임에 꽂히는 생성기 플러그인.
 * 새 생성기(폼, 테이블 등)는 이 인터페이스만 구현해서 registry 에 추가하면 된다.
 */
export interface Generator<Input, Settings> {
  id: string;
  name: string;
  description: string;
  defaultInput: () => Input;
  defaultSettings: () => Settings;
  /** 입력 패널 */
  Form: FC<{ value: Input; onChange: (next: Input) => void; settings: Settings; onSettingsChange?: (next: Settings) => void }>;
  /** 설정 패널 (프로젝트 관례: import 경로 등) */
  SettingsForm: FC<{ value: Settings; onChange: (next: Settings) => void }>;
  levels: Record<Level, LevelInfo>;
  generate: (input: Input, settings: Settings, level: Level) => GenerateResult;
  /** 입력 검증. 오류 메시지 배열 (비면 통과) */
  validate: (input: Input) => string[];
  /** 예시 입력들 */
  samples: { name: string; input: () => Input }[];
  /**
   * (선택) 쌓기 — 여러 입력을 한 번에 생성해 같은 파일로 합친다.
   * 구현하면 "출력" 때마다 입력이 목록에 쌓이고 결과가 누적된다.
   */
  generateMany?: (inputs: Input[], settings: Settings, level: Level) => GenerateResult;
  /** 쌓기 목록에서 같은 항목으로 볼 기준 (같으면 새로 쌓지 않고 갱신) */
  itemKey?: (input: Input) => string;
  /** 쌓기 목록에 보일 이름 */
  itemLabel?: (input: Input) => string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGenerator = Generator<any, any>;
