/**
 * features/api-codegen — API → 타입 · 호출 함수 · React Query 훅 생성 (L1~L5).
 * 입력 화면(ApiForm) · "URL 분석" · 생성기 플러그인(apiQueryGenerator).
 */
export { apiQueryGenerator } from './model/generator';
export { analyzeApiUrl, suggestDomain, type AnalyzeReport } from './model/analyze';
export * from './lib/generate';
