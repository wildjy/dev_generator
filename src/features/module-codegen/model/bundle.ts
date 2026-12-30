/** 페이지 묶음 — 목록 API 하나로 목록 · 상세 · 등록 · 수정 페이지를 한 번에 만들고 서로 잇는다 (게시판) */
import { analyzeScreen, type ApiInput, apiItemKey, baseOf, createsFor, isEditApi, isRemoveApi, linkedSource, sameItem } from '@/entities/api';
import { itemKeys, rowLink } from '../lib/bind';
import { menuNode, newArea, newPage, twelfth } from './defaults';
import { newItem } from './modules';
import { linkBottom } from './edit';
import { withScreen } from './tuned';
import type { ModuleInput, ModuleItem, SitePage } from './types';

export interface Bundle {
  list: ApiInput;
  detail: ApiInput | null;
  create: ApiInput | null;
  edit: ApiInput | null;
  remove: ApiInput | null;
}

/** 이 목록과 짝이 되는 API 들 */
export function bundleOf(list: ApiInput, stack: ApiInput[]): Bundle | null {
  if (analyzeScreen(list).kind !== 'list' || itemKeys(list).length) return null;
  const one = (a: ApiInput) => itemKeys(a).length === 1;
  const mine = stack.filter((a) => a.domain === list.domain);
  const detail = mine.find((a) => a.purpose === 'query' && one(a) && analyzeScreen(a).kind === 'detail' && baseOf(a) === baseOf(list) && !!rowLink(list, a, itemKeys(a)[0].key)) ?? null;
  const same = (a: ApiInput) => !!detail && one(a) && sameItem(detail, a);
  return {
    list,
    detail,
    create: createsFor(list, mine).find((a) => !itemKeys(a).length) ?? null,
    edit: mine.find((a) => isEditApi(a) && !isRemoveApi(a) && same(a) && !!linkedSource(a, [detail!])) ?? null,
    remove: mine.find((a) => isRemoveApi(a) && same(a)) ?? null,
  };
}

/** 주소가 겹치면 번호를 붙인다 */
const freeBase = (base: string, pages: SitePage[]) => {
  for (let n = 1; ; n++) {
    const b = n === 1 ? base : `${base}-${n}`;
    if (!pages.some((p) => p.url === b || p.url.startsWith(`${b}/`))) return b;
  }
};

export function addBundle(v: ModuleInput, b: Bundle, title: string): { value: ModuleInput; first: string } {
  const base = freeBase(baseOf(b.list) === '/' ? '/board' : baseOf(b.list), v.pages);
  const key = b.detail ? itemKeys(b.detail)[0].key : 'id';
  const apis = { ...v.apis };
  const use = (a: ApiInput) => {
    apis[apiItemKey(a)] = a;
    return apiItemKey(a);
  };
  const full = (item: ModuleItem): SitePage['areas'] => [{ ...newArea(twelfth(1, 1, 12, item.at.h)), items: [item] }];
  const at = (h: number) => twelfth(1, 1, 12, h);
  const pages = {
    list: newPage(base, title),
    detail: b.detail && newPage(`${base}/[${key}]`, `${title} 상세`),
    create: b.create && newPage(`${base}/new`, `${title} 등록`),
    edit: b.edit && newPage(`${base}/[${key}]/edit`, `${title} 수정`),
  };
  const id = (p: SitePage | null) => p?.id ?? '';
  const go = (p: SitePage | null): ModuleItem['after'] => (p ? { go: 'page', to: p.id } : { go: 'none', to: '' });
  pages.list.areas = full(withScreen(newItem('list', { at: at(8), apis: { main: use(b.list) }, options: { newPage: id(pages.create) }, after: go(pages.detail) }), b.list));
  if (pages.detail) pages.detail.areas = full(withScreen(newItem('detail', { at: at(8), apis: { main: use(b.detail!), ...(b.remove ? { remove: use(b.remove) } : {}) }, options: { listPage: pages.list.id, editPage: id(pages.edit) } }), b.detail!));
  if (pages.create) pages.create.areas = full(withScreen(newItem('form', { at: at(8), apis: { main: use(b.create!) }, options: { listPage: pages.list.id }, after: go(pages.list) }), b.create!));
  if (pages.edit) pages.edit.areas = full(withScreen(newItem('form', { at: at(8), apis: { main: use(b.edit!), source: use(b.detail!) }, options: { listPage: '' }, after: go(pages.detail) }), b.edit!));
  const made = [pages.list, pages.create, pages.detail, pages.edit].filter((p): p is SitePage => !!p);
  const value: ModuleInput = { ...v, apis, pages: [...v.pages, ...made], frame: { ...v.frame, menu: [...v.frame.menu, menuNode(title, pages.list.id)] } };
  return { value: linkBottom(value, pages.list.id), first: pages.list.id };
}
