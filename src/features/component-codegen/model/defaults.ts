import { type ApiInput, analyzeScreen, pascalCase, singular } from '@/entities/api';
import type { ComponentInput, ComponentSettings } from './types';

export const defaultComponentInput = (): ComponentInput => ({
  api: null,
  name: '',
  description: '',
  columns: [],
  detail: null,
  linkDetail: true,
  pageSize: 20,
});

export const defaultComponentSettings = (): ComponentSettings => ({
  apiImportPath: '../api',
  queriesImportPath: '../queries/{domain}.queries',
  sharedUiPath: '@/shared/ui/sharedUI',
});

/** 이름 바탕 — getProducts → ProductList, getProduct → ProductDetail, getOrderList → OrderList */
export function screenName(api: ApiInput, kind: 'list' | 'detail'): string {
  const fn = pascalCase(api.fnName) || pascalCase(api.domain) || 'Api';
  const rest = fn.replace(/^(Get|Fetch|Search|Find|List|Query|Load)(?=[A-Z]|$)/, '').replace(/(List|Detail|Info)$/, '') || pascalCase(api.domain) || fn;
  return `${singular(rest)}${kind === 'list' ? 'List' : 'Detail'}`;
}

/** API → 입력 (분석 결과로 이름 · 설계표 · 이어지는 상세를 채운다). stack = 함께 쌓인 API */
export function componentFromApi(api: ApiInput, stack: ApiInput[]): Omit<ComponentInput, 'pageSize' | 'linkDetail'> {
  const a = analyzeScreen(api, stack);
  return {
    api,
    name: a.kind === 'none' ? screenName(api, 'list') : screenName(api, a.kind),
    description: api.description,
    columns: a.columns,
    detail: a.detail ?? null,
  };
}
