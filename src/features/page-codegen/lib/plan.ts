/** 어떤 화면을 어느 자리에 놓을 수 있는지 · 화면끼리 이어지는지 (입력 화면 · 검증 · 생성이 같이 쓴다) */
import { analyzeScreen, type ApiInput, apiItemKey, type ComponentInput, hasSearchFields, isDirectForm, isEditApi, isLoginApi, propInfos, screenCall } from '@/entities/api';
import { stripOrigin } from '@/shared/lib/url';
import type { PageInput, Slot } from '../model/types';

/** 상세 주소에 넣을 값 — 경로 파라미터 하나 */
export const detailParam = (screen: ComponentInput) => screenCall(screen, 3).spec.pathParams[0];

/** 수정 · 삭제 화면이 받는 값 — 어느 항목인지 (화면 props 이름 · 타입) */
export const targetOf = (screen: ComponentInput) => {
  const i = propInfos(screen.form!)[0];
  return { key: i.key, num: i.f.type === 'number' };
};

/** 지우는 API 로 볼 이름 */
const REMOVE = /^(delete|remove|destroy|withdraw)/i;
const isRemoveApi = (api: ApiInput) => api.purpose === 'mutation' && (api.method === 'DELETE' || REMOVE.test(api.fnName));

/** 수정 · 삭제 화면을 놓을 수 없는 이유 */
function targetReason(slot: 'edit' | 'remove', screen: ComponentInput): string | null {
  const api = screen.api!;
  const form = screen.form!;
  const word = slot === 'edit' ? '수정' : '삭제';
  if (slot === 'edit' ? !isEditApi(api) || isRemoveApi(api) : !isRemoveApi(api)) return slot === 'edit' ? '수정 API(PUT · PATCH)가 아닙니다.' : '삭제 API(DELETE)가 아닙니다.';
  const ids = propInfos(form);
  if (!ids.length) return `어느 항목을 ${word}할지 주소에서 받을 값이 없습니다 — 경로 값이 있는 API 만 놓을 수 있습니다 (2단계에서 경로 값을 입력칸으로 바꿨다면 되돌리세요).`;
  if (ids.length > 1) return `경로 값이 여러 개(${ids.map((i) => i.key).join(' · ')})라 주소 하나로 만들 수 없습니다.`;
  if (!['string', 'number'].includes(ids[0].f.type)) return `경로 값 ${ids[0].key} 이(가) 글자 · 숫자가 아닙니다.`;
  if (slot === 'remove') return isDirectForm(form) ? null : '함께 보낼 입력칸이 있는 삭제입니다 — 삭제 버튼 하나로 놓을 수 없습니다.';
  if (isDirectForm(form)) return '고칠 입력칸이 없습니다.';
  if (!screen.source && !screen.openForm) return '3단계 ② 의 "처음부터 열기" 가 꺼져 있습니다 — 켜고 다시 출력한 뒤 고르세요 (저장한 뒤 이동하려면 onSuccess 가 필요).';
  return null;
}

/** 그 자리에 놓을 수 없는 이유 — 놓을 수 있으면 null */
export function slotReason(slot: Slot, screen: ComponentInput): string | null {
  const api = screen.api;
  if (!api) return '3단계 화면이 없습니다.';
  const kind = analyzeScreen(api).kind;
  if (slot === 'form' || slot === 'edit' || slot === 'remove') {
    if (kind !== 'form') return '변경 API 의 입력 화면이 아닙니다.';
    if (!screen.form) return '입력칸이 없습니다 — 3단계에서 다시 가져오세요.';
    if (slot !== 'form') return targetReason(slot, screen);
    const ids = propInfos(screen.form).map((i) => i.key);
    if (ids.length) return `어느 항목인지(${ids.join(' · ')})가 필요한 화면이라 등록 페이지에 놓을 수 없습니다${isRemoveApi(api) ? ' — "삭제" 에서 고르세요' : isEditApi(api) ? ' — "수정" 에서 고르세요' : ''}.`;
    if (!screen.openForm && !isDirectForm(screen.form)) return '3단계 ② 의 "처음부터 열기" 가 꺼져 있습니다 — 켜고 다시 출력한 뒤 고르세요 (저장한 뒤 이동하려면 onSuccess 가 필요).';
    return null;
  }
  if (kind !== 'detail' && !(slot === 'main' && kind === 'list')) return slot === 'main' ? '목록 · 요약 화면이 아닙니다.' : '상세 화면이 아닙니다.';
  const { spec, rows, search, props } = screenCall(screen, 3);
  if (spec.enabledBy) return `조회 조건 ${spec.enabledBy} 을(를) 페이지가 알 수 없습니다 — 로그인 상태에서 꺼내는 코드는 프로젝트마다 달라 직접 넘겨야 합니다.`;
  // 상세는 경로 값 하나를 주소에서 받는다. 첫 화면은 주소에서 받을 값이 없다
  const taken = slot === 'detail' ? spec.pathParams[0]?.name : undefined;
  if (slot === 'detail') {
    if (!spec.pathParams.length) return '경로 값이 없는 상세입니다 — 첫 화면에 놓으세요.';
    if (spec.pathParams.length > 1) return `경로 값이 여러 개(${spec.pathParams.map((p) => p.name).join(' · ')})라 주소 하나로 만들 수 없습니다.`;
    if (!['string', 'number'].includes(spec.pathParams[0].type)) return `경로 값 ${taken} 이(가) 글자 · 숫자가 아닙니다.`;
  }
  const must = rows.filter((r) => r.required && r.name !== taken).map((r) => r.name);
  // POST 조회의 본문(JSON) — 화면이 정하는 값만 있으면 props 가 없다
  if (props.some((x) => x.name === 'body')) must.push('요청 본문');
  const inPath = spec.pathParams.filter((p) => p.name !== taken).map((p) => p.name);
  // 필수 검색 조건은 검색 화면이 받는다 (검색한 뒤 목록). 경로 값은 검색으로 받지 않는다
  if (inPath.length) return `경로 값 ${inPath.join(' · ')} 이(가) 필요한 화면입니다 — 첫 화면은 주소에서 받을 값이 없습니다.`;
  if (must.length && !search) return `꼭 넣어야 하는 조건(${must.join(' · ')})이 있습니다${kind === 'list' ? ' — 3단계 ② 의 "목록 위에 검색 조건" 을 켜세요' : ''}.`;
  return null;
}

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

/** 주소의 경로 값까지 — /products/{productId}/price → { head: '/products/{}', name: 'productid' } */
function itemPath(api: ApiInput): { head: string; name: string } {
  const segs = stripOrigin(api.url.trim().replace(/^[A-Z]+\s+/, '')).split(/[?#]/)[0].split('/');
  const at = segs.findIndex((s) => /[{:]/.test(s));
  return { head: [...segs.slice(0, at), '{}'].join('/'), name: (segs[at] ?? '').replace(/\W/g, '').toLowerCase() };
}

/** 두 API 의 경로 값이 같은 항목을 가리키는지 — 다르면 엉뚱한 항목이 고쳐지거나 지워진다 */
function sameItem(a: ApiInput, b: ApiInput): boolean {
  const x = itemPath(a);
  const y = itemPath(b);
  if (x.head === y.head) return true;
  const plain = (n: string) => /^(id|no|seq|key|code|uuid)$/.test(n);
  return x.name === y.name ? !plain(x.name) || a.domain === b.domain : a.domain === b.domain && (plain(x.name) || plain(y.name));
}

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

/** 이유가 화면 설정 하나 때문이면 그 설정을 켠 화면 — "처음부터 열기" · "검색 조건". 고칠 수 없으면 null */
export function slotFix(slot: Slot, screen: ComponentInput): { screen: ComponentInput; label: string } | null {
  if (!screen.api || !slotReason(slot, screen)) return null;
  const tries: { screen: ComponentInput; label: string }[] =
    slot === 'form' || slot === 'edit'
      ? [{ screen: { ...screen, openForm: true }, label: '"처음부터 열기" 켜기' }]
      : slot === 'main' && hasSearchFields(screen.api, screen.form, [screen.tabs?.param, screen.sort?.param])
        ? [{ screen: { ...screen, withSearch: true }, label: '"검색 조건" 켜기' }]
        : [];
  return tries.find((t) => !slotReason(slot, t.screen)) ?? null;
}

/** 목록을 그 상세로 잇는다 (행에서 넘길 값이 있을 때) — 이을 수 없으면 null */
export function linkTo(main: ComponentInput, detail: ApiInput): ComponentInput | null {
  if (analyzeScreen(main.api!).kind !== 'list') return null;
  const link = analyzeScreen(main.api!, [main.api!, detail]).detail;
  if (!link || link.fnName !== detail.fnName) return null;
  return main.linkDetail && main.detail?.fnName === link.fnName && main.detail.field === link.field ? main : { ...main, detail: link, linkDetail: true };
}

/** 등록 API 로 볼 이름 */
const CREATE = /^(create|add|register|insert|save|write|post|upload)/i;

/** API 주소 → 페이지 주소 — GET /api/v1/admin/orders?page=… → /admin/orders (api · v1 · 경로 값은 뺀다) */
export function baseOf(api: ApiInput): string {
  const path = stripOrigin(api.url.replace(/^[A-Z]+\s+/, '')).split(/[?#]/)[0];
  const segs = path.split('/').filter((s) => s && !/^(api|v\d+)$/i.test(s) && !/[{}:]/.test(s));
  return `/${segs.map((s) => s.replace(/[^\w-]/g, '')).filter(Boolean).join('/')}`;
}

/** 첫 화면과 짝이 되는 등록 — 같은 도메인의 POST. 같은 주소로 보내는 것을 먼저 */
export const createsFor = (main: ApiInput, stack: ApiInput[]) =>
  stack
    .filter((a) => a.method === 'POST' && a.purpose === 'mutation' && a.domain === main.domain && CREATE.test(a.fnName) && !isLoginApi(a))
    .sort((a, b) => Number(baseOf(b) === baseOf(main)) - Number(baseOf(a) === baseOf(main)));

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

export const sameApi = (a: ApiInput | null | undefined, b: ApiInput | null | undefined) => !!a && !!b && apiItemKey(a) === apiItemKey(b);
