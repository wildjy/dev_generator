/** 화면형 모듈(목록 · 상세 · 로그인 · 폼) → 3단계 화면 입력. 코드는 3단계 생성기가 만든다 (위젯 withModuleFiles) */
import { analyzeScreen, type ApiInput, componentFromApi, type ComponentInput, defaultComponentInput, type FieldAccess, fieldInfos, koLabel, mergeFormApi, pascalCase, roleOf, screenCall, screenComponent, summaryName, unwrap } from '@/entities/api';
import type { ModuleId, ModuleInput, ModuleItem, SitePage } from '../model/types';
import { formChecks } from './account';
import { apiOf, idSource, itemApi, itemKeys, pageItems, rowLink } from './bind';
import { type Ctx, kebab, paramOf, type SiteScreen, viewPath, viewSpec } from './ctx';
import type { PageEnv } from './env';
import { exampleOf, isIdName } from './values';

export const SCREEN_MODULES: ModuleId[] = ['list', 'detail', 'login', 'form', 'chips', 'steps', 'profile', 'summary', 'signup', 'password'];
export const isScreen = (def: ModuleId) => SCREEN_MODULES.includes(def);
/** 이보다 좁게 놓은 목록은 표 대신 카드 — 화면의 md: 는 놓인 칸이 아니라 창 너비를 본다 */
export const TABLE_MIN = 6;

/** 검색 조건의 ID 칸 — 무엇을 적는지 알 수 있게 예시를 안내 글로 (직접 적었거나 비웠으면 그대로) */
const withHints = (form: ComponentInput['form'], api: ApiInput, stack: ApiInput[]): ComponentInput['form'] =>
  form?.kind !== 'search'
    ? form
    : {
        ...form,
        fields: form.fields.map((f) => {
          if (f.hint !== undefined || f.options.trim() || f.type === 'boolean' || !isIdName(f.name.trim())) return f;
          const x = exampleOf(f.name.trim(), api, stack);
          return x ? { ...f, hint: `예: ${x}` } : f;
        }),
      };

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
    form: withHints(t.form ? mergeFormApi({ ...t.form, api }, api) : made.form, api, stack),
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
  if (m.def === 'list' || m.def === 'chips') {
    const to = linkTarget(v, p, m);
    const detail = to && rowLink(api, to.api, to.param);
    // 경로 값이 필요한 목록(상품의 리뷰)은 주소에서 받는다 — 검색 화면은 props 를 받지 않는다
    const withSearch = s.withSearch && !itemKeys(api).length && m.def !== 'chips';
    return { screen: { ...s, detail, linkDetail: !!detail, withSearch, ...(m.def === 'chips' ? { tabs: null } : {}), bulk: apiOf(v, m, 'bulk') }, shape: m.at.w < TABLE_MIN || m.options.shape === 'cards' ? 'cards' : 'table' };
  }
  if (m.def === 'form') return { screen: { ...s, source: apiOf(v, m, 'source') }, shape: 'table' };
  if (m.def === 'signup' || m.def === 'password') return { screen: { ...s, formChecks: formChecks(v, m, s) }, shape: 'table' };
  if (m.def === 'steps') return { screen: { ...s, formSteps: stepsFor(m, s) }, shape: 'table' };
  // 그래프로 그리는 하위 목록은 아래에 또 보이지 않게
  if (m.def === 'summary') return { screen: { ...s, summary: true, name: summaryName(api), columns: s.columns.map((x) => (chartsOf(api, m).some((g) => g.key === x.key) ? { ...x, show: false } : x)) }, shape: 'table' };
  return { screen: s, shape: 'table' };
}

/** 단계마다 넣을 입력칸 — 정하지 않았으면 차례대로 고르게 */
export function stepsFor(m: ModuleItem, s: ComponentInput): { title: string; keys: string[] }[] {
  if (m.tuned?.formSteps?.length) return m.tuned.formSteps;
  const keys = s.form ? fieldInfos(s.form).map((i) => i.key) : [];
  const n = Math.min(Math.max(2, Math.ceil(keys.length / 4)), 5);
  const size = Math.ceil(keys.length / n);
  return Array.from({ length: n }, (_, i) => ({ title: i === 0 ? '기본 정보' : i === n - 1 ? '확인할 내용' : `추가 정보 ${i}`, keys: keys.slice(i * size, (i + 1) * size) })).filter((x) => x.keys.length);
}

/** 요약 응답에서 그래프로 그릴 하위 목록 — 글자 하나(이름) + 숫자 하나(값) */
export interface ChartPlan { key: string; title: string; label: FieldAccess; value: FieldAccess; look: string; date: boolean; money: boolean }
export function chartsOf(api: ApiInput, m: Pick<ModuleItem, 'options'>, all = false): ChartPlan[] {
  return analyzeScreen(api).fields.filter((f) => f.path.length === 1 && f.shape.kind === 'array').flatMap((f) => {
    const row = f.shape.kind === 'array' ? unwrap(f.shape.item).shape : null;
    if (row?.kind !== 'object') return [];
    const cells = row.fields.map((x) => { const u = unwrap(x.shape); return { key: x.key, shape: u.shape, nullable: u.nullable || x.optional, path: [{ key: x.key, maybe: u.nullable || x.optional }] } as FieldAccess; });
    const prim = (t: string) => cells.filter((x) => x.shape.kind === 'prim' && x.shape.t === t);
    const label = prim('string').find((x) => roleOf(x.key, x.shape).role !== 'id') ?? prim('string')[0];
    const value = prim('number').find((x) => roleOf(x.key, x.shape).role !== 'id');
    if (!label || !value) return [];
    const date = roleOf(label.key, label.shape).role === 'date';
    const look = String(m.options[`chart_${f.key}`] ?? '') || (date ? 'columns' : 'bars');
    return all || look !== '-' ? [{ key: f.key, title: f.desc?.trim() || koLabel(f.key) || f.key, label, value, look, date, money: roleOf(value.key, value.shape).role === 'money' }] : [];
  });
}
/** 다른 자리의 변경 API 로 만드는 입력 화면 — 리뷰 쓰기 · 내 정보 고치기 (고칠 때는 보고 있던 값으로 채운다) */
export function sideForm(v: ModuleInput, m: ModuleItem, slot: string, source: ApiInput | null = null): SiteScreen | null {
  const api = apiOf(v, m, slot);
  return api && { screen: { ...baseScreen(api, { ...m, tuned: undefined }, Object.values(v.apis)), source }, shape: 'table' };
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
