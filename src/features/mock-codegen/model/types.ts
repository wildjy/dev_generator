/** 목 데이터 · 테스트(5단계) 입력 모델 */
import type { ApiInput } from '@/entities/api';

export interface MockInput {
  /** 시험할 API — 1단계 입력을 그대로 복사해 둔다 (쌓인 API 가 바뀌면 따라간다) */
  apis: ApiInput[];
}

export interface MockSettings {
  /** 테스트 도구 설정 파일도 출력 — 이미 설정이 있는 프로젝트는 끈다 */
  withConfig: boolean;
}

/** 요청을 가로채는 방식 — msw: MSW 패키지, fetch: 패키지 없이 전역 fetch 를 바꿔 끼움 */
export type MockWay = 'msw' | 'fetch';
export type Runner = 'vitest' | 'jest';
