/** 입력 고치기 — 편집 화면이 쓰는 순수 함수 (페이지 · 메뉴 · 영역 · 모듈) */
import { type ApiInput, apiItemKey } from '@/entities/api';
import { allItems } from '../lib/env';
import { uid } from './defaults';
import { type Area, COLS, type MenuNode, type ModuleInput, type ModuleItem, type Rect, type SitePage } from './types';

export const patchPage = (v: ModuleInput, id: string, next: Partial<SitePage>): ModuleInput => ({ ...v, pages: v.pages.map((p) => (p.id === id ? { ...p, ...next } : p)) });

/** 12칸이던 때 저장한 페이지의 자리를 지금 칸 수로 — 보이는 자리는 그대로다 */
export function fixGrid(v: ModuleInput): ModuleInput {
  if (v.pages.every((p) => p.cols === COLS)) return v;
  return {
    ...v,
    pages: v.pages.map((p) => {
      const k = COLS / (p.cols ?? 12);
      const wide = (r: Rect): Rect => ({ ...r, x: (r.x - 1) * k + 1, w: r.w * k });
      return { ...p, cols: COLS, areas: p.areas.map((a) => ({ ...a, at: wide(a.at), items: a.items.map((i) => ({ ...i, at: wide(i.at) })) })) };
    }),
  };
}

/** 모듈 하나하나 고치기 — 내용 탭 안까지 */
export const mapItems = (items: ModuleItem[], fn: (i: ModuleItem) => ModuleItem): ModuleItem[] =>
  items.map((i) => {
    const next = fn(i);
    return next.tabs ? { ...next, tabs: next.tabs.map((t) => ({ ...t, items: mapItems(t.items, fn) })) } : next;
  });
/** 복사 — 탭 안의 모듈까지 새 id 로 (같은 id 면 하나를 고칠 때 둘 다 바뀐다) */
export const cloneItem = (m: ModuleItem): ModuleItem => ({ ...structuredClone(m), id: uid('i'), ...(m.tabs ? { tabs: m.tabs.map((t) => ({ ...t, id: uid('t'), items: t.items.map(cloneItem) })) } : {}) });
export const mapAreas = (p: SitePage, fn: (i: ModuleItem) => ModuleItem): Area[] => p.areas.map((a) => ({ ...a, items: mapItems(a.items, fn) }));

/** 페이지 지우기 — 그 페이지로 가던 메뉴 · 링크 · 버튼도 함께 정리한다 (하위 메뉴가 남으면 첫 하위 페이지로) */
export function removePage(v: ModuleInput, id: string): ModuleInput {
  const menu = (list: MenuNode[]): MenuNode[] =>
    list.flatMap((m) => {
      const children = menu(m.children);
      if (m.page !== id) return [{ ...m, children }];
      return children.length ? [{ ...m, page: children[0].page, children }] : [];
    });
  const f = v.frame;
  const keep = <T extends { page: string }>(list: T[]) => list.filter((l) => l.page !== id);
  const clean = (i: ModuleItem): ModuleItem => ({
    ...i,
    after: i.after.go === 'page' && i.after.to === id ? { go: 'none', to: '' } : i.after,
    content: i.content.map((c) => (c.page === id ? { ...c, page: '' } : c)),
    options: Object.fromEntries(Object.entries(i.options).map(([k, x]) => [k, x === id ? '' : x])),
  });
  return {
    ...v,
    pages: v.pages.filter((p) => p.id !== id).map((p) => ({ ...p, areas: mapAreas(p, clean) })),
    frame: {
      ...f,
      menu: menu(f.menu),
      header: { ...f.header, login: f.header.login === id ? '' : f.header.login },
      footer: { ...f.footer, groups: f.footer.groups.map((g) => ({ ...g, links: keep(g.links) })) },
      bottom: { mobile: keep(f.bottom.mobile), pc: keep(f.bottom.pc) },
      strip: { ...f.strip, page: f.strip.page === id ? '' : f.strip.page },
    },
  };
}

/** 어느 모듈도 가리키지 않는 API 를 뺀다 */
export function pruneApis(v: ModuleInput): ModuleInput {
  const used = new Set(v.pages.flatMap((p) => allItems(p.areas.flatMap((a) => a.items))).flatMap((i) => [...Object.values(i.apis), ...(i.steps ?? []).map((s) => s.api)]));
  const apis = Object.fromEntries(Object.entries(v.apis).filter(([k]) => used.has(k)));
  return Object.keys(apis).length === Object.keys(v.apis).length ? v : { ...v, apis };
}

/** 쌓은 API 가 바뀌었으면 사이트의 것도 그 값으로 (예시처럼 쌓기 목록에 없는 것은 그대로) */
export function freshApis(v: ModuleInput, stack: ApiInput[]): ModuleInput {
  const now = new Map(stack.map((a) => [apiItemKey(a), a]));
  const apis = Object.fromEntries(Object.entries(v.apis).map(([k, a]) => [k, now.get(k) ?? a]));
  return JSON.stringify(apis) === JSON.stringify(v.apis) ? v : { ...v, apis };
}

/** 목록에서 한 칸 옮기기 */
export function moved<T>(list: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
export const replaced = <T,>(list: T[], i: number, x: T): T[] => list.map((o, j) => (j === i ? x : o));
export const without = <T,>(list: T[], i: number): T[] => list.filter((_, j) => j !== i);

/** 겹치지 않는 새 주소 — /page-2 · /page-3 */
export function freeUrl(pages: SitePage[]): string {
  let n = pages.length + 1;
  while (pages.some((p) => p.url === `/page-${n}`)) n++;
  return `/page-${n}`;
}
