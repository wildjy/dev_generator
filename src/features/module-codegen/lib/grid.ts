/**
 * 격자 계산 — 편집 화면 · 검증 · 생성이 같이 쓰는 순수 함수.
 * 겹치면 다른 것을 가까운 빈자리로 밀어낸다. 밀어낼 곳이 없으면 놓지 않는다.
 */
import { isDialog, isFloating } from '../model/modules';
import { type Area, COLS, FINE, type ModuleItem, type Rect, ROWS, type SitePage } from '../model/types';

export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export interface Bounds {
  cols: number;
  rows: number;
}
export const PAGE_BOUNDS: Bounds = { cols: COLS, rows: ROWS };
export const boundsOf = (a: Area): Bounds => ({ cols: a.at.w, rows: a.at.h });

/** 이 모듈과 겹치면 안 되는 자리 — 팝업 모듈(공지 팝업 · 알림창 · 확인창)은 여는 방법과 상관없이 무엇과도 겹쳐도 된다 */
export const blockers = (items: ModuleItem[], m: ModuleItem): Rect[] => (isDialog(m) ? [] : items.filter((i) => i.id !== m.id && !isDialog(i)).map((i) => i.at));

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

/** 가로를 단위(칸 수)에 맞추기 — 왼쪽 끝 · 오른쪽 끝을 가까운 단위로 */
export const snapX = (r: Rect, unit: number): Rect => ({ ...r, x: Math.round((r.x - 1) / unit) * unit + 1 });
export const snapW = (r: Rect, unit: number, min = 1): Rect => {
  const left = r.x - 1;
  const w = Math.max(unit - (left % unit), Math.round((left + r.w) / unit) * unit - left);
  return { ...r, w: w < min ? w + unit : w };
};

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

interface Placed {
  id: string;
  at: Rect;
}
const endOf = (r: Rect) => r.y + r.h - 1;
/** at 자리를 비우고 나머지를 아래로 민다 — 밀린 것이 또 겹치면 그것도 아래로. 끝 줄은 보지 않는다 */
export function pushDown(list: Placed[], at: Rect): Map<string, Rect> {
  const placed = [at];
  const out = new Map<string, Rect>();
  for (const x of byPlace(list)) {
    let r = x.at;
    for (let o = placed.find((p) => overlaps(p, r)); o; o = placed.find((p) => overlaps(p, r))) r = { ...r, y: endOf(o) + 1 };
    placed.push(r);
    out.set(x.id, r);
  }
  return out;
}
/**
 * at 자리를 비우는 배치 — ① 겹친 것만 같은 열의 가장 가까운 빈자리로 ② 줄줄이 아래로 ③ (anywhere) 겹친 것만 아무 빈자리로.
 * 크기는 바꾸지 않는다. 범위 안에서 안 되면 null
 */
export function makeRoom(list: Placed[], at: Rect, b: Bounds, anywhere = false): Map<string, Rect> | null {
  if (!inside(at, b)) return null;
  const hit = byPlace(list.filter((x) => overlaps(x.at, at)));
  const relocate = (find: (x: Placed, taken: Rect[]) => Rect | null | undefined) => {
    const out = new Map(list.map((x) => [x.id, x.at]));
    const taken = [at, ...list.filter((x) => !hit.includes(x)).map((x) => x.at)];
    for (const x of hit) {
      const r = find(x, taken);
      if (!r) return null;
      taken.push(r);
      out.set(x.id, r);
    }
    return out;
  };
  const near = relocate((x, taken) =>
    Array.from({ length: Math.max(b.rows - x.at.h + 1, 0) }, (_, i) => ({ ...x.at, y: i + 1 }))
      // 거리가 같으면 아래로
      .sort((p, q) => Math.abs(p.y - x.at.y) - Math.abs(q.y - x.at.y) || q.y - p.y)
      .find((r) => fits(r, taken, b)),
  );
  if (near) return near;
  const down = pushDown(list, at);
  if ([...down.values()].every((r) => inside(r, b))) return down;
  return anywhere
    ? relocate((x, taken) => {
        const r = firstFit(x.at, taken, b, x.at.w);
        return r && r.h === x.at.h ? r : null;
      })
    : null;
}

/** 코드 · 모바일 순서 — 위 → 아래, 왼쪽 → 오른쪽 */
export const byPlace = <T extends { at: Rect }>(list: T[]): T[] => [...list].sort((a, b) => a.at.y - b.at.y || a.at.x - b.at.x);

/** 모바일에서 쌓는 순서 — 따로 정한 것(order)이 앞, 나머지는 자리 순서 */
export const byMobile = (list: ModuleItem[]): ModuleItem[] => byPlace(list).sort((a, b) => (a.mobile?.order ?? 99) - (b.mobile?.order ?? 99));

/**
 * 격자를 시작하는 너비 — 화면의 1/4(12칸) 이하인 좁은 영역에 모듈이 있으면 lg (768px 의 1/4 은 약 180px 이라 폼 · 목록이 들어가지 않는다).
 * 영역 안에서 그만큼 좁게 놓인 모듈도 같다
 */
export function gridFrom(p: SitePage): 'md' | 'lg' {
  if (p.gridFrom) return p.gridFrom;
  return p.areas.some((a) => a.items.some((i) => Math.min(a.at.w, i.at.w) <= 3 * FINE && i.def !== 'block' && !isDialog(i))) ? 'lg' : 'md';
}

/**
 * 생성 코드의 격자 — 가로 자리가 모두 12칸에 맞으면 12칸(짧은 기본 클래스 · 칸 사이 간격), 아니면 48칸.
 * 48칸은 칸 사이 간격을 쓰지 않고 모듈의 바깥 여백으로 띄운다 (간격 47개만으로 태블릿 너비를 넘는다)
 */
export interface GridKind {
  fine: boolean;
  /** 가로 칸 수 → 이 격자의 칸 수 */
  w: (w: number) => number;
  x: (x: number) => number;
  cols: number;
}
export function gridOf(p: SitePage): GridKind {
  const even = (r: Rect) => (r.x - 1) % FINE === 0 && r.w % FINE === 0;
  const fine = !p.areas.every((a) => even(a.at) && a.items.every((i) => isFloating(i) || even(i.at)));
  const k = fine ? 1 : FINE;
  return { fine, cols: COLS / k, w: (w) => w / k, x: (x) => (x - 1) / k + 1 };
}

/** Tailwind 기본은 12까지 (시작 줄은 13) — 넘으면 임의 값으로. tailwind.config 의 safelist 와 같은 이름 */
const spanClass = (dir: 'col' | 'row', n: number) => (n <= 12 ? `${dir}-span-${n}` : `${dir}-end-[span_${n}]`);
const startClass = (dir: 'col' | 'row', n: number) => (n <= 12 ? `${dir}-start-${n}` : `${dir}-start-[${n}]`);
export const colsClass = (n: number, bp: 'md' | 'lg') => (n <= 12 ? `${bp}:grid-cols-${n}` : `${bp}:grid-cols-[repeat(${n},minmax(0,1fr))]`);
export const placeClass = (r: Rect, bp: 'md' | 'lg', g: GridKind) => [startClass('col', g.x(r.x)), spanClass('col', g.w(r.w)), startClass('row', r.y), spanClass('row', r.h)].map((c) => `${bp}:${c}`).join(' ');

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
