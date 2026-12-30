/** 목록 세트에 넣고 빼는 기능 — 검색 · 필터 · 분류 탭 · 정렬 · 페이지 번호. 값은 3단계 화면 설정(ComponentInput)에 그대로 둔다 */
import { analyzeScreen, type ApiInput, type ComponentInput, type ControlOption, controlPlan, defaultFormInput, type FormField, formFromApi, hasSearchFields, isWordParam, screenOwned, startControl } from '@/entities/api';

export const LIST_FEATURES = { search: '검색', filter: '필터', tabs: '분류 탭', sort: '정렬', pages: '페이지 번호' };
export type ListFeature = keyof typeof LIST_FEATURES;

export interface SearchField {
  field: FormField;
  kind: 'search' | 'filter';
  on: boolean;
}
const keyOf = (f: FormField) => `${f.in}:${f.name.trim()}`;
const picked = (s: ComponentInput) => [s.tabs?.param, s.sort?.param];
/** 뺀 것까지 모두 — 다듬은 입력칸은 다듬은 값 그대로 */
function allFields(api: ApiInput, s: ComponentInput): FormField[] {
  const now = s.form?.fields ?? [];
  const base = formFromApi(api).fields;
  return [...base.map((b) => now.find((f) => keyOf(f) === keyOf(b)) ?? b), ...now.filter((f) => !base.some((b) => keyOf(b) === keyOf(f)))];
}
/** 검색 조건으로 놓을 수 있는 요청 값 — 페이지 · 정렬 · 탭이 쓰는 값은 빠진다 */
export function searchFields(api: ApiInput, s: ComponentInput): SearchField[] {
  const own = screenOwned(api, picked(s));
  const now = new Set((s.withSearch ? (s.form?.fields ?? []) : []).map(keyOf));
  return allFields(api, s)
    .filter((f) => f.name.trim() && !own(f.name.trim()))
    .map((field) => ({ field, kind: isWordParam(field.name.trim()) ? 'search' : 'filter', on: now.has(keyOf(field)) }));
}
/** 켤 검색 조건을 정한다 — 꼭 필요한 값은 빼지 않는다. 하나도 없으면 검색 조건을 끈다 */
function putFields(api: ApiInput, s: ComponentInput, on: (x: SearchField) => boolean): ComponentInput {
  const list = searchFields(api, s);
  const shown = new Set(list.filter((x) => x.field.required || on(x)).map((x) => keyOf(x.field)));
  const visible = new Set(list.map((x) => keyOf(x.field)));
  const all = allFields(api, s);
  const form = { ...defaultFormInput(), ...formFromApi(api), ...s.form };
  // 모두 끄면 입력칸은 처음대로 두고 끄기만 한다 — 다시 켤 때 다듬은 것이 남는다
  return shown.size ? { ...s, withSearch: true, form: { ...form, fields: all.filter((f) => !visible.has(keyOf(f)) || shown.has(keyOf(f))) } } : { ...s, withSearch: false, form: { ...form, fields: all } };
}
export const toggleField = (api: ApiInput, s: ComponentInput, field: FormField, on: boolean) => putFields(api, s, (x) => (keyOf(x.field) === keyOf(field) ? on : x.on));
export const patchField = (api: ApiInput, s: ComponentInput, field: FormField, n: Partial<FormField>): ComponentInput => ({ ...s, form: { ...defaultFormInput(), ...formFromApi(api), ...s.form, fields: (s.form?.fields ?? []).map((f) => (keyOf(f) === keyOf(field) ? { ...f, ...n } : f)) } });

const sortHint = (api: ApiInput) => analyzeScreen(api).sortParams?.find((h) => h.options.length > 1 || (h.suggest?.length ?? 0) > 1);
const tabHint = (api: ApiInput) => analyzeScreen(api).tabParams?.find((h) => h.options.length > 0);

const sameOption = (x: ControlOption) => (y: ControlOption) => x.value === y.value && (x.dir ?? '') === (y.dir ?? '');
/** 정렬에서 고를 수 있는 옵션 전부와 지금 놓은 것 — 직접 적은 옵션도 함께. 빈 줄은 뺀다 */
export function sortChoices(api: ApiInput, s: ComponentInput): { option: ControlOption; on: boolean }[] {
  const now = (s.sort?.options ?? []).filter((o) => o.value.trim());
  const h = analyzeScreen(api).sortParams?.find((x) => x.param.name === s.sort?.param) ?? sortHint(api);
  const base = h?.options.length ? h.options : (h?.suggest ?? []);
  // 다듬은 글자는 다듬은 그대로
  return [...base.map((o) => now.find(sameOption(o)) ?? o), ...now.filter((o) => !base.some(sameOption(o)))].map((option) => ({ option, on: now.some(sameOption(option)) }));
}
/** 정렬 옵션 하나를 넣거나 뺀다 — 있던 순서는 그대로, 마지막 하나는 빼지 않는다 */
export function toggleSort(s: ComponentInput, o: ControlOption, on: boolean): ComponentInput {
  if (!s.sort) return s;
  const rest = s.sort.options.filter((x) => x.value.trim() && !sameOption(o)(x));
  const options = on ? [...rest, o] : rest;
  return options.length ? { ...s, sort: { ...s.sort, options } } : s;
}

/** 지금 켜진 기능과 켤 수 없는 이유. byPath = 주소의 값으로 부르는 목록 (상품의 리뷰) */
export function featureState(api: ApiInput, s: ComponentInput, byPath = ''): { on: ListFeature[]; why: Partial<Record<ListFeature, string>> } {
  const a = analyzeScreen(api);
  const fields = searchFields(api, s);
  const pages = a.whole ? !!s.clientPages : a.paging === 'pages' && !s.noPages;
  const why: Partial<Record<ListFeature, string>> = {};
  const words = fields.some((x) => x.kind === 'search');
  if (byPath && !a.whole) why.search = `주소의 값(${byPath})으로 부르는 목록에는 붙일 수 없습니다.`;
  else if (!words && !a.whole) why.search = '검색어를 받는 요청 값이 없습니다.';
  if (byPath) why.filter = `주소의 값(${byPath})으로 부르는 목록에는 붙일 수 없습니다.`;
  else if (!fields.some((x) => x.kind === 'filter')) why.filter = '조건으로 쓸 요청 값이 없습니다.';
  if (!s.tabs && !tabHint(api)) why.tabs = '선택지가 정해진 요청 값이 없습니다.';
  if (!s.sort && !sortHint(api)) why.sort = '정렬 값을 받는 요청 값이 없습니다.';
  if (!a.whole && a.paging !== 'pages' && !a.more) why.pages = '페이지를 나눠 주는 API 가 아닙니다.';
  const on: Record<ListFeature, boolean> = {
    search: (!byPath && fields.some((x) => x.kind === 'search' && x.on)) || (!!a.whole && !!s.clientSearch),
    filter: fields.some((x) => x.kind === 'filter' && x.on),
    tabs: !!s.tabs,
    sort: !!s.sort,
    pages: pages || (!!s.more && !!a.more),
  };
  return { on: (Object.keys(on) as ListFeature[]).filter((k) => on[k] && !why[k]), why };
}

/** 기능 하나를 켜거나 끈다 */
export function setFeature(api: ApiInput, s: ComponentInput, f: ListFeature, on: boolean): ComponentInput {
  const a = analyzeScreen(api);
  if (f === 'search' || f === 'filter') {
    const has = searchFields(api, s).some((x) => x.kind === f);
    const next = has ? putFields(api, s, (x) => (x.kind === f ? on : x.on)) : s;
    return f === 'search' && a.whole ? { ...next, clientSearch: on } : next;
  }
  if (f === 'pages') {
    if (!on) return { ...s, more: false, clientPages: false, noPages: a.paging === 'pages' };
    return a.whole ? { ...s, clientPages: true } : a.paging === 'pages' ? { ...s, noPages: false } : { ...s, more: true };
  }
  const hint = f === 'tabs' ? tabHint(api) : sortHint(api);
  const plan = on && hint ? (f === 'tabs' ? controlPlan(hint, s.columns) : startControl(hint)) : null;
  const next = f === 'tabs' ? { ...s, tabs: plan } : { ...s, sort: plan };
  // 탭으로 고르는 값은 검색 조건에서 빠진다 — 남는 입력칸이 없으면 검색 조건을 끈다
  return { ...next, withSearch: next.withSearch && hasSearchFields(api, next.form, picked(next)) };
}
