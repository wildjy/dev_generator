import type { ReactNode } from 'react';

/** 문서 화면 — 장(chapter)과 그 안의 블록 (사용 설명서 · API 코드 패턴 가이드가 함께 쓴다) */

/** 본문 글: `코드` · **굵게** 를 쓸 수 있다 */
export type Rich = string;

export type DocBlock =
  | { type: 'p'; text: Rich }
  /** 순서가 있는 따라 하기 */
  | { type: 'steps'; items: Rich[] }
  /** 순서 없는 목록 */
  | { type: 'list'; items: Rich[] }
  /** 화면 이미지 — public/guide/<name> (npm run guide:shots 로 다시 찍는다) */
  | { type: 'figure'; src: string; caption: Rich; marks?: Rich[] }
  | { type: 'tip'; tone: 'info' | 'warn'; items: Rich[] }
  | { type: 'table'; head: string[]; rows: Rich[][] }
  | { type: 'code'; title?: string; code: string }
  /** 직접 눌러 보는 화면 */
  | { type: 'live'; render: () => ReactNode }
  /** 장 안의 소제목 */
  | { type: 'h'; text: string };

export interface DocChapter {
  id: string;
  /** 목차 · 제목 */
  title: string;
  /** 한 줄 요약 */
  summary: string;
  /** "이 화면 열기" 로 갈 메뉴 id */
  open?: { menu: string; label: string };
  blocks: DocBlock[];
}
