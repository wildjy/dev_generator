/** 입력 고치기 — 편집 화면이 쓰는 순수 함수 (페이지 · 메뉴 · 영역 · 모듈) */
import { type ApiInput, apiItemKey } from '@/entities/api';
import { allItems } from '../lib/env';
import { paramOf } from '../lib/ctx';
import { bottomLink, LAYOUTS, menuNode, uid } from './defaults';
import { type Area, COLS, type FrameIcon, type MenuNode, type ModuleInput, type ModuleItem, type Rect, ROWS, type SitePage } from './types';
import type { BottomLink, FloatMenu, StripItem, SiteFrame } from './types';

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

/** 시작 틀 켜기 · 끄기 — 켜면 지금 레이아웃 아래에 이어 붙이고, 끄면 그 틀의 영역을 빼고 아래 것을 끌어 올린다. 못 하면 이유 */
export function toggleLayout(areas: Area[], id: string): { areas: Area[] } | { why: string } {
  const mine = areas.filter((a) => a.layout === id);
  const end = (list: Area[]) => Math.max(0, ...list.map((a) => a.at.y + a.at.h - 1));
  if (!mine.length) {
    const add = LAYOUTS.find((l) => l.id === id)!.areas();
    const from = end(areas);
    if (from + end(add) > ROWS) return { why: '아래에 틀을 이어 붙일 자리가 없습니다. 영역의 높이를 줄여 주세요.' };
    return { areas: [...areas, ...add.map((a) => ({ ...a, at: { ...a.at, y: a.at.y + from } }))] };
  }
  if (mine.some((a) => a.items.length)) return { why: '이 틀의 영역에 모듈이 있어 뺄 수 없습니다. 모듈을 옮기거나 지운 뒤 다시 누르세요.' };
  let rest = areas.filter((a) => a.layout !== id);
  // 비게 된 줄만 당긴다 — 원래 비워 둔 줄은 그대로
  for (let y = end(mine); y >= 1; y--) {
    const on = (list: Area[]) => list.some((a) => a.at.y <= y && y < a.at.y + a.at.h);
    if (on(mine) && !on(rest)) rest = rest.map((a) => (a.at.y > y ? { ...a, at: { ...a.at, y: a.at.y - 1 } } : a));
  }
  return { areas: rest };
}

/** 하단 메뉴 켜기 · 끄기 — 처음 켤 때는 메뉴(없으면 페이지)의 앞 네 개로 채운다. 끄면 적어 둔 것은 남는다 */
/** 하단 메뉴에 놓는 바로 가기 수 — 너비마다. 더 많으면 휴대폰에서 누르기 어렵다 */
export const BOTTOM_MAX = 5;
export function toggleBottom(v: ModuleInput, on: boolean): ModuleInput {
  const b = v.frame.bottom;
  const empty = on && !b.mobile.length && !b.pc.length;
  return { ...v, frame: { ...v.frame, bottom: { ...b, on, ...(empty ? { mobile: quickLinks(v, BOTTOM_MAX), pc: quickLinks(v, BOTTOM_MAX) } : {}) } } };
}
/** 플로팅 버튼 켜고 끄기 — 비어 있으면 메뉴의 앞 셋으로 채운다 */
export function toggleFloat(v: ModuleInput, on: boolean): ModuleInput {
  const old: FloatMenu = v.frame.float ?? { on, side: 'right', expand: false, title: '빠른 메뉴', links: [] };
  return { ...v, frame: { ...v.frame, float: { ...old, on, links: on && !old.links.length ? quickLinks(v, 3) : old.links } } };
}
/** 띠 공지 바꾸기 — 다 지우면 끈다 */
export function withStrips(f: SiteFrame, list: StripItem[]): SiteFrame {
  const [first, ...more] = list;
  return { ...f, strip: { ...f.strip, on: f.strip.on && !!first, text: first?.text ?? '', page: first?.page ?? '', place: first?.place, more } };
}
const QUICK_ICONS: FrameIcon[] = ['home', 'list', 'bell', 'user', 'chat'];
/** 메뉴(없으면 페이지)의 앞 몇 개를 바로 가기로 */
function quickLinks(v: ModuleInput, n: number): BottomLink[] {
  const open = v.pages.filter((p) => !paramOf(p.url));
  const menu = v.frame.menu.filter((m) => m.label.trim() && open.some((p) => p.id === m.page));
  const from = menu.length ? menu.map((m) => ({ label: m.label, page: m.page })) : open.map((p) => ({ label: p.title.trim() || p.url, page: p.id }));
  return from.slice(0, n).map((x, i) => bottomLink(x.label, x.page, QUICK_ICONS[i]));
}

/** 다른 사이트에서도 쓸 수 있게 — 이 사이트의 페이지로 가는 것을 비운다 */
export const unlinked = (m: ModuleItem): ModuleItem => ({ ...structuredClone(m), after: { go: 'none', to: '' }, content: m.content.map((c) => ({ ...c, page: '' })), options: Object.fromEntries(Object.entries(m.options).filter(([k]) => !/Page$/.test(k))) });

/** 메뉴에서 이 페이지를 뺀다 — 하위 메뉴가 남으면 첫 하위 페이지로 */
const dropFromMenu = (list: MenuNode[], id: string): MenuNode[] =>
  list.flatMap((m) => {
    const children = dropFromMenu(m.children, id);
    if (m.page !== id) return [{ ...m, children }];
    return children.length ? [{ ...m, page: children[0].page, children }] : [];
  });
export const inMenu = (list: MenuNode[], id: string): boolean => list.some((m) => m.page === id || inMenu(m.children, id));
/** 메뉴에 넣기 · 빼기 — 이미 있으면 그대로. 주소 값이 필요한 상세 페이지는 바로 갈 수 없어 넣지 않는다 */
export function setInMenu(v: ModuleInput, id: string, on: boolean): ModuleInput {
  const p = v.pages.find((x) => x.id === id);
  if (!p || on === inMenu(v.frame.menu, id) || (on && paramOf(p.url))) return v;
  const menu = on ? [...v.frame.menu, menuNode(p.title.trim() || p.url, id)] : dropFromMenu(v.frame.menu, id);
  return { ...v, frame: { ...v.frame, menu } };
}
export const inBottom = (v: ModuleInput, id: string): boolean => [...v.frame.bottom.mobile, ...v.frame.bottom.pc].some((l) => l.page === id);
/**
 * 하단 메뉴에 넣기 · 빼기 — 모바일 · PC 함께, 너비마다 BOTTOM_MAX 개까지. 자리가 없으면 그대로 돌려준다.
 * 한쪽만 쓰는 사이트(다른 쪽을 일부러 비움)는 쓰는 쪽에만 넣는다.
 */
export function setInBottom(v: ModuleInput, id: string, on: boolean): ModuleInput {
  const b = v.frame.bottom;
  const p = v.pages.find((x) => x.id === id);
  if (!p || (on ? !!paramOf(p.url) : !inBottom(v, id))) return v;
  const none = !b.mobile.length && !b.pc.length;
  const put = (list: BottomLink[]): BottomLink[] => {
    if (!on) return list.filter((l) => l.page !== id);
    if ((!list.length && !none) || list.length >= BOTTOM_MAX || list.some((l) => l.page === id)) return list;
    return [...list, bottomLink(p.title.trim() || p.url, id, QUICK_ICONS.find((i) => !list.some((l) => l.icon === i)) ?? 'list')];
  };
  const [mobile, pc] = [put(b.mobile), put(b.pc)];
  return mobile === b.mobile && pc === b.pc ? v : { ...v, frame: { ...v.frame, bottom: { ...b, mobile, pc } } };
}
/** 새 페이지를 하단 메뉴에도 — 쓰지 않는 사이트 · "새 페이지를 저절로 넣기" 를 끈 사이트는 그대로 (켤 때 메뉴로 채운다) */
export const linkBottom = (v: ModuleInput, id: string): ModuleInput => {
  const b = v.frame.bottom;
  return b.auto === false || (!b.on && !b.mobile.length && !b.pc.length) ? v : setInBottom(v, id, true);
};
/** 페이지 더하기 — 사이트 메뉴 · 하단 메뉴에도 함께 넣는다 */
export const addPage = (v: ModuleInput, p: SitePage): ModuleInput => linkBottom(setInMenu({ ...v, pages: [...v.pages, p] }, p.id, true), p.id);
/** 메뉴 한 줄의 갈 페이지 바꾸기 — 전 페이지의 제목을 그대로 쓰던 이름(또는 빈 이름)은 새 페이지 제목으로 */
export function pickPage<T extends { label: string; page: string }>(pages: SitePage[], l: T, id: string): T {
  const name = (x: string) => {
    const p = pages.find((q) => q.id === x);
    return p ? p.title.trim() || p.url : '';
  };
  return { ...l, page: id, label: !l.label.trim() || l.label === name(l.page) ? name(id) : l.label };
}
/** 제목 바꾸기 — 제목과 같은 글자를 쓰던 메뉴 · 푸터 · 하단 메뉴도 따라간다 (따로 고친 이름은 그대로) */
export function renamePage(v: ModuleInput, id: string, title: string): ModuleInput {
  const old = v.pages.find((p) => p.id === id);
  if (!old) return v;
  const [from, to] = [old, { ...old, title }].map((p) => p.title.trim() || p.url);
  const link = <T extends { label: string; page: string }>(l: T): T => (l.page === id && l.label === from ? { ...l, label: to } : l);
  const menu = (list: MenuNode[]): MenuNode[] => list.map((m) => ({ ...link(m), children: menu(m.children) }));
  const f = v.frame;
  return { ...patchPage(v, id, { title }), frame: { ...f, menu: menu(f.menu), ...(f.float && { float: { ...f.float, links: f.float.links.map(link) } }), footer: { ...f.footer, groups: f.footer.groups.map((g) => ({ ...g, links: g.links.map(link) })) }, bottom: { ...f.bottom, mobile: f.bottom.mobile.map(link), pc: f.bottom.pc.map(link) } } };
}
/** 주소 바꾸기 — 상세(주소 값) 페이지가 되면 사이트 메뉴 · 하단 메뉴에서 빼고, 보통 주소로 돌아오면 다시 넣는다 */
export function movePage(v: ModuleInput, id: string, url: string): ModuleInput {
  const was = !!paramOf(v.pages.find((p) => p.id === id)?.url ?? '');
  const next = patchPage(v, id, { url });
  if (was === !!paramOf(url)) return next;
  const menu = setInMenu(next, id, was);
  return was ? linkBottom(menu, id) : setInBottom(menu, id, false);
}

/** 페이지 지우기 — 그 페이지로 가던 메뉴 · 링크 · 버튼도 함께 정리한다 (하위 메뉴가 남으면 첫 하위 페이지로) */
export function removePage(v: ModuleInput, id: string): ModuleInput {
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
      menu: dropFromMenu(f.menu, id),
      header: { ...f.header, login: f.header.login === id ? '' : f.header.login },
      footer: { ...f.footer, groups: f.footer.groups.map((g) => ({ ...g, links: keep(g.links) })) },
      bottom: { ...f.bottom, mobile: keep(f.bottom.mobile), pc: keep(f.bottom.pc) },
      strip: { ...f.strip, page: f.strip.page === id ? '' : f.strip.page, ...(f.strip.more && { more: f.strip.more.map((s) => (s.page === id ? { ...s, page: '' } : s)) }) },
      ...(f.float && { float: { ...f.float, links: f.float.links.filter((l) => l.href?.trim() || l.page !== id) } }),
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
