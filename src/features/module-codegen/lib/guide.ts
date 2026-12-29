/** 미리 보기의 가이드 라인 — 페이지의 영역 · 모듈을 생성 코드가 그리는 차례대로 */
import { isFloating } from '../model/modules';
import type { SitePage } from '../model/types';
import { byPlace, gridFrom } from './grid';
import { itemName } from './validate';

export interface PageGuide {
  /** 격자가 시작되는 화면 너비 (px) — 이보다 좁으면 한 줄로 쌓인다 */
  from: number;
  areas: { label: string; items: string[] }[];
}
const size = (r: { w: number; h: number }) => `${r.w} × ${r.h}`;
export const pageGuide = (p: SitePage): PageGuide => ({
  from: gridFrom(p) === 'md' ? 768 : 1024,
  areas: byPlace(p.areas).map((a) => ({ label: `${a.name.trim() || '영역'} · ${size(a.at)}`, items: byPlace(a.items.filter((i) => !isFloating(i))).map((i) => `${itemName(i)} · ${size(i.at)}`) })),
});
