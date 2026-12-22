/**
 * 색 규칙 — 화면 전체에서 같은 뜻에는 같은 색을 쓴다 (다크모드는 PostCSS 플러그인이 자동 변환).
 *   메서드     GET 초록 · POST 파랑 · PUT 주황 · PATCH 보라 · DELETE 빨강
 *   파라미터   path 보라 · query 청록 · body 주황
 *   섹션       sharedUI/Layout/Section.tsx 의 SECTION_TONE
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
