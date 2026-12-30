import { FLAVORS, defaultFormInput, STORES } from '../../model/form.defaults';
import type { FormInput } from '../../model/form.types';
import type { ApiInput } from '../../model/types';
import { formBaseName, formFromApi, linkedSource, mergeFormApi, refreshFormLabels } from '../form';
import { apiItemKey } from '../item';
import { pascalCase, singular } from '../naming';
import { analyzeScreen, type ControlHint, isNested, isPagingParam, refreshColumnLabels, type ScreenAnalysis, sortDirOf } from '../uiPlan';
import type { ComponentInput, ComponentSettings, ControlPlan } from '../../model/screen.types';

export const defaultComponentInput = (): ComponentInput => ({
  api: null,
  name: '',
  description: '',
  columns: [],
  detail: null,
  linkDetail: true,
  pageSize: 20,
  form: null,
  source: null,
  openForm: true,
  withSearch: false,
  tabs: null,
  sort: null,
  bulk: null,
  more: false,
  summary: false,
  flavor: FLAVORS[0].value,
  store: STORES[0].value,
});

export const defaultComponentSettings = (): ComponentSettings => ({
  apiImportPath: '../api',
  queriesImportPath: '../queries/{domain}.queries',
  sharedUiPath: '@/shared/ui/sharedUI',
});

/** 이름 바탕 — fetchProducts → ProductList, fetchProduct → ProductDetail, fetchOrderList → OrderList, createProduct → CreateProductForm */
export function screenName(api: ApiInput, kind: 'list' | 'detail' | 'form' | 'file'): string {
  if (kind === 'form') return `${formBaseName(api, 'form')}Form`;
  const fn = pascalCase(api.fnName) || pascalCase(api.domain) || 'Api';
  const rest = fn.replace(/^(Get|Fetch|Search|Find|List|Query|Load)(?=[A-Z]|$)/, '').replace(/(List|Detail|Info)$/, '') || pascalCase(api.domain) || fn;
  return `${singular(rest)}${kind === 'list' ? 'List' : kind === 'file' ? 'Viewer' : 'Detail'}`;
}

/** 요약 카드 화면 이름 — fetchDashboardSummary → DashboardSummary, getSalesStats → SalesStats, fetchTodayOrders → TodayOrderSummary */
export function summaryName(api: ApiInput): string {
  const fn = pascalCase(api.fnName).replace(/^(Get|Fetch|Find|Query|Load)(?=[A-Z])/, '');
  return /(Summary|Stats|Statistics|Dashboard|Overview)$/.test(fn) ? fn : `${screenName(api, 'detail').replace(/Detail$/, '')}Summary`;
}

/**
 * 입력 · 검색 화면의 입력칸 — 2단계에 저장된 입력이 같은 API 면 그것(라벨 · 입력칸 종류 · 규칙을 다듬은 값), 아니면 API 에서 새로.
 * API 사본은 지금 것으로 맞춘다
 */
export function formFor(api: ApiInput, saved?: FormInput | null): FormInput {
  if (saved?.api && apiItemKey(saved.api) === apiItemKey(api) && saved.kind === (api.purpose === 'query' ? 'search' : 'form')) return mergeFormApi(saved, api);
  return { ...defaultFormInput(), ...formFromApi(api) };
}

/** 예전에 저장한 화면 입력의 영어 설명 라벨(입력칸 · 설계표 · 거기서 만든 정렬 선택지)을 새 규칙으로 — 바뀐 것이 없으면 그대로 */
export function refreshScreenLabels(v: ComponentInput): ComponentInput {
  if (!v.api) return v;
  const form = v.form && refreshFormLabels(v.form);
  const columns = refreshColumnLabels(v.columns, analyzeScreen(v.api).fields);
  if (form === v.form && columns === v.columns) return v;
  const renamed = v.columns.flatMap((c, i) => (columns[i].label !== c.label ? [[c.label, columns[i].label]] : []));
  const text = (s: string) => { const r = renamed.find(([old]) => s.startsWith(`${old} `)); return r ? r[1] + s.slice(r[0].length) : s; };
  return { ...v, form, columns, sort: v.sort && { ...v.sort, options: v.sort.options.map((o) => ({ ...o, label: text(o.label) })) } };
}

/** 추천 파라미터 → 탭 · 정렬 설계 (선택지가 없으면 빈 목록 — 사용자가 적는다). 탭 라벨은 같은 이름의 상태 열 라벨을 따른다 */
export function controlPlan(hint: ControlHint, columns: ComponentInput['columns'] = []): ControlPlan {
  const labels = columns.find((c) => c.key === hint.param.name)?.options ?? [];
  return { param: hint.param.name, options: hint.options.map((o) => ({ ...o, label: labels.find((l) => String(l.value) === o.value)?.label || o.label })) };
}

/** 켤 때의 처음 값 — 문서에 선택지가 없으면 응답 필드로 만든 추천, 그것도 없으면 빈 줄 두 개 */
export function startControl(h: ControlHint, columns: ComponentInput['columns'] = []): ControlPlan {
  const p = controlPlan(h, columns);
  if (!p.options.length && h.suggest && h.suggest.length > 1) return { ...p, options: h.suggest };
  return p.options.length ? p : { ...p, options: [{ value: '', label: '' }, { value: '', label: '' }] };
}

/** 목록 화면이 스스로 정해 검색 조건 칸으로 그리지 않는 값 — 페이지 · 크기 · 정렬 · 커서와 탭 · 정렬로 고르는 값(picked) */
export function screenOwned(api: ApiInput, picked: (string | undefined)[] = []): (name: string) => boolean {
  const a = analyzeScreen(api);
  const own = new Set([a.pageParam?.name, a.sizeParam?.name, ...picked, ...picked.map((p) => sortDirOf(a, p)?.name)].filter(Boolean));
  return (name) => own.has(name) || isPagingParam(name);
}

/** 검색 조건에 쓸 입력칸이 있는지 — 화면이 정하는 값은 빼고 센다 */
export function hasSearchFields(api: ApiInput, form: FormInput | null, picked: (string | undefined)[] = []): boolean {
  if (!form || api.purpose !== 'query') return false;
  const own = screenOwned(api, picked);
  return form.fields.some((f) => f.name.trim() && !own(f.name.trim()));
}

/** 목록 설계표 — full: 2단계 결과 화면처럼 전부, 아니면 표에 맞춰 줄인 열 */
export const rowPlan = (a: ScreenAnalysis, full: boolean): Pick<ComponentInput, 'columns' | 'fullRows'> => {
  const fullRows = full && !!a.fullColumns;
  return { columns: fullRows ? a.fullColumns! : a.columns, fullRows };
};

/** 표 탭을 골라도 카드로 그리는 목록 — 객체 · 하위 목록의 안쪽 값은 표 한 칸에 들어가지 않는다 */
export function cardsOnly(v: ComponentInput, a: ScreenAnalysis | null = v.api && analyzeScreen(v.api)): boolean {
  return !!v.fullRows && a?.kind === 'list' && v.columns.some((c) => c.show && a.fields.some((f) => f.key === c.key && isNested(f)));
}

/** API → 입력 (분석 결과로 이름 · 설계표 · 이어지는 상세 · 입력칸을 채운다). stack = 함께 쌓인 API, saved = 2단계에 저장된 입력 */
export function componentFromApi(api: ApiInput, stack: ApiInput[], saved?: FormInput | null): Omit<ComponentInput, 'pageSize' | 'linkDetail' | 'flavor' | 'store'> {
  const a = analyzeScreen(api, stack);
  const form = a.kind === 'form' || a.kind === 'list' ? formFor(api, saved) : null;
  // 정렬은 지금까지 화면에서 바꿀 곳이 없었으므로 선택지를 알면 켠다. 탭은 검색 조건의 선택 상자와 겹쳐 추천만 하고 사용자가 켠다
  const sortHint = a.sortParams?.[0];
  const sort = sortHint && sortHint.options.length > 1 ? controlPlan(sortHint) : null;
  return {
    api,
    name: a.kind === 'none' ? screenName(api, 'list') : a.stats?.recommended ? summaryName(api) : screenName(api, a.kind),
    description: api.description,
    ...rowPlan(a, true),
    detail: a.detail ?? null,
    form,
    source: a.kind === 'form' ? linkedSource(api, stack) : null,
    openForm: true,
    withSearch: a.kind === 'list' && hasSearchFields(api, form, [sort?.param]),
    tabs: null,
    sort,
    // 추천만 하고 사용자가 켠다 (ListControls)
    bulk: null,
    // 전체 페이지 수를 몰라 페이지 번호를 못 만들거나 전체 개수 · 한 페이지 개수를 모르는 목록은 더 보기로
    more: !!a.more && (a.paging === 'none' || !!a.manualSize || !!a.openEnd),
    clientPages: !!a.whole,
    summary: !!a.stats?.recommended,
    // 다른 API 의 규칙이 남지 않게 비운다 — 조건은 사용자가 고른다
    rules: undefined,
    notice: undefined,
    errors: undefined,
  };
}

/** 화면이 내보내는 컴포넌트 이름 — 검색 조건이 있으면 {목록}WithSearch, 아니면 이름 그대로 */
export const screenComponent = (input: ComponentInput) => {
  const name = pascalCase(input.name) || 'Screen';
  return input.api && analyzeScreen(input.api).kind === 'list' && input.withSearch && input.form ? `${name}WithSearch` : name;
};
