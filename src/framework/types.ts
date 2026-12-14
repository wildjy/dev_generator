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
  Form: FC<{ value: Input; onChange: (next: Input) => void; settings: Settings }>;
  /** 설정 패널 (프로젝트 관례: import 경로 등) */
  SettingsForm: FC<{ value: Settings; onChange: (next: Settings) => void }>;
  levels: Record<Level, LevelInfo>;
  generate: (input: Input, settings: Settings, level: Level) => GenerateResult;
  /** 입력 검증. 오류 메시지 배열 (비면 통과) */
  validate: (input: Input) => string[];
  /** 예시 입력들 */
  samples: { name: string; input: () => Input }[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGenerator = Generator<any, any>;
