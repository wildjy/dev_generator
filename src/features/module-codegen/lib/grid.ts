/**
 * 격자 계산 — 편집 화면 · 검증 · 생성이 같이 쓰는 순수 함수.
 * 겹치면 놓지 않는다 (다른 것을 밀어내지 않음 — 잡아 둔 배치가 흐트러지지 않게).
 */
import { type Area, COLS, type ModuleItem, type Rect, ROWS, type SitePage } from '../model/types';

export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export interface Bounds {
  cols: number;
  rows: number;
}
export const PAGE_BOUNDS: Bounds = { cols: COLS, rows: ROWS };
export const boundsOf = (a: Area): Bounds => ({ cols: a.at.w, rows: a.at.h });

export const inside = (r: Rect, b: Bounds) => r.x >= 1 && r.y >= 1 && r.w >= 1 && r.h >= 1 && r.x + r.w - 1 <= b.cols && r.y + r.h - 1 <= b.rows;
/** 놓을 수 있는지 — 칸 안이고 다른 것과 겹치지 않음 */
export const fits = (r: Rect, others: Rect[], b: Bounds) => inside(r, b) && !others.some((o) => overlaps(r, o));

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), Math.max(lo, hi));

/** 두 칸을 잇는 사각형 (누른 칸 → 뗀 칸) */
export function rectOf(a: { x: number; y: number }, b: { x: number; y: number }, bounds: Bounds): Rect {
  const x1 = clamp(Math.min(a.x, b.x), 1, bounds.cols);
  const y1 = clamp(Math.min(a.y, b.y), 1, bounds.rows);
  return { x: x1, y: y1, w: clamp(Math.max(a.x, b.x), 1, bounds.cols) - x1 + 1, h: clamp(Math.max(a.y, b.y), 1, bounds.rows) - y1 + 1 };
}
/** 옮기기 — 크기는 그대로, 가장자리에서 멈춘다 */
export const moveRect = (r: Rect, dx: number, dy: number, b: Bounds): Rect => ({ ...r, x: clamp(r.x + dx, 1, b.cols - r.w + 1), y: clamp(r.y + dy, 1, b.rows - r.h + 1) });
/** 크기 바꾸기 — 최소 크기 · 가장자리에서 멈춘다 */
export const resizeRect = (r: Rect, dw: number, dh: number, b: Bounds, min: { w: number; h: number }): Rect => ({
  ...r,
  w: clamp(r.w + dw, Math.min(min.w, b.cols - r.x + 1), b.cols - r.x + 1),
  h: clamp(r.h + dh, Math.min(min.h, b.rows - r.y + 1), b.rows - r.y + 1),
});

/** 영역이 안에 든 모듈보다 작아지지 않게 — 모듈이 차지한 끝 칸 */
export const contentMin = (a: Area): { w: number; h: number } => ({ w: Math.max(1, ...a.items.map((i) => i.at.x + i.at.w - 1)), h: Math.max(1, ...a.items.map((i) => i.at.y + i.at.h - 1)) });

/** 그 크기로 처음 들어갈 수 있는 자리 (위 → 아래, 왼쪽 → 오른쪽). 가로가 모자라면 최소 크기까지 줄여 본다. 없으면 null */
export function firstFit(size: { w: number; h: number }, others: Rect[], b: Bounds, minW = 1): Rect | null {
  const tries = [size.h, Math.min(size.h, 4), Math.min(size.h, 2), 1].filter((h, i, all) => h <= b.rows && all.indexOf(h) === i);
  for (const h of tries)
    for (let w = Math.min(size.w, b.cols); w >= Math.min(minW, b.cols); w--)
      for (let y = 1; y + h - 1 <= b.rows; y++)
        for (let x = 1; x + w - 1 <= b.cols; x++) {
          const r = { x, y, w, h };
          if (fits(r, others, b)) return r;
        }
  return null;
}

/** 코드 · 모바일 순서 — 위 → 아래, 왼쪽 → 오른쪽 */
export const byPlace = <T extends { at: Rect }>(list: T[]): T[] => [...list].sort((a, b) => a.at.y - b.at.y || a.at.x - b.at.x);

/** 모바일에서 쌓는 순서 — 따로 정한 것(order)이 앞, 나머지는 자리 순서 */
export const byMobile = (list: ModuleItem[]): ModuleItem[] => byPlace(list).sort((a, b) => (a.mobile?.order ?? 99) - (b.mobile?.order ?? 99));

/**
 * 격자를 시작하는 너비 — 3칸 이하의 좁은 영역에 모듈이 있으면 lg (768px 의 3칸은 약 180px 이라 폼 · 목록이 들어가지 않는다).
 * 영역 안에서 3칸 이하로 놓인 모듈도 같다
 */
export function gridFrom(p: SitePage): 'md' | 'lg' {
  if (p.gridFrom) return p.gridFrom;
  return p.areas.some((a) => a.items.some((i) => Math.min(a.at.w, i.at.w) <= 3 && i.def !== 'block')) ? 'lg' : 'md';
}

/** 자리 클래스 — Tailwind 설정의 safelist 와 같은 이름 */
export const placeClass = (r: Rect, bp: 'md' | 'lg') => `${bp}:col-start-${r.x} ${bp}:col-span-${r.w} ${bp}:row-start-${r.y} ${bp}:row-span-${r.h}`;

/* ───────── 되돌리기 ───────── */

export interface History<T> {
  past: T[];
  now: T;
  future: T[];
}
export const startHistory = <T>(now: T): History<T> => ({ past: [], now, future: [] });
export const pushHistory = <T>(h: History<T>, next: T, max = 50): History<T> => (next === h.now ? h : { past: [...h.past, h.now].slice(-max), now: next, future: [] });
export const undo = <T>(h: History<T>): History<T> => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future] } : h);
export const redo = <T>(h: History<T>): History<T> => (h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h);
