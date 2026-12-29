/** 모듈에 가장 알맞은 API 고르기 — 고르는 화면의 순서 · 추천 표시와, 모듈을 놓을 때의 처음 값이 같이 쓴다 */
import { analyzeScreen, type ApiInput, apiItemKey, baseOf, linkedSource } from '@/entities/api';
import type { ModuleInput, ModuleItem, SitePage } from '../model/types';
import { withScreen } from '../model/tuned';
import { featureState, LIST_FEATURES } from './features';
import { itemKeys, pageItems } from './bind';
import { type Choice } from './choices';
import { paramOf } from './ctx';
import { API_SLOTS, apiReason, CONTENT_MODULES } from './pick';
import { baseScreen, isScreen } from './screens';
import { itemErrors } from './validate';

export interface Ranked extends Choice {
  /** 놓을 수 없는 이유 */
  why: string | null;
  score: number;
  /** 이 모듈에 쓰려고 만든 API 로 보이는지 — 아니면 추천하지도, 스스로 고르지도 않는다 */
  sure: boolean;
}

/** 이름 · 주소 · 설명으로 알아보는 말. must = 이 말이 있어야만 추천한다 (응답 모양만으로는 가릴 수 없는 모듈) */
const WORDS: Record<string, { re: RegExp; must?: boolean }> = {
  'hero.main': { re: /banner|slide|visual|배너|슬라이드/i, must: true },
  'faq.main': { re: /faq|question|qna|자주|질문/i, must: true },
  'popup.main': { re: /popup|notice|공지|팝업/i, must: true },
  'reviews.main': { re: /review|comment|reply|후기|댓글|리뷰/i, must: true },
  'profile.main': { re: /profile|\bme\b|\/me(\/|$)|FetchMe|fetchMy|my-?info|내 ?정보|회원 ?정보/i, must: true },
  'cart.main': { re: /cart|basket|장바구니/i },
  'cards.main': { re: /product|goods|item|notice|news|recommend|popular|상품|추천|인기|소식/i },
  'summary.main': { re: /summary|dashboard|stat|요약|통계|집계/i },
  'signup.main': { re: /sign-?_?up|join|register|member|가입/i },
  'password.main': { re: /password|비밀번호/i, must: true },
  'steps.main': { re: /apply|reserv|booking|신청|예약/i },
  'phone.send': { re: /send|request|발송|요청/i, must: true },
  'phone.check': { re: /verif|check|confirm|확인/i, must: true },
};

const order = (a: Ranked, b: Ranked) => Number(!!a.why) - Number(!!b.why) || Number(a.example) - Number(b.example) || Number(b.sure) - Number(a.sure) || b.score - a.score;
/** 모듈 자리가 아닌 곳(조건 칩의 선택지 · 게시판 묶음) — 점수가 있는 것만 추천한다 */
export const rankBy = (choices: Choice[], reason: (a: ApiInput) => string | null, score: (a: ApiInput) => number): Ranked[] =>
  choices.map((c) => ({ ...c, why: reason(c.api), score: score(c.api) })).map((r) => ({ ...r, sure: r.score > 0 })).sort(order);

export function rankApis(v: ModuleInput, page: SitePage, m: ModuleItem, slot: string, choices: Choice[]): Ranked[] {
  const word = WORDS[`${m.def}.${slot}`];
  const param = paramOf(page.url);
  const used = new Set(v.pages.flatMap(pageItems).filter((x) => x.def === m.def && x.id !== m.id).map((x) => x.apis[slot]));
  return choices
    .map((c): Ranked => {
      const { api } = c;
      const why = apiReason(v, m, slot, api);
      if (why) return { ...c, why, score: 0, sure: false };
      const key = apiItemKey(api);
      const hit = !!word?.re.test(`${api.fnName} ${api.url} ${api.description}`);
      let score = hit ? 40 : 0;
      if (slot === 'main') {
        // 페이지 주소와 같은 자원 — /products 의 상품 목록, /products/[productId] 의 상품 상세
        if (page.url !== '/' && baseOf(api) !== '/' && (page.url === baseOf(api) || page.url.startsWith(`${baseOf(api)}/`))) score += 30;
        if (param && itemKeys(api).some((k) => k.key === param)) score += 30;
        const a = analyzeScreen(api);
        if (a.kind === 'list') score += (a.paging === 'pages' ? 4 : 0) + (a.search.length ? 2 : 0);
        // 목록 세트는 붙일 수 있는 기능이 많은 것을 앞에
        if (a.kind === 'list' && (m.def === 'list' || m.def === 'custom')) score += Object.keys(LIST_FEATURES).length - Object.keys(featureState(api, baseScreen(api, m, []), param ?? '').why).length;
        // 이 페이지에서는 채울 수 없는 값이 있으면 뒤로
        const site = { ...v, apis: { ...v.apis, [key]: api } };
        score -= 20 * Math.min(itemErrors({ ...m, apis: { ...m.apis, main: key } }, site, page).length, 2);
        if (used.has(key)) score -= 8;
      }
      return { ...c, why, score, sure: hit || !word?.must };
    })
    .sort(order);
}

/** 추천 표시를 붙일 것 — 알맞은 것 가운데 앞의 셋까지 */
export const recommended = (list: Ranked[]): Set<string> => new Set(list.filter((r) => !r.why && r.sure && r.score >= 0).slice(0, 3).map((r) => apiItemKey(r.api)));

/** 처음 값 — 내 API 가 먼저, 없으면 예시. 글을 직접 적어도 되는 모듈은 내 API 가 있을 때만 */
const best = (list: Ranked[], own: boolean) => list.find((r) => !r.why && r.sure && !r.example) ?? (own ? undefined : list.find((r) => !r.why && r.sure));

/** API 를 고른 모듈 — main 이 바뀌면 딸린 자리와 필드 고르기는 새로 하고, 함께 쓸 API 를 찾아 둔다 */
export function pickApi(v: ModuleInput, m: ModuleItem, slot: string, api: ApiInput, choices: Choice[]): { item: ModuleItem; apis: ApiInput[] } {
  const key = apiItemKey(api);
  if (slot !== 'main') return { item: { ...m, apis: { ...m.apis, [slot]: key } }, apis: [api] };
  const near = choices.map((c) => c.api).filter((x) => x.domain === api.domain);
  // 수정 폼은 지금 값을 읽을 조회를 찾아 둔다
  const source = m.def === 'form' ? linkedSource(api, near) : null;
  const options = Object.fromEntries(Object.entries(m.options).filter(([k]) => !k.startsWith('f_')));
  const next: ModuleItem = { ...m, options, apis: { main: key, ...(source ? { source: apiItemKey(source) } : {}) } };
  const extra: ApiInput[] = source ? [source] : [];
  // 후기 · 내 정보 …는 같은 도메인에서 함께 쓸 API 를 찾아 둔다 (빼도 된다)
  if (['reviews', 'profile', 'cart', 'signup', 'password'].includes(m.def)) {
    const site = { ...v, apis: { ...v.apis, [key]: api } };
    for (const s of API_SLOTS[m.def]!.slice(1)) {
      // 인증 · 중복 확인은 받는 값만으로는 가리기 어려워 함수 이름도 본다
      const name = { send: /send|request/i, check: /verif|check|confirm/i, unique: /check|dup|exist|avail/i }[s.key];
      const hit = near.find((x) => x !== api && (!name || name.test(x.fnName)) && !apiReason(site, next, s.key, x));
      if (hit) (next.apis[s.key] = apiItemKey(hit)), extra.push(hit);
    }
  }
  return { item: isScreen(m.def) ? withScreen(next, api) : next, apis: [api, ...extra] };
}

/** 새로 놓는 모듈에 가장 알맞은 API 를 채운다 — 맞는 것이 없으면 비워 둔다 */
export function withBest(v: ModuleInput, page: SitePage, m: ModuleItem, choices: Choice[]): { item: ModuleItem; apis: Record<string, ApiInput> } {
  let item = m;
  const apis: Record<string, ApiInput> = {};
  for (const s of API_SLOTS[m.def] ?? []) {
    const own = CONTENT_MODULES.includes(m.def);
    if (item.apis[s.key] || (!s.need && !(own && s.key === 'main'))) continue;
    const site = { ...v, apis: { ...v.apis, ...apis } };
    const hit = best(rankApis(site, page, item, s.key, choices), own);
    if (!hit) break;
    const made = pickApi(site, item, s.key, hit.api, choices);
    item = made.item;
    made.apis.forEach((a) => (apis[apiItemKey(a)] = a));
  }
  return { item, apis };
}
