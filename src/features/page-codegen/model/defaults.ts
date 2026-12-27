import { analyzeScreen, type ApiInput, type ComponentInput, screenInputOf } from '@/entities/api';
import { baseOf, candidates, createsFor, linkTo, slotReason } from '../lib/plan';
import type { PageInput, PageSettings, Slot } from './types';

export const defaultPageInput = (): PageInput => ({ main: null, detail: null, form: null, edit: null, remove: null, base: '', titles: { main: '', detail: '', form: '', edit: '', remove: '' }, afterSave: 'list', afterEdit: 'detail', detailAs: 'page', withScreens: true });
export const defaultPageSettings = (): PageSettings => ({ sharedUiPath: '@/shared/ui/sharedUI' });

/** 설명 → 페이지 제목 — "상품 목록 조회" → "상품 목록" */
export const titleOf = (screen: ComponentInput) => (screen.description.trim() || screen.name).replace(/\s*(조회|검색|API)$/i, '');

/** 화면 하나를 자리에 넣는다 (null = 비움) — 제목, 첫 화면이면 주소도 따라간다 */
export function putScreen(v: PageInput, slot: Slot, screen: ComponentInput | null): PageInput {
  const next: PageInput = { ...v, [slot]: screen, titles: { ...v.titles, [slot]: screen ? titleOf(screen) : '' } };
  const first = next.main ?? next.form ?? next.detail ?? next.edit;
  if (slot === 'main' || !v.base.trim()) next.base = first?.api ? baseOf(first.api) : next.base;
  return next;
}

/** 첫 화면에 이어질 상세 · 등록 · 수정 · 삭제를 쌓인 API 에서 찾아 채운다 — 상세는 행에서 넘기는 값이 맞는 것, 등록은 같은 도메인의 POST, 수정 · 삭제는 상세와 주소가 같은 것 */
export function pageFromMain(api: ApiInput, stack: ApiInput[], screenOf = (a: ApiInput) => screenInputOf(a, stack)): PageInput {
  const main = screenOf(api);
  let v = putScreen(defaultPageInput(), 'main', main);
  const link = analyzeScreen(api, stack).detail;
  const detail = link && stack.find((a) => a.fnName === link.fnName && a.purpose === 'query');
  if (detail) {
    const s = screenOf(detail);
    if (!slotReason('detail', s)) v = putScreen(v, 'detail', s);
  }
  const form = createsFor(api, stack).map(screenOf).find((s) => !slotReason('form', { ...s, openForm: true })); // "처음부터 열기" 만 꺼졌으면 넣고 이유를 보인다
  if (form) v = putScreen(v, 'form', form);
  // 수정 · 삭제는 상세가 있을 때만 저절로 채운다 (버튼을 놓을 곳)
  if (v.detail) for (const slot of ['edit', 'remove'] as const) v = putBest(v, slot, stack, screenOf);
  return v;
}

function putBest(v: PageInput, slot: 'edit' | 'remove', stack: ApiInput[], screenOf: (a: ApiInput) => ComponentInput): PageInput {
  const best = candidates(slot, v, stack, screenOf).find((c) => c.best);
  return best ? putScreen(v, slot, screenOf(best.api)) : v;
}

/** 다른 단계에서 들고 온 API → 페이지 — 상세 · 등록이면 그 짝이 되는 목록을 첫 화면으로 */
export function pageFromAny(api: ApiInput, stack: ApiInput[]): PageInput | null {
  const of = (a: ApiInput) => screenInputOf(a, stack);
  const usable = (slot: Slot, a: ApiInput) => !slotReason(slot, of(a));
  if (usable('main', api)) return pageFromMain(api, stack);
  const slot = analyzeScreen(api).kind === 'form' ? (['form', 'edit', 'remove'] as const).find((s) => usable(s, api)) : usable('detail', api) ? 'detail' : undefined;
  const lists = stack.filter((a) => a.purpose === 'query' && analyzeScreen(a).kind === 'list' && usable('main', a));
  // 수정 · 삭제는 그 항목의 상세로 이어지는 목록 — 그 묶음에 이미 들어 있으면 그대로
  if (slot === 'edit' || slot === 'remove') {
    for (const list of lists) {
      const v = pageFromMain(list, stack);
      const hit = candidates(slot, v, stack, of).find((c) => c.api === api && !c.disabled);
      if (!hit) continue;
      const next = putScreen(v, slot, of(api));
      const main = !v.detail && next.edit?.source ? linkTo(v.main!, next.edit.source) : null;
      return main ? { ...next, main } : next;
    }
    return slot === 'edit' ? putScreen(defaultPageInput(), slot, of(api)) : null;
  }
  const pair = lists.find((a) => analyzeScreen(a, stack).detail?.fnName === api.fnName) ?? lists.find((a) => a.domain === api.domain);
  if (!slot) return pair ? pageFromMain(pair, stack) : null;
  return putScreen(pair ? pageFromMain(pair, stack) : defaultPageInput(), slot, of(api));
}
