/** 어떤 화면을 어느 자리에 놓을 수 있는지 · 화면끼리 이어지는지 (입력 화면 · 검증 · 생성이 같이 쓴다) */
import { analyzeScreen, type ApiInput, baseOf, type ComponentInput, createsFor, detailParam, itemPath, linkTo, sameItem, screenCall, slotFix, slotReason } from '@/entities/api';
import { stripOrigin } from '@/shared/lib/url';
import type { PageInput, Slot } from '../model/types';

// 화면 하나만 보고 정하는 규칙은 entities/api 에 (모듈 조립과 같이 쓴다)
export { baseOf, createsFor, detailParam, linkTo, sameApi, slotFix, slotReason, targetOf } from '@/entities/api';

/** 행을 누르면 열 화면의 상세 조회 — 상세, 상세를 고르지 않았으면 수정 화면이 지금 값을 읽는 조회 */
const rowTarget = (v: PageInput): ApiInput | null => v.detail?.api ?? v.edit?.source ?? null;

/** 목록의 행을 누르면 고른 상세(상세가 없으면 수정)로 가는지 — 안 되면 이유 */
export function linkState(v: PageInput): { on: boolean; why?: string } {
  const to = rowTarget(v);
  if (!v.main?.api || !to) return { on: false };
  const { select, a } = screenCall(v.main, 3);
  if (a.kind !== 'list') return { on: false, why: '첫 화면이 목록이 아니라 누를 행이 없습니다.' };
  if (!select) return { on: false, why: v.main.detail && !v.main.linkDetail ? '3단계 목록의 "행을 누르면 상세로" 가 꺼져 있습니다.' : '목록이 넘기는 값(onSelect)이 없습니다 — 1단계에 상세 API 를 함께 쌓고 3단계에서 목록을 다시 가져오세요.' };
  if (v.main.detail!.fnName !== to.fnName) return { on: false, why: `목록의 행은 ${v.main.detail!.fnName} 로 이어지는데 ${v.detail ? '상세는' : '수정 화면이 읽는 조회는'} ${to.fnName} 입니다.` };
  return { on: true };
}

/** 상세를 목록 위 레이어 팝업으로 여는지 — 그러면 상세 페이지(주소)는 만들지 않는다 */
export const asPopup = (v: PageInput) => v.detailAs === 'popup' && !!v.main?.api && !!v.detail?.api;

/** 수정한 뒤 갈 곳 — 상세 페이지 · 첫 화면. 갈 곳이 없으면 null (그대로) */
export const afterEditOf = (v: PageInput): 'detail' | 'list' | null => (v.afterEdit !== 'list' && v.detail?.api && !asPopup(v) ? 'detail' : v.main?.api ? 'list' : v.detail?.api && !asPopup(v) ? 'detail' : null);

/** 수정 · 삭제가 묶음의 다른 화면과 맞는지 — 안 되면 이유 (열 곳이 없음 · 다른 항목) */
export function pairReason(slot: Slot, v: PageInput): string | null {
  const api = v[slot]?.api;
  if (!api || (slot !== 'edit' && slot !== 'remove')) return null;
  const beside = v.detail?.api ?? (slot === 'remove' ? v.edit?.api : null);
  if (beside) return sameItem(beside, api) ? null : `${beside.fnName} 과(와) 다른 항목을 가리킵니다 (${itemPath(beside).head} ↔ ${itemPath(api).head}).`;
  if (slot === 'remove') return `삭제 버튼을 놓을 상세 · 수정 화면이 없습니다${v.main?.api && analyzeScreen(v.main.api).kind === 'list' ? ' — 목록에서 바로 지우려면 ④ 의 "일괄 처리" 를 쓰세요' : ''}.`;
  if (v.main?.api && !linkState(v).on) return '수정 화면을 열 곳이 없습니다 — 상세를 함께 고르면 상세에 "수정" 버튼이 생깁니다.';
  return null;
}

/* ───────── 고치면 되는 것 · 추천 ───────── */

export interface Candidate {
  api: ApiInput;
  /** 첫 화면과 짝이 맞는 것 */
  best: boolean;
  /** 추천 이유 · 고를 수 없는 이유 */
  note?: string;
  disabled: boolean;
}

/** 그 자리에 고를 API — 추천 먼저, 그다음 고를 수 있는 것, 고를 수 없는 것은 이유와 함께 맨 뒤 */
export function candidates(slot: Slot, v: PageInput, stack: ApiInput[], screenOf: (a: ApiInput) => ComponentInput): Candidate[] {
  if (slot === 'edit' || slot === 'remove') return targets(slot, v, stack, screenOf);
  const main = v.main;
  const linked = main?.api ? analyzeScreen(main.api, stack).detail?.fnName : undefined;
  const bestForm = slot === 'form' && main?.api ? createsFor(main.api, stack).find((a) => !slotReason('form', { ...screenOf(a), openForm: true })) : undefined;
  const list = stack.flatMap((api): Candidate[] => {
    const kind = analyzeScreen(api).kind;
    if (slot === 'form' ? kind !== 'form' : kind !== 'detail' && !(slot === 'main' && kind === 'list')) return [];
    const screen = screenOf(api);
    const why = slotReason(slot, screen);
    if (why && !slotFix(slot, screen)) return [{ api, best: false, note: why, disabled: true }];
    if (slot === 'main' || !main?.api) return [{ api, best: false, disabled: false }];
    if (slot === 'form') return [{ api, best: api === bestForm, note: api === bestForm ? (baseOf(api) === baseOf(main.api) ? '첫 화면과 같은 주소로 보내는 등록' : '첫 화면과 같은 도메인의 등록') : undefined, disabled: false }];
    const to = linkTo(main, api);
    if (!to) return [{ api, best: false, note: analyzeScreen(main.api).kind === 'list' ? `첫 화면 목록의 행에 ${detailParam(screen).name}(으)로 넘길 값이 없습니다.` : '첫 화면이 목록이 아니라 누를 행이 없습니다.', disabled: true }];
    return [{ api, best: api.fnName === linked, note: `행의 ${to.detail!.field} 값으로 엽니다`, disabled: false }];
  });
  return ranked(list);
}

const ranked = (list: Candidate[]) => {
  const rank = (c: Candidate) => (c.disabled ? 2 : c.best ? 0 : 1);
  return list.sort((a, b) => rank(a) - rank(b));
};

/** 수정 · 삭제로 고를 API — 상세(없으면 목록이 이어지는 상세)와 주소가 같은 것을 추천 */
function targets(slot: 'edit' | 'remove', v: PageInput, stack: ApiInput[], screenOf: (a: ApiInput) => ComponentInput): Candidate[] {
  const list = stack
    .filter((a) => analyzeScreen(a).kind === 'form')
    .map((api): Candidate => {
      const screen = screenOf(api);
      const why = slotReason(slot, screen);
      const fix = why ? slotFix(slot, screen) : null;
      if (why && !fix) return { api, best: false, note: why, disabled: true };
      const next = { ...v, [slot]: screen };
      // 상세 없이 수정만 — 행이 아직 이어지지 않았으면 고를 때 잇는다
      const main = slot === 'edit' && !v.detail && v.main?.api && screen.source ? linkTo(v.main, screen.source) : null;
      const pair = pairReason(slot, main ? { ...next, main } : next);
      return { api, best: false, note: pair ?? undefined, disabled: !!pair };
    });
  const beside = v.detail?.api ?? (slot === 'remove' ? v.edit?.api : null) ?? null;
  const whole = (a: ApiInput) => stripOrigin(a.url.trim().replace(/^[A-Z]+\s+/, '')).split(/[?#]/)[0].replace(/\/+$/, '').endsWith('}');
  const fits = list.filter((c) => !c.disabled && (!beside || itemPath(beside).head === itemPath(c.api).head));
  // PUT /products/{id} 를 PATCH /products/{id}/price 보다 먼저
  const best = fits.find((c) => whole(c.api) && screenOf(c.api).source) ?? fits.find((c) => whole(c.api)) ?? (slot === 'remove' ? undefined : fits.find((c) => screenOf(c.api).source));
  if (best) Object.assign(best, { best: true, note: beside ? `${beside.fnName} 과(와) 같은 항목` : '목록의 행에서 바로 엽니다' });
  return ranked(list);
}
