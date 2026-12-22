/** API 테스트 실행기의 입력 · 결과 타입 */
import type { ApiInput, ApiSettings, Spec } from '@/entities/api';
import type { OutputFile } from '@/shared/lib/generator';

/** 목 서버가 흉내 낼 상황 */
export type Scenario = 'ok' | 'slow' | 'shape' | 'empty' | 'html' | '400' | '401' | '404' | '500' | 'network' | 'timeout';

export interface Exchange {
  method: string;
  url: string;
  reqHeaders: [string, string][];
  reqBody: string | null;
  status?: number;
  statusText?: string;
  resHeaders?: [string, string][];
  resBody?: string;
  /** 연결 자체가 실패한 경우 */
  failed?: string;
  ms: number;
}

export type ErrorCategory = 'http' | 'network' | 'timeout' | 'parse' | 'code' | 'runner' | 'unknown';

/** 오류가 난 곳: 코드 · 보낸 값/권한(서버가 거절) · 서버 · 연결(답을 못 받음) */
export type ErrorOrigin = 'code' | 'request' | 'server' | 'connection';

export interface ErrorSource {
  origin: ErrorOrigin;
  /** 그렇게 판단한 근거 */
  reason: string;
  /** 다음에 확인할 것 */
  check: string;
  /** 서버가 오류 본문에 적은 문구 */
  serverMessage?: string;
  /** 보낸 요청에서 API 정보와 다른 칸 (빈 배열 = 맞음, 없음 = 비교하지 않음) */
  issues?: { field: string; message: string }[];
}

export interface ErrorInfo {
  /** 실제로 던져진 오류 타입 (HTTPError, TimeoutError, TypeError …) */
  name: string;
  message: string;
  category: ErrorCategory;
  title: string;
  causes: string[];
  status?: number;
  serverBody?: string;
  /** 오류가 난 곳 (runTest 가 오간 요청 · 응답으로 채움) */
  source?: ErrorSource;
  /** 화면에서 처리하는 예시 코드 */
  handling: string;
}

export interface TypeRow {
  path: string;
  expected: string;
  actual: string;
  status: 'ok' | 'missing' | 'type' | 'extra';
}

export interface InvalidateRow {
  fn: string;
  key: unknown;
  invalidated: boolean;
}

export interface RunResult {
  at: number;
  api: string;
  level: number;
  scenario: Scenario | 'real';
  kind: 'query' | 'mutation';
  ok: boolean;
  ms: number;
  exchanges: Exchange[];
  hasData: boolean;
  data?: unknown;
  error?: ErrorInfo;
  /** React Query 쪽 정보 */
  queryKey?: unknown;
  mutationKey?: unknown;
  rqStatus?: string;
  failureCount?: number;
  invalidated?: InvalidateRow[];
  /** L5 응답 구조 경고 (warnShape) */
  warns: string[];
  /** 응답 타입 검사 (기대 타입이 있을 때) */
  expectedType?: string;
  typeRows?: TypeRow[];
  /** 실행 순서 기록 */
  steps: string[];
  /** 실제 응답에 맞춰 응답 예시를 자동으로 고치고 다시 실행했을 때의 안내 (API 테스트 화면이 채움) */
  autoFixed?: string;
}

export interface RunOptions {
  files: OutputFile[];
  settings: ApiSettings;
  level: number;
  spec: Spec;
  input: ApiInput;
  /** 함께 쌓인 API (무효화 대상 확인 · 목 응답 라우팅) */
  all: { input: ApiInput; spec: Spec }[];
  /** 이름 → 값 (path · query · body 행 · enabledBy), body = 본문 JSON 값 */
  values: Record<string, unknown>;
  mode: 'mock' | 'real';
  scenario: Scenario;
  baseUrl: string;
  headers: Record<string, string>;
}
