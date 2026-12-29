/** 모듈의 API 자리 — 어느 모듈이 어떤 API 를 받는지, 고를 수 없으면 왜인지 */
import { analyzeScreen, type ApiInput, bulkActions, buildSpec, defaultApiSettings, isLoginApi, isRemoveApi, linkedSource, sameItem, screenCall, slotReason } from '@/entities/api';
import type { ModuleId, ModuleInput, ModuleItem, SitePage } from '../model/types';
import { fieldFor } from './api';
import { apiOf, itemKeys } from './bind';
import { baseScreen } from './screens';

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
  hero: [{ key: 'main', label: '배너 목록 API', hint: '비우면 아래에 직접 적은 내용을 씁니다.' }],
  faq: [{ key: 'main', label: '질문 목록 API', hint: '비우면 아래에 직접 적은 내용을 씁니다.' }],
  popup: [{ key: 'main', label: '공지 목록 API', hint: '비우면 아래에 직접 적은 내용을 씁니다.' }],
};
/** 직접 적은 내용으로도 되는 모듈 */
export const CONTENT_MODULES: ModuleId[] = ['hero', 'faq', 'popup'];

/** 앞의 몇 개만 불러 보여 주는 모듈에 쓸 수 있는 목록인지 */
function feedReason(api: ApiInput, m: ModuleItem): string | null {
  const a = analyzeScreen(api);
  if (a.kind !== 'list') return '목록을 돌려주는 조회 API 가 아닙니다.';
  if (a.entries) return '키 · 값으로 된 응답이라 항목으로 나눌 수 없습니다.';
  const s = buildSpec(api, defaultApiSettings(), 3);
  if (s.pathParams.length) return `경로 값(${s.pathParams.map((p) => p.name).join(' · ')})이 필요한 목록입니다.`;
  if (s.enabledBy) return `조회 조건 ${s.enabledBy} 을(를) 페이지가 알 수 없습니다.`;
  const must = [...s.queryParams, ...s.bodyRows].filter((p) => p.required && p.name !== a.pageParam?.name && p.name !== a.sizeParam?.name).map((p) => p.name);
  if (must.length || s.bodyMode.startsWith('example')) return `꼭 넣어야 하는 조건(${must.join(' · ') || '요청 본문'})이 있습니다.`;
  return fieldFor(a, m, 'title', [fieldFor(a, m, 'image')]) ? null : '제목으로 보일 글자 필드가 없습니다.';
}

/** 이 자리에 놓을 수 없는 이유 — 놓을 수 있으면 null (페이지와 잇는 것은 validate 에서) */
export function apiReason(v: ModuleInput, m: ModuleItem, slot: string, api: ApiInput): string | null {
  const main = apiOf(v, m);
  const keys = itemKeys(api);
  const screen = () => baseScreen(api, slot === 'main' ? m : { ...m, tuned: undefined }, Object.values(v.apis));
  if (keys.length > 1) return `경로 값이 여러 개(${keys.map((k) => k.key).join(' · ')})라 주소 하나로 만들 수 없습니다.`;
  if (slot === 'bulk') return main && bulkActions(main, [api]).length ? null : '이 목록의 행 ID 로 부를 수 있는 변경 API 가 아닙니다.';
  if (slot === 'remove') {
    if (!isRemoveApi(api)) return '삭제 API(DELETE)가 아닙니다.';
    return slotReason('remove', screen()) ?? (main && !sameItem(main, api) ? '상세와 다른 항목을 지우는 API 입니다.' : null);
  }
  if (slot === 'source') return main && linkedSource(main, [api]) ? null : '이 수정 API 와 같은 항목을 읽는 상세 조회가 아닙니다.';
  if (m.def === 'list') {
    if (analyzeScreen(api).kind !== 'list') return '목록을 돌려주는 조회 API 가 아닙니다.';
    const s = screen();
    return slotReason('main', keys.length ? { ...s, withSearch: false } : s, keys.map((k) => k.key));
  }
  if (m.def === 'detail') {
    if (analyzeScreen(api).kind !== 'detail') return '상세 · 요약을 돌려주는 조회 API 가 아닙니다.';
    return slotReason(keys.length ? 'detail' : 'main', screen()) ?? mustProps(screen(), keys.map((k) => k.key));
  }
  if (m.def === 'login') return isLoginApi(api) ? slotReason('form', screen()) : '로그인 API(login · signIn)가 아닙니다.';
  if (m.def === 'form') {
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
