/**
 * 격자 끌기 계산 — 편집 화면(Canvas)이 마우스 위치(칸)만 넘기면 놓일 자리와 결과를 돌려주는 순수 함수.
 * 영역 안의 칸은 페이지의 칸과 크기가 같다 — 계산은 모두 페이지 칸으로 하고, 저장할 때 영역 안 자리로 바꾼다.
 */
import { newArea } from '../model/defaults';
import { isDialog } from '../model/modules';
import { type Area, COLS, FINE, type ModuleItem, type Rect, ROWS } from '../model/types';
import { blockers, boundsOf, byPlace, contentMin, firstFit, fits, inside, makeRoom, moveRect, PAGE_BOUNDS, pushDown, rectOf, resizeRect, snapW, snapX } from './grid';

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
/** 가장 가까운 영역 — 창으로 뜨는 모듈은 영역 밖에 놓아도 여기에 든다 */
const nearArea = (areas: Area[], c: Cell) => {
  const far = ({ at: r }: Area) => Math.max(r.x - c.x, 0, c.x - (r.x + r.w - 1)) + Math.max(r.y - c.y, 0, c.y - (r.y + r.h - 1));
  return [...areas].sort((a, b) => far(a) - far(b))[0] as Area | undefined;
};
export const areaOfItem = (areas: Area[], id: string) => areas.find((a) => a.items.some((i) => i.id === id));
export const toPage = (a: Area, r: Rect): Rect => ({ ...r, x: a.at.x + r.x - 1, y: a.at.y + r.y - 1 });
const toArea = (a: Area, r: Rect): Rect => ({ ...r, x: r.x - a.at.x + 1, y: r.y - a.at.y + 1 });

const moveTo = <T extends { id: string; at: Rect }>(list: T[], to: Map<string, Rect>): T[] => list.map((x) => (to.has(x.id) && to.get(x.id) !== x.at ? { ...x, at: to.get(x.id)! } : x));

/**
 * 모듈을 영역 안 at 에 — 겹치는 모듈은 밀어낸다. 영역 안에서 안 되면(grow) 영역을 아래로 늘리고, 그 아래 영역도 민다. 안 되면 null
 */
function settleAt(areas: Area[], area: Area, item: ModuleItem, at: Rect, grow: boolean): Area[] | null {
  const items = area.items.filter((i) => i.id !== item.id);
  const solid = isDialog(item) ? [] : items.filter((i) => !isDialog(i));
  const done = (moved: Map<string, Rect>, sizes?: Map<string, Rect>) => {
    const next = areas.map((a) => {
      if (a.id === area.id) return { ...a, items: [...moveTo(items, moved), { ...item, at }] };
      return a.items.some((i) => i.id === item.id) ? { ...a, items: a.items.filter((i) => i.id !== item.id) } : a;
    });
    return sizes ? moveTo(next, sizes) : next;
  };
  const room = makeRoom(solid, at, boundsOf(area), true);
  if (room) return done(room);
  if (!grow || !inside(at, { cols: area.at.w, rows: ROWS })) return null;
  const moved = pushDown(solid, at);
  const h = Math.max(area.at.h, ...[at, ...moved.values()].map((r) => r.y + r.h - 1));
  const wide = { ...area.at, h };
  const sizes = pushDown(areas.filter((a) => a.id !== area.id), wide).set(area.id, wide);
  return [...sizes.values()].every((r) => inside(r, PAGE_BOUNDS)) ? done(moved, sizes) : null;
}
/** 영역을 at 에 — 겹치는 영역은 밀어낸다. 안 되면 null */
function setArea(areas: Area[], area: Area, at: Rect): Area[] | null {
  const room = makeRoom(areas.filter((a) => a !== area), at, PAGE_BOUNDS);
  return room && moveTo(areas, room.set(area.id, at));
}

/** 영역 안에 놓기 — 넘치면 영역 안으로 당기고, 영역보다 크면 줄인다 */
function put(areas: Area[], area: Area, item: ModuleItem, want: Rect, grow = true): Plan {
  const b = boundsOf(area);
  const at = moveRect({ ...toArea(area, want), w: Math.min(want.w, b.cols), h: Math.min(want.h, b.rows) }, 0, 0, b);
  const next = settleAt(areas, area, item, at, grow);
  // 위 영역이 늘어나 이 영역이 밀렸으면 밀린 자리로
  return { rect: toPage(next?.find((a) => a.id === area.id) ?? area, at), areas: next, id: item.id };
}

/** unit = 가로를 맞추는 단위 (칸 수).
 * 지금 칸에서 손을 떼면 어떻게 되는지. 놓을 곳이 없으면(목록에서 끌어와 영역 밖) null */
export function planDrag(areas: Area[], d: Drag, to: Cell, unit = 1): Plan | null {
  if (d.kind === 'draw') {
    // 닿은 단위 칸을 모두 덮는다
    const [lo, hi] = [Math.min(d.from.x, to.x), Math.max(d.from.x, to.x)];
    const drawn = rectOf({ x: Math.floor((lo - 1) / unit) * unit + 1, y: d.from.y }, { x: Math.ceil(hi / unit) * unit, y: to.y }, PAGE_BOUNDS);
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
    const at = d.mode === 'move' ? moveRect(snapX({ ...area.at, x: area.at.x + to.x - d.from.x }, unit), 0, to.y - d.from.y, PAGE_BOUNDS) : snapW(resizeRect(area.at, to.x - d.from.x, to.y - d.from.y, PAGE_BOUNDS, contentMin(area)), unit, contentMin(area).w);
    return { rect: at, areas: setArea(areas, area, at), id: area.id };
  }
  if (d.kind === 'new') {
    const area = areaAt(areas, to) ?? (isDialog(d.item) ? nearArea(areas, to) : undefined);
    if (!area) return null;
    // 마우스가 모듈의 왼쪽 위 칸. 끌어온 크기가 들어가지 않으면 그 자리에서 들어갈 크기를 찾는다
    const want = snapX({ ...to, ...d.size }, unit);
    const plan = put(areas, area, d.item, want, false);
    if (plan.areas) return plan;
    const free = firstFit({ w: Math.min(d.size.w, area.at.w), h: d.size.h }, blockers(area.items, d.item), boundsOf(area), d.minW);
    return free ? put(areas, area, d.item, toPage(area, free)) : put(areas, area, d.item, want);
  }
  const home = areaOfItem(areas, d.id);
  const item = home?.items.find((i) => i.id === d.id);
  if (!home || !item) return null;
  if (d.mode === 'size') {
    const at = resizeRect(item.at, to.x - d.from.x, to.y - d.from.y, boundsOf(home), { w: d.minW, h: 1 });
    return put(areas, home, item, snapW(toPage(home, at), unit, d.minW));
  }
  const target = areaAt(areas, to) ?? home;
  const now = toPage(home, item.at);
  return put(areas, target, item, snapX({ ...now, x: now.x + to.x - d.from.x, y: now.y + to.y - d.from.y }, unit));
}

/** 눌러서 넣기 (끌지 않고) — 고른 영역, 없으면 자리가 있는 첫 영역. 자리가 없으면 null */
export function placeItem(areas: Area[], item: ModuleItem, size: { w: number; h: number }, minW: number, prefer?: string): Area[] | null {
  const order = [...areas].sort((a, b) => Number(b.id === prefer) - Number(a.id === prefer));
  for (const a of order) {
    const want = { w: Math.min(size.w, a.at.w), h: size.h };
    // 창으로 뜨는 것은 빈자리가 없으면 겹쳐 놓는다 — 창끼리는 서로 가리지 않게
    const at = isDialog(item) ? (firstFit(want, a.items.map((i) => i.at), boundsOf(a), minW) ?? firstFit(want, a.items.filter(isDialog).map((i) => i.at), boundsOf(a), minW) ?? { x: 1, y: 1, w: want.w, h: 1 }) : firstFit(want, blockers(a.items, item), boundsOf(a), minW);
    if (at) return areas.map((x) => (x === a ? { ...x, items: [...x.items, { ...item, at }] } : x));
  }
  return null;
}

/** 빈자리가 없을 때 — 고른 영역(없으면 마지막 영역)을 아래로 늘려 맨 밑에 놓는다. 48줄을 넘으면 null */
export function appendItem(areas: Area[], item: ModuleItem, size: { w: number; h: number }, prefer?: string): Area[] | null {
  const area = areas.find((a) => a.id === prefer) ?? byPlace(areas).at(-1);
  if (!area) return null;
  const y = Math.max(0, ...area.items.filter((i) => !isDialog(i)).map((i) => i.at.y + i.at.h - 1)) + 1;
  return settleAt(areas, area, item, { x: 1, y, w: Math.min(size.w, area.at.w), h: size.h }, true);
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

/** 숫자로 적은 자리 — 영역은 페이지 칸, 모듈은 영역 안 칸. 놓을 수 없으면 null */
export function setRect(areas: Area[], id: string, at: Rect): Area[] | null {
  const area = areas.find((a) => a.id === id);
  if (area) {
    const min = contentMin(area);
    return at.w >= min.w && at.h >= min.h ? setArea(areas, area, at) : null;
  }
  const home = areaOfItem(areas, id);
  const item = home?.items.find((i) => i.id === id);
  return home && item ? settleAt(areas, home, item, at, true) : null;
}

/** 자리를 새로 차지하게 된 모듈 — 겹치면 빈자리로 옮긴다 (자리가 없으면 그대로 두고 검사가 알린다) */
export function settle(areas: Area[], id: string, minW: number): Area[] {
  const home = areaOfItem(areas, id);
  const item = home?.items.find((i) => i.id === id);
  if (!home || !item || fits(item.at, blockers(home.items, item), boundsOf(home))) return areas;
  const rest = areas.map((a) => (a === home ? { ...a, items: a.items.filter((i) => i !== item) } : a));
  return placeItem(rest, item, item.at, minW, home.id) ?? areas;
}

/** 편집 화면에 보일 줄 수 — 정하지 않으면 내용 아래로 여섯 줄 여유 (적어도 20줄). 내용보다 적게는 줄지 않는다 */
export function shownRows(p: { areas: Area[]; rows?: number }): number {
  const end = Math.max(0, ...p.areas.map((a) => a.at.y + a.at.h - 1));
  return Math.min(Math.max(p.rows ?? Math.max(20, end + 6), end, 4), ROWS);
}
