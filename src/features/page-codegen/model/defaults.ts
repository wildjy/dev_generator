import { analyzeScreen, type ApiInput, apiItemKey, type ComponentInput, isLoginApi, screenInputOf } from '@/entities/api';
import { stripOrigin } from '@/shared/lib/url';
import { slotReason } from '../lib/plan';
import type { PageInput, PageSettings, Slot } from './types';

export const defaultPageInput = (): PageInput => ({ main: null, detail: null, form: null, base: '', titles: { main: '', detail: '', form: '' }, afterSave: 'list' });
export const defaultPageSettings = (): PageSettings => ({ sharedUiPath: '@/shared/ui/sharedUI' });

/** API 주소 → 페이지 주소 — GET /api/v1/admin/orders?page=… → /admin/orders (api · v1 · 경로 값은 뺀다) */
export function baseOf(api: ApiInput): string {
  const path = stripOrigin(api.url.replace(/^[A-Z]+\s+/, '')).split(/[?#]/)[0];
  const segs = path.split('/').filter((s) => s && !/^(api|v\d+)$/i.test(s) && !/[{}:]/.test(s));
  return `/${segs.map((s) => s.replace(/[^\w-]/g, '')).filter(Boolean).join('/')}`;
}

/** 설명 → 페이지 제목 — "상품 목록 조회" → "상품 목록" */
export const titleOf = (screen: ComponentInput) => (screen.description.trim() || screen.name).replace(/\s*(조회|검색|API)$/i, '');

/** 화면 하나를 자리에 넣는다 (null = 비움) — 제목, 첫 화면이면 주소도 따라간다 */
export function putScreen(v: PageInput, slot: Slot, screen: ComponentInput | null): PageInput {
  const next: PageInput = { ...v, [slot]: screen, titles: { ...v.titles, [slot]: screen ? titleOf(screen) : '' } };
  const first = next.main ?? next.form ?? next.detail;
  if (slot === 'main' || !v.base.trim()) next.base = first?.api ? baseOf(first.api) : next.base;
  return next;
}

/** 등록 API 로 볼 이름 */
const CREATE = /^(create|add|register|insert|save|write|post|upload)/i;

/** 첫 화면에 이어질 상세 · 등록을 쌓인 API 에서 찾아 채운다 — 상세는 행에서 넘기는 값이 맞는 것, 등록은 같은 도메인의 POST */
export function pageFromMain(api: ApiInput, stack: ApiInput[], screenOf = (a: ApiInput) => screenInputOf(a, stack)): PageInput {
  const main = screenOf(api);
  let v = putScreen(defaultPageInput(), 'main', main);
  const link = analyzeScreen(api, stack).detail;
  const detail = link && stack.find((a) => a.fnName === link.fnName && a.purpose === 'query');
  if (detail) {
    const s = screenOf(detail);
    if (!slotReason('detail', s)) v = putScreen(v, 'detail', s);
  }
  const creates = stack.filter((a) => a.method === 'POST' && a.purpose === 'mutation' && a.domain === api.domain && CREATE.test(a.fnName) && !isLoginApi(a));
  // 같은 주소로 보내는 등록을 먼저 (GET /products · POST /products)
  const form = [...creates].sort((a, b) => Number(baseOf(b) === baseOf(api)) - Number(baseOf(a) === baseOf(api))).map(screenOf).find((s) => !slotReason('form', { ...s, openForm: true })); // "처음부터 열기" 만 꺼졌으면 넣고 이유를 보인다
  return form ? putScreen(v, 'form', form) : v;
}

/** 다른 단계에서 들고 온 API → 페이지 — 상세 · 등록이면 그 짝이 되는 목록을 첫 화면으로 */
export function pageFromAny(api: ApiInput, stack: ApiInput[]): PageInput | null {
  const usable = (slot: Slot, a: ApiInput) => !slotReason(slot, screenInputOf(a, stack));
  if (usable('main', api)) return pageFromMain(api, stack);
  const slot: Slot = analyzeScreen(api).kind === 'form' ? 'form' : 'detail';
  const lists = stack.filter((a) => a.purpose === 'query' && analyzeScreen(a).kind === 'list' && usable('main', a));
  const pair = lists.find((a) => analyzeScreen(a, stack).detail?.fnName === api.fnName) ?? lists.find((a) => a.domain === api.domain);
  if (!usable(slot, api)) return pair ? pageFromMain(pair, stack) : null;
  return putScreen(pair ? pageFromMain(pair, stack) : defaultPageInput(), slot, screenInputOf(api, stack));
}

export const sameApi = (a: ApiInput | null | undefined, b: ApiInput | null | undefined) => !!a && !!b && apiItemKey(a) === apiItemKey(b);
