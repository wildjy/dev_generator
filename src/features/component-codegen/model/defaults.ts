import { type ApiInput, analyzeScreen, isPagingParam, apiItemKey, defaultFormInput, FLAVORS, formBaseName, formFromApi, type FormInput, mergeFormApi, pascalCase, singular, STORES } from '@/entities/api';
import type { ComponentInput, ComponentSettings } from './types';

export const defaultComponentInput = (): ComponentInput => ({
  api: null,
  name: '',
  description: '',
  columns: [],
  detail: null,
  linkDetail: true,
  pageSize: 20,
  form: null,
  withSearch: false,
  flavor: FLAVORS[0].value,
  store: STORES[0].value,
});

export const defaultComponentSettings = (): ComponentSettings => ({
  apiImportPath: '../api',
  queriesImportPath: '../queries/{domain}.queries',
  sharedUiPath: '@/shared/ui/sharedUI',
});

/** 이름 바탕 — getProducts → ProductList, getProduct → ProductDetail, getOrderList → OrderList, createProduct → CreateProductForm */
export function screenName(api: ApiInput, kind: 'list' | 'detail' | 'form' | 'file'): string {
  if (kind === 'form') return `${formBaseName(api, 'form')}Form`;
  const fn = pascalCase(api.fnName) || pascalCase(api.domain) || 'Api';
  const rest = fn.replace(/^(Get|Fetch|Search|Find|List|Query|Load)(?=[A-Z]|$)/, '').replace(/(List|Detail|Info)$/, '') || pascalCase(api.domain) || fn;
  return `${singular(rest)}${kind === 'list' ? 'List' : kind === 'file' ? 'Viewer' : 'Detail'}`;
}

/**
 * 입력 · 검색 화면의 입력칸 — 2단계에 저장된 입력이 같은 API 면 그것(라벨 · 입력칸 종류 · 규칙을 다듬은 값), 아니면 API 에서 새로.
 * API 사본은 지금 것으로 맞춘다
 */
export function formFor(api: ApiInput, saved?: FormInput | null): FormInput {
  if (saved?.api && apiItemKey(saved.api) === apiItemKey(api) && saved.kind === (api.purpose === 'query' ? 'search' : 'form')) return mergeFormApi(saved, api);
  return { ...defaultFormInput(), ...formFromApi(api) };
}

/** 검색 조건에 쓸 입력칸이 있는지 — 화면이 정하는 페이지 · 크기 · 정렬 · 커서는 빼고 센다 */
export function hasSearchFields(api: ApiInput, form: FormInput | null): boolean {
  if (!form || api.purpose !== 'query') return false;
  const a = analyzeScreen(api);
  const own = new Set([a.pageParam?.name, a.sizeParam?.name].filter(Boolean));
  return form.fields.some((f) => f.name.trim() && !own.has(f.name.trim()) && !isPagingParam(f.name.trim()));
}

/** API → 입력 (분석 결과로 이름 · 설계표 · 이어지는 상세 · 입력칸을 채운다). stack = 함께 쌓인 API, saved = 2단계에 저장된 입력 */
export function componentFromApi(api: ApiInput, stack: ApiInput[], saved?: FormInput | null): Omit<ComponentInput, 'pageSize' | 'linkDetail' | 'flavor' | 'store'> {
  const a = analyzeScreen(api, stack);
  const form = a.kind === 'form' || a.kind === 'list' ? formFor(api, saved) : null;
  return {
    api,
    name: a.kind === 'none' ? screenName(api, 'list') : screenName(api, a.kind),
    description: api.description,
    columns: a.columns,
    detail: a.detail ?? null,
    form,
    withSearch: a.kind === 'list' && hasSearchFields(api, form),
  };
}
