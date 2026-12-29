/** 모듈끼리 · 페이지와 잇기 — 어느 항목인지(ID)를 어디서 받는지, 누르거나 저장한 뒤 어디로 가는지 */
import { analyzeScreen, type ApiInput, buildSpec, defaultApiSettings, type FieldAccess, propInfos, formFromApi, defaultFormInput, unwrap } from '@/entities/api';
import type { ModuleInput, ModuleItem, SitePage } from '../model/types';
import { paramOf } from './ctx';
import { allItems } from './env';

export const pageItems = (p: SitePage) => allItems(p.areas.flatMap((a) => a.items));
export const apiOf = (v: ModuleInput, m: ModuleItem, slot = 'main'): ApiInput | null => v.apis[m.apis[slot]] ?? null;

/** 이 API 가 화면 밖에서 받아야 하는 항목 값 — 조회는 경로 값, 변경은 폼이 props 로 받는 경로 값 */
export function itemKeys(api: ApiInput): { key: string; num: boolean }[] {
  if (api.purpose === 'mutation') return propInfos({ ...defaultFormInput(), ...formFromApi(api) }).map((i) => ({ key: i.key, num: i.f.type === 'number' }));
  return buildSpec(api, defaultApiSettings(), 3).pathParams.map((p) => ({ key: p.name, num: p.type === 'number' }));
}

/** 항목 값을 받는 곳 — 같은 페이지의 목록에서 고른 값이 먼저, 없으면 주소의 값 */
export function idSource(p: SitePage, m: ModuleItem): { from: 'picked'; list: ModuleItem } | { from: 'page'; name: string } | null {
  const list = pageItems(p).find((x) => x.after.go === 'item' && x.after.to === m.id && x.id !== m.id);
  if (list) return { from: 'picked', list };
  const name = paramOf(p.url);
  return name ? { from: 'page', name } : null;
}

/** 페이지에서 항목 값으로 여는 모듈의 API — 목록의 어느 필드를 넘길지 정하는 데 쓴다 */
export const itemApi = (v: ModuleInput, p: SitePage): ApiInput | null => pageItems(p).map((m) => apiOf(v, m)).find((a): a is ApiInput => !!a && itemKeys(a).length === 1 && analyzeScreen(a).kind !== 'list') ?? null;

const isId = (f: FieldAccess) => f.path.length === 1 && f.shape.kind === 'prim' && f.shape.t !== 'boolean';

/** 목록의 행에서 넘길 필드 — 갈 곳의 상세가 받는 값과 맞는 것, 없으면 행 ID */
export function rowLink(list: ApiInput, target: ApiInput | null, param: string): { fnName: string; param: string; field: string } | null {
  const a = analyzeScreen(list, target ? [list, target] : [list]);
  if (a.kind !== 'list') return null;
  if (a.detail) return a.detail;
  const key = target ? itemKeys(target)[0]?.key : param;
  const f = a.fields.find((x) => isId(x) && [key, param].includes(x.key)) ?? a.fields.find((x) => isId(x) && x.key === a.idKey);
  return f ? { fnName: target?.fnName ?? '상세', param: key ?? param, field: f.key } : null;
}

/** 저장한 뒤 갈 페이지에 넘길 응답 필드 — 등록 응답의 noticeId */
export function resultField(api: ApiInput, param: string): { key: string; nullable: boolean } | null {
  const spec = buildSpec(api, defaultApiSettings(), 3);
  const root = spec.respModel?.root;
  if (spec.respKind !== 'json' || root?.kind !== 'object') return null;
  const ids = root.fields.map((f) => ({ f, u: unwrap(f.shape) })).filter(({ u }) => u.shape.kind === 'prim' && u.shape.t !== 'boolean');
  const hit = ids.find(({ f }) => f.key.toLowerCase() === param.toLowerCase()) ?? ids.find(({ f }) => /^id$|Id$/.test(f.key));
  return hit ? { key: hit.f.key, nullable: !!hit.f.optional || hit.u.nullable } : null;
}
