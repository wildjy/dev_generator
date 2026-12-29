/** 화면형 모듈(목록 · 상세 · 로그인 · 폼) → 3단계 화면 입력. 코드는 3단계 생성기가 만든다 (위젯 withModuleFiles) */
import { analyzeScreen, type ApiInput, componentFromApi, type ComponentInput, defaultComponentInput, mergeFormApi, pascalCase, screenCall, screenComponent } from '@/entities/api';
import type { ModuleId, ModuleInput, ModuleItem, SitePage } from '../model/types';
import { apiOf, idSource, itemApi, itemKeys, pageItems, rowLink } from './bind';
import { type Ctx, kebab, paramOf, type SiteScreen, viewPath, viewSpec } from './ctx';
import type { PageEnv } from './env';

export const SCREEN_MODULES: ModuleId[] = ['list', 'detail', 'login', 'form'];
export const isScreen = (def: ModuleId) => SCREEN_MODULES.includes(def);
/** 이보다 좁게 놓은 목록은 표 대신 카드 — 화면의 md: 는 놓인 칸이 아니라 창 너비를 본다 */
export const TABLE_MIN = 6;

/** API + 다듬은 설정 → 3단계 입력 */
export function baseScreen(api: ApiInput, m: ModuleItem, stack: ApiInput[]): ComponentInput {
  const made = componentFromApi(api, stack);
  const a = analyzeScreen(api);
  const t = m.tuned ?? {};
  return {
    ...defaultComponentInput(),
    ...made,
    pageSize: 10,
    // 전부 한 번에 주는 목록은 받은 것 안에서 찾는다 (검색 파라미터가 없음)
    clientSearch: !!a.whole && !made.withSearch,
    openForm: true,
    ...t,
    // 화면 상태는 패키지 없이 이 화면 안에서만 — createSlice 는 폼마다 store 를 따로 만들어 쓸 수 없다
    store: 'context',
    form: t.form ? mergeFormApi({ ...t.form, api }, api) : made.form,
    detail: null,
    linkDetail: false,
    source: null,
    bulk: null,
  };
}

/** 이 목록이 누르면 여는 것의 API 와 주소 값 이름 */
export function linkTarget(v: ModuleInput, p: SitePage, m: ModuleItem): { api: ApiInput | null; param: string; page?: SitePage } | null {
  if (m.after.go === 'page') {
    const page = v.pages.find((x) => x.id === m.after.to);
    const param = page && paramOf(page.url);
    return page && param ? { api: itemApi(v, page), param, page } : null;
  }
  if (m.after.go !== 'item') return null;
  const to = pageItems(p).find((x) => x.id === m.after.to);
  const api = to && apiOf(v, to);
  return api ? { api, param: itemKeys(api)[0]?.key ?? 'id' } : null;
}

export function screenOf(v: ModuleInput, p: SitePage, m: ModuleItem): SiteScreen | null {
  const api = apiOf(v, m);
  if (!api || !isScreen(m.def)) return null;
  const s = baseScreen(api, m, Object.values(v.apis));
  if (m.def === 'list') {
    const to = linkTarget(v, p, m);
    const detail = to && rowLink(api, to.api, to.param);
    // 경로 값이 필요한 목록(상품의 리뷰)은 주소에서 받는다 — 검색 화면은 props 를 받지 않는다
    const withSearch = s.withSearch && !itemKeys(api).length;
    return { screen: { ...s, detail, linkDetail: !!detail, withSearch, bulk: apiOf(v, m, 'bulk') }, shape: m.at.w < TABLE_MIN || m.options.shape === 'cards' ? 'cards' : 'table' };
  }
  if (m.def === 'form') return { screen: { ...s, source: apiOf(v, m, 'source') }, shape: 'table' };
  return { screen: s, shape: 'table' };
}
/** 상세에 놓는 삭제 버튼 화면 */
export function removeScreen(v: ModuleInput, m: ModuleItem): SiteScreen | null {
  const api = m.def === 'detail' ? apiOf(v, m, 'remove') : null;
  return api && { screen: baseScreen(api, { ...m, tuned: undefined }, Object.values(v.apis)), shape: 'table' };
}

/** 화면 등록 — 같은 설정이면 같은 컴포넌트, 다르면 이름에 번호 (ProductList2) */
export function useScreen(c: Ctx, s: SiteScreen): ComponentInput {
  const base = pascalCase(s.screen.name) || 'Screen';
  for (let n = 1; ; n++) {
    const end = n === 1 ? '' : String(n);
    const screen = { ...s.screen, name: `${base}${end}`, form: s.screen.form && { ...s.screen.form, name: `${s.screen.form.name}${end}` } };
    const key = screen.name;
    const prev = c.screens.get(key);
    const next = { screen, shape: s.shape };
    if (prev ? JSON.stringify(prev) === JSON.stringify(next) : !c.parts.some((p) => p.name === key)) {
      if (!prev) c.screens.set(key, next);
      return screen;
    }
  }
}

/** 페이지가 화면을 가져온다 — 컴포넌트 이름을 돌려준다 */
export function importScreen(e: PageEnv, screen: ComponentInput): string {
  const comp = screenComponent(screen);
  const to = viewPath(e.c, kebab(pascalCase(screen.name) || 'Screen'), screenCall(screen, 3).spec.domain, comp);
  e.u.add(viewSpec(e.c, e.path, to), comp);
  return comp;
}

/** 항목 값을 받는지 — 받으면 이름 · 숫자인지 */
export const boundKey = (v: ModuleInput, p: SitePage, m: ModuleItem) => {
  const api = apiOf(v, m);
  const keys = api ? itemKeys(api) : [];
  return keys.length === 1 && idSource(p, m) ? keys[0] : null;
};
