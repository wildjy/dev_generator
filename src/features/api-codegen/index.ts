/**
 * features/api-codegen — API → 타입 · 호출 함수 · React Query 훅 생성 (L1~L5).
 * 입력 화면(ApiForm) · "URL 분석" · 생성기 플러그인(apiQueryGenerator).
 */
export { apiQueryGenerator } from './model/generator';
export { ApiForm } from './ui/ApiForm';
export type { ApiFormProps, ResponseShapeOption } from './model/types';
export { API_LEVELS } from './model/levels';
export { API_SAMPLES } from './model/samples';
export { analyzeApiUrl, suggestDomain, type AnalyzeReport } from './model/analyze';
export { generateApi, generateApiStack } from './lib/generate';
/** 쌓기 목록 키 · 이름 — 공통(entities/api), 예전 import 경로 그대로 쓰게 */
export { apiItemKey, apiItemLabel } from '@/entities/api';
export { validateApi } from './lib/validate';
export { stackNeeds } from './lib/related';
