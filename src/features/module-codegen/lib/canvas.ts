/**
 * 격자 끌기 계산 — 편집 화면(Canvas)이 마우스 위치(칸)만 넘기면 놓일 자리와 결과를 돌려주는 순수 함수.
 * 영역 안의 칸은 페이지의 칸과 크기가 같다 — 계산은 모두 페이지 칸으로 하고, 저장할 때 영역 안 자리로 바꾼다.
 */
import { newArea } from '../model/defaults';
import { type Area, COLS, FINE, type ModuleItem, type Rect } from '../model/types';
import { boundsOf, contentMin, firstFit, fits, moveRect, PAGE_BOUNDS, rectOf, resizeRect } from './grid';

export interface Cell {
  x: number;
  y: number;
}
export type Drag =
  | { kind: 'draw'; from: Cell }
  | { kind: 'area'; mode: 'move' | 'size'; id: string; from: Cell }
  | { kind: 'item'; mode: 'move' | 'size'; id: string; from: Cell; minW: number }
  /** 모듈 목록에서 끌어옴 */
  | { kind: 'new'; item: ModuleItem; size: { w: number; h: number }; minW: number };
export interface Plan {
  /** 놓일 자리 (페이지 칸) */
  rect: Rect;
  /** 놓을 수 있으면 바뀐 영역들, 없으면 null */
  areas: Area[] | null;
  /** 새로 생기거나 옮긴 것 */
  id: string;
}

const hit = (r: Rect, c: Cell) => c.x >= r.x && c.x < r.x + r.w && c.y >= r.y && c.y < r.y + r.h;
export const areaAt = (areas: Area[], c: Cell) => areas.find((a) => hit(a.at, c));
export const areaOfItem = (areas: Area[], id: string) => areas.find((a) => a.items.some((i) => i.id === id));
export const toPage = (a: Area, r: Rect): Rect => ({ ...r, x: a.at.x + r.x - 1, y: a.at.y + r.y - 1 });
const toArea = (a: Area, r: Rect): Rect => ({ ...r, x: r.x - a.at.x + 1, y: r.y - a.at.y + 1 });

/** 영역 안에 놓기 — 넘치면 영역 안으로 당기고, 영역보다 크면 줄인다 */
function put(areas: Area[], area: Area, item: ModuleItem, want: Rect): Plan {
  const b = boundsOf(area);
  const at = moveRect({ ...toArea(area, want), w: Math.min(want.w, b.cols), h: Math.min(want.h, b.rows) }, 0, 0, b);
  const ok = fits(at, area.items.filter((i) => i.id !== item.id).map((i) => i.at), b);
  const next = areas.map((a) => {
    const rest = a.items.filter((i) => i.id !== item.id);
    return a.id === area.id ? { ...a, items: [...rest, { ...item, at }] } : rest.length === a.items.length ? a : { ...a, items: rest };
  });
  return { rect: toPage(area, at), areas: ok ? next : null, id: item.id };
}

/** 지금 칸에서 손을 떼면 어떻게 되는지. 놓을 곳이 없으면(목록에서 끌어와 영역 밖) null */
export function planDrag(areas: Area[], d: Drag, to: Cell): Plan | null {
  if (d.kind === 'draw') {
    const drawn = rectOf(d.from, to, PAGE_BOUNDS);
    // 너무 가늘게 그린 것은 가장 좁은 너비로 (다시 잡기 어렵지 않게)
    const w = Math.max(drawn.w, FINE);
    const rect = { ...drawn, w, x: Math.min(drawn.x, COLS - w + 1) };
    const ok = fits(rect, areas.map((a) => a.at), PAGE_BOUNDS);
    const area = newArea(rect, `영역 ${areas.length + 1}`);
    return { rect, areas: ok ? [...areas, area] : null, id: area.id };
  }
  if (d.kind === 'area') {
    const area = areas.find((a) => a.id === d.id);
    if (!area) return null;
    const at = d.mode === 'move' ? moveRect(area.at, to.x - d.from.x, to.y - d.from.y, PAGE_BOUNDS) : resizeRect(area.at, to.x - d.from.x, to.y - d.from.y, PAGE_BOUNDS, contentMin(area));
    const ok = fits(at, areas.filter((a) => a !== area).map((a) => a.at), PAGE_BOUNDS);
    return { rect: at, areas: ok ? areas.map((a) => (a === area ? { ...a, at } : a)) : null, id: area.id };
  }
  if (d.kind === 'new') {
    const area = areaAt(areas, to);
    if (!area) return null;
    // 마우스가 모듈의 왼쪽 위 칸. 끌어온 크기가 들어가지 않으면 그 자리에서 들어갈 크기를 찾는다
    const want = { ...to, ...d.size };
    const plan = put(areas, area, d.item, want);
    if (plan.areas) return plan;
    const free = firstFit({ w: Math.min(d.size.w, area.at.w), h: d.size.h }, area.items.map((i) => i.at), boundsOf(area), d.minW);
    return free ? put(areas, area, d.item, toPage(area, free)) : plan;
  }
  const home = areaOfItem(areas, d.id);
  const item = home?.items.find((i) => i.id === d.id);
  if (!home || !item) return null;
  if (d.mode === 'size') {
    const at = resizeRect(item.at, to.x - d.from.x, to.y - d.from.y, boundsOf(home), { w: d.minW, h: 1 });
    return put(areas, home, item, toPage(home, at));
  }
  const target = areaAt(areas, to) ?? home;
  const now = toPage(home, item.at);
  return put(areas, target, item, { ...now, x: now.x + to.x - d.from.x, y: now.y + to.y - d.from.y });
}

/** 눌러서 넣기 (끌지 않고) — 고른 영역, 없으면 자리가 있는 첫 영역. 자리가 없으면 null */
export function placeItem(areas: Area[], item: ModuleItem, size: { w: number; h: number }, minW: number, prefer?: string): Area[] | null {
  const order = [...areas].sort((a, b) => Number(b.id === prefer) - Number(a.id === prefer));
  for (const a of order) {
    const at = firstFit({ w: Math.min(size.w, a.at.w), h: size.h }, a.items.map((i) => i.at), boundsOf(a), minW);
    if (at) return areas.map((x) => (x === a ? { ...x, items: [...x.items, { ...item, at }] } : x));
  }
  return null;
}

/** 남은 자리에 영역 하나 더 */
export function placeArea(areas: Area[]): Area[] | null {
  const at = firstFit({ w: COLS, h: 4 }, areas.map((a) => a.at), PAGE_BOUNDS, 3 * FINE);
  return at && [...areas, newArea(at, `영역 ${areas.length + 1}`)];
}

/** 키보드 — 화살표로 옮기고 Shift + 화살표로 크기를 바꾼다. 못 옮기면 null */
export function nudge(areas: Area[], id: string, dx: number, dy: number, size: boolean, minW: number): Area[] | null {
  const from = { x: 6, y: 6 };
  const to = { x: 6 + dx, y: 6 + dy };
  const mode = size ? 'size' : 'move';
  if (areas.some((a) => a.id === id)) return planDrag(areas, { kind: 'area', mode, id, from }, to)?.areas ?? null;
  const home = areaOfItem(areas, id);
  const item = home?.items.find((i) => i.id === id);
  if (!home || !item) return null;
  const b = boundsOf(home);
  const at = size ? resizeRect(item.at, dx, dy, b, { w: minW, h: 1 }) : moveRect(item.at, dx, dy, b);
  return put(areas, home, item, toPage(home, at)).areas;
}
