/**
 * 색 규칙 — 화면 전체에서 같은 뜻에는 같은 색을 쓴다 (다크모드는 PostCSS 플러그인이 자동 변환).
 *   메서드     GET 초록 · POST 파랑 · PUT 주황 · PATCH 보라 · DELETE 빨강
 *   파라미터   path 보라 · query 청록 · body 주황
 *   주소       origin · 공통 prefix 는 흐린 회색
 */

export const METHOD_TONE: Record<string, string> = {
  GET: 'bg-[#e3f4ea] text-[#1d7a46]',
  POST: 'bg-blue-50 text-blue-800',
  PUT: 'bg-[#fff4e0] text-[#b26b00]',
  PATCH: 'bg-[#f1e9ff] text-[#6b3fc4]',
  DELETE: 'bg-[#ffecea] text-red-700',
};

export type ParamIn = 'path' | 'query' | 'body';

/** 파라미터 위치별 색: text(글자) · chip(배경+글자) · bar(왼쪽 띠) · row(행 배경) */
export const PARAM_TONE: Record<ParamIn, { label: string; text: string; chip: string; bar: string; row: string }> = {
  path: { label: 'path', text: 'text-[#6b3fc4]', chip: 'bg-[#f1e9ff] text-[#6b3fc4]', bar: 'border-l-[#8b5cf6]', row: 'bg-[#8b5cf6]/[0.05]' },
  query: { label: 'query', text: 'text-[#0f766e]', chip: 'bg-[#dff5f0] text-[#0f766e]', bar: 'border-l-[#14b8a6]', row: 'bg-[#14b8a6]/[0.06]' },
  body: { label: 'body', text: 'text-[#b45309]', chip: 'bg-[#fff1db] text-[#b45309]', bar: 'border-l-[#f59e0b]', row: 'bg-[#f59e0b]/[0.06]' },
};

/** 섹션 강조색 — 섹션 성격별로 다른 색을 줘 영역을 한눈에 구분한다 */
export type SectionTone = 'blue' | 'violet' | 'teal' | 'amber' | 'green' | 'gray' | 'rose';
export const SECTION_TONE: Record<SectionTone, { bar: string; head: string; badge: string }> = {
  blue: { bar: 'border-l-blue-800', head: 'bg-[#2f6bff]/[0.05]', badge: 'bg-blue-800' },
  violet: { bar: 'border-l-[#8b5cf6]', head: 'bg-[#8b5cf6]/[0.06]', badge: 'bg-[#7c4ddb]' },
  teal: { bar: 'border-l-[#14b8a6]', head: 'bg-[#14b8a6]/[0.07]', badge: 'bg-[#0f8f84]' },
  amber: { bar: 'border-l-[#f59e0b]', head: 'bg-[#f59e0b]/[0.07]', badge: 'bg-[#d97706]' },
  green: { bar: 'border-l-[#22a35a]', head: 'bg-[#22a35a]/[0.06]', badge: 'bg-[#1d8a4c]' },
  gray: { bar: 'border-l-[#94a3b8]', head: 'bg-[#64748b]/[0.05]', badge: 'bg-[#64748b]' },
  rose: { bar: 'border-l-[#f43f5e]', head: 'bg-[#f43f5e]/[0.05]', badge: 'bg-[#e11d48]' },
};
