/** 모듈의 API 자리 — 어느 모듈이 어떤 API 를 받는지, 고를 수 없으면 왜인지 */
import { analyzeScreen, type ApiInput, bulkActions, buildSpec, defaultApiSettings, fieldInfos, isEditApi, isLoginApi, isRemoveApi, linkedSource, sameItem, screenCall, slotReason } from '@/entities/api';
import type { ModuleId, ModuleInput, ModuleItem, SitePage } from '../model/types';
import { fieldFor } from './api';
import { apiOf, itemKeys } from './bind';
import { accountFields, isWholeBody, needsOf, phonePlan } from './account';
import { cartFields, qtyNeed } from './flows/cart';
import { removeArgs } from './flows/reviews';
import { baseScreen, chartsOf } from './screens';

export interface ApiSlot {
  key: string;
  label: string;
  /** 꼭 있어야 하는 자리 */
  need?: boolean;
  hint?: string;
}
export const API_SLOTS: Partial<Record<ModuleId, ApiSlot[]>> = {
  list: [{ key: 'main', label: '목록 API', need: true }, { key: 'bulk', label: '일괄 처리 API', hint: '고른 행을 한꺼번에 삭제 · 변경합니다.' }],
  detail: [{ key: 'main', label: '상세 API', need: true }, { key: 'remove', label: '삭제 API', hint: '상세 아래에 삭제 버튼이 생깁니다.' }],
  login: [{ key: 'main', label: '로그인 API', need: true }],
  form: [{ key: 'main', label: '등록 · 수정 API', need: true }, { key: 'source', label: '지금 값을 읽는 API', hint: '수정 폼을 열 때 채울 값입니다.' }],
  cards: [{ key: 'main', label: '목록 API', need: true }],
  custom: [{ key: 'main', label: '목록 API', need: true }],
  chips: [{ key: 'main', label: '결과 목록 API', need: true }],
  reviews: [{ key: 'main', label: '글 목록 API', need: true }, { key: 'create', label: '쓰기 API', hint: '목록 위에 쓰는 칸이 생깁니다.' }, { key: 'remove', label: '지우기 API', hint: '글마다 지우기가 생깁니다. 응답에 isMine 같은 값이 있으면 내 글에만 보입니다.' }],
  steps: [{ key: 'main', label: '보내기 API', need: true }],
  profile: [{ key: 'main', label: '내 정보 API', need: true }, { key: 'edit', label: '고치기 API', hint: '"고치기" 를 누르면 지금 값이 채워진 폼으로 바뀝니다.' }],
  summary: [{ key: 'main', label: '요약 API', need: true }],
  phone: [{ key: 'send', label: '인증번호 발송 API', need: true }, { key: 'check', label: '인증번호 확인 API', need: true }],
  signup: [{ key: 'main', label: '가입 API', need: true }, { key: 'unique', label: '중복 확인 API', hint: '아이디 칸에 "중복 확인" 버튼이 붙습니다.' }, { key: 'send', label: '인증번호 발송 API', hint: '확인 API 와 함께 고르면 번호 칸이 휴대폰 인증으로 바뀝니다.' }, { key: 'check', label: '인증번호 확인 API' }],
  password: [{ key: 'main', label: '비밀번호 바꾸기 API', need: true }, { key: 'send', label: '인증번호 발송 API', hint: '비밀번호 찾기라면 확인 API 와 함께 고르세요.' }, { key: 'check', label: '인증번호 확인 API' }],
  cart: [{ key: 'main', label: '장바구니 목록 API', need: true }, { key: 'update', label: '수량 바꾸기 API', hint: '수량 − + 버튼이 생깁니다.' }, { key: 'remove', label: '빼기 API', hint: '줄마다 ✕ 와 "고른 것 빼기" 가 생깁니다.' }],
  hero: [{ key: 'main', label: '배너 목록 API', hint: '비우면 아래에 직접 적은 내용을 씁니다.' }],
  faq: [{ key: 'main', label: '질문 목록 API', hint: '비우면 아래에 직접 적은 내용을 씁니다.' }],
  popup: [{ key: 'main', label: '공지 목록 API', hint: '비우면 아래에 직접 적은 내용을 씁니다.' }],
};
/** 직접 적은 내용으로도 되는 모듈 */
export const CONTENT_MODULES: ModuleId[] = ['hero', 'faq', 'popup', 'alert', 'confirm'];
/** 행이 여러 개인 모듈 — 항목을 누르면 갈 곳을 정한다 */
export const isListModule = (def: ModuleId) => def === 'list' || def === 'chips' || def === 'cards' || def === 'custom';

/** 앞의 몇 개만 불러 보여 주는 모듈에 쓸 수 있는 목록인지 */
function feedReason(api: ApiInput, m: ModuleItem | null, given: string[] = []): string | null {
  const a = analyzeScreen(api);
  if (a.kind !== 'list') return '목록을 돌려주는 조회 API 가 아닙니다.';
  if (a.entries) return '키 · 값으로 된 응답이라 항목으로 나눌 수 없습니다.';
  const s = buildSpec(api, defaultApiSettings(), 3);
  if (s.pathParams.some((p) => !given.includes(p.name))) return `경로 값(${s.pathParams.map((p) => p.name).join(' · ')})이 필요한 목록입니다.`;
  if (s.enabledBy) return `조회 조건 ${s.enabledBy} 을(를) 페이지가 알 수 없습니다.`;
  const must = [...s.queryParams, ...s.bodyRows].filter((p) => p.required && p.name !== a.pageParam?.name && p.name !== a.sizeParam?.name).map((p) => p.name);
  if (must.length || s.bodyMode.startsWith('example')) return `꼭 넣어야 하는 조건(${must.join(' · ') || '요청 본문'})이 있습니다.`;
  return !m || fieldFor(a, m, 'title', [fieldFor(a, m, 'image')]) ? null : '제목으로 보일 글자 필드가 없습니다.';
}

/** 이 자리에 놓을 수 없는 이유 — 놓을 수 있으면 null (페이지와 잇는 것은 validate 에서) */
export function apiReason(v: ModuleInput, m: ModuleItem, slot: string, api: ApiInput): string | null {
  const main = apiOf(v, m);
  const keys = itemKeys(api);
  const screen = () => baseScreen(api, slot === 'main' ? m : { ...m, tuned: undefined }, Object.values(v.apis));
  if (slot === 'send' || slot === 'check' || slot === 'unique') {
    if (slot !== 'unique' && api.purpose !== 'mutation') return '값을 보내는 변경 API 가 아닙니다.';
    if (api.method === 'DELETE') return '삭제 API 는 쓸 수 없습니다.';
    if (isWholeBody(api)) return '본문을 통째로 받는 API 는 쓸 수 없습니다.';
    if (slot === 'unique') {
      const need = needsOf(api).filter((x) => x.required);
      return need.length === 1 && need[0].type === 'string' && !/password/i.test(need[0].name) ? null : '꼭 필요한 요청 값이 글자 하나인 API 만 쓸 수 있습니다.';
    }
    const site = { ...v, apis: { ...v.apis, __a: api } };
    const plan = phonePlan(site, { ...m, apis: { send: '__a', check: '__a' } })!;
    if (slot === 'send') return plan.phone ? null : '휴대폰 번호로 보이는 요청 값이 없습니다.';
    return plan.code ? null : '인증번호로 보이는 요청 값이 없습니다.';
  }
  if (m.def === 'cart') {
    if (slot === 'main') {
      const f = cartFields(api, m);
      const why = feedReason(api, m);
      if (why) return why;
      if (f.a.pageParam || f.a.more) return '나눠 받는 목록이라 합계를 낼 수 없습니다 — 전부 한 번에 주는 API 를 고르세요.';
      if (!f.id) return '줄마다 ID 가 없습니다.';
      return f.qty && f.price ? null : '수량 · 값으로 보이는 숫자가 없습니다.';
    }
    if (!main) return '장바구니 목록 API 를 먼저 고르세요.';
    if (keys.length !== 1) return '어느 줄인지 받는 경로 값이 하나인 API 만 쓸 수 있습니다.';
    if (slot === 'remove') return isRemoveApi(api) ? null : '삭제 API(DELETE)가 아닙니다.';
    const need = qtyNeed(api);
    if (isRemoveApi(api) || api.purpose !== 'mutation' || !need || isWholeBody(api)) return '수량을 보내는 변경 API 가 아닙니다.';
    const left = needsOf(api).filter((x) => x.required && x !== need && x.name !== need.name && !keys.some((k) => k.key === x.name));
    return left.length ? `수량 말고도 꼭 필요한 값(${left.map((x) => x.name).join(' · ')})이 있습니다.` : null;
  }
  if (slot === 'remove' && m.def === 'reviews') {
    if (!isRemoveApi(api)) return '삭제 API(DELETE)가 아닙니다.';
    if (!main) return '글 목록 API 를 먼저 고르세요.';
    const args = removeArgs(main, api).filter((x) => x.from === 'row');
    if (args.length !== 1) return '어느 글인지 받는 경로 값이 하나인 API 만 쓸 수 있습니다.';
    return analyzeScreen(main).idKey ? null : '글 목록에 ID 가 없습니다.';
  }
  if (keys.length > 1) return `경로 값이 여러 개(${keys.map((k) => k.key).join(' · ')})라 주소 하나로 만들 수 없습니다.`;
  if (slot === 'bulk') return main && bulkActions(main, [api]).length ? null : '이 목록의 행 ID 로 부를 수 있는 변경 API 가 아닙니다.';
  if (slot === 'remove') {
    if (!isRemoveApi(api)) return '삭제 API(DELETE)가 아닙니다.';
    return slotReason('remove', screen()) ?? (main && !sameItem(main, api) ? '상세와 다른 항목을 지우는 API 입니다.' : null);
  }
  if (slot === 'source') return main && linkedSource(main, [api]) ? null : '이 수정 API 와 같은 항목을 읽는 상세 조회가 아닙니다.';
  if (slot === 'create') {
    if (isLoginApi(api) || isRemoveApi(api) || isEditApi(api)) return '새 글을 등록하는 API 가 아닙니다.';
    return slotReason('form', screen(), keys.map((k) => k.key));
  }
  if (slot === 'edit') return main && linkedSource(api, [main]) ? slotReason('form', screen(), keys.map((k) => k.key)) : '이 내 정보를 고치는 API(PUT · PATCH)가 아닙니다.';
  if (m.def === 'reviews') {
    const a = analyzeScreen(api);
    if (a.kind !== 'list' || a.entries) return '글 목록을 돌려주는 조회 API 가 아닙니다.';
    return feedReason(api, null, keys.map((k) => k.key)) ?? (analyzeScreen(api).fields.some((f) => f.path.length === 1 && f.shape.kind === 'prim' && f.shape.t === 'string') ? null : '내용으로 보일 글자 필드가 없습니다.');
  }
  if (m.def === 'chips') {
    if (analyzeScreen(api).kind !== 'list') return '목록을 돌려주는 조회 API 가 아닙니다.';
    if (keys.length) return `경로 값(${keys.map((k) => k.key).join(' · ')})이 필요한 목록이라 조건으로 부를 수 없습니다.`;
    const { rows, spec } = screenCall({ ...screen(), withSearch: false, tabs: null }, 3);
    if (spec.enabledBy) return `조회 조건 ${spec.enabledBy} 을(를) 페이지가 알 수 없습니다.`;
    return rows.length ? null : '조건으로 보낼 요청 값이 없습니다.';
  }
  if (m.def === 'list') {
    if (analyzeScreen(api).kind !== 'list') return '목록을 돌려주는 조회 API 가 아닙니다.';
    const s = screen();
    return slotReason('main', keys.length ? { ...s, withSearch: false } : s, keys.map((k) => k.key));
  }
  if (m.def === 'detail' || m.def === 'profile' || m.def === 'summary') {
    if (m.def === 'profile' && keys.length) return `경로 값(${keys[0].key})이 필요한 조회입니다 — "상세" 에 놓으세요.`;
    if (m.def === 'summary' && keys.length) return `경로 값(${keys[0].key})이 필요한 조회입니다 — "상세" 에 놓으세요.`;
    if (m.def === 'summary' && !analyzeScreen(api).stats?.keys.length && !chartsOf(api, m, true).length) return '숫자로 보일 값이 없습니다.';
    if (analyzeScreen(api).kind !== 'detail') return '상세 · 요약을 돌려주는 조회 API 가 아닙니다.';
    return slotReason(keys.length ? 'detail' : 'main', screen()) ?? mustProps(screen(), keys.map((k) => k.key));
  }
  if (m.def === 'login') return isLoginApi(api) ? slotReason('form', screen()) : '로그인 API(login · signIn)가 아닙니다.';
  if (m.def === 'signup' || m.def === 'password') {
    if (isLoginApi(api) || isRemoveApi(api) || api.purpose !== 'mutation') return m.def === 'signup' ? '회원을 등록하는 변경 API 가 아닙니다.' : '비밀번호를 바꾸는 변경 API 가 아닙니다.';
    const s = screen();
    if (!s.form || !accountFields(m, s).secret) return '비밀번호로 보이는 입력칸이 없습니다.';
    return slotReason('form', s, keys.map((k) => k.key));
  }
  if (m.def === 'form' || m.def === 'steps') {
    if (m.def === 'steps' && baseScreen(api, m, []).form && fieldInfos(baseScreen(api, m, []).form!).length < 2) return '나눌 입력칸이 없습니다 (2개 이상 필요).';
    if (isLoginApi(api)) return '로그인은 "로그인" 모듈에 놓으세요.';
    if (isRemoveApi(api)) return '삭제는 "상세" 모듈의 삭제 API 에 놓으세요.';
    return slotReason('form', screen(), keys.map((k) => k.key));
  }
  return feedReason(api, m);
}
/** 페이지가 채울 수 없는 상세의 필수 조건 */
function mustProps(screen: ReturnType<typeof baseScreen>, given: string[]): string | null {
  const left = screenCall(screen, 3).rows.filter((r) => r.required && !given.includes(r.name)).map((r) => r.name);
  return left.length ? `꼭 넣어야 하는 조건(${left.join(' · ')})이 있습니다.` : null;
}

export const pageOf = (v: ModuleInput, id: string): SitePage | undefined => v.pages.find((p) => p.id === id);
