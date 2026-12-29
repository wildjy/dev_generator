/**
 * 수정 화면의 지금 값 — 같은 자원의 상세 조회 API 를 찾아 응답을 입력칸 값으로 옮긴다.
 * (PUT /products/{productId} ← GET /products/{productId}). 3단계 입력 화면이 쓴다.
 */
import { defaultApiSettings } from '../../model/defaults';
import type { Field, Shape } from '../../model/shape';
import { buildSpec } from '../../model/spec';
import type { Spec } from '../../model/spec.types';
import type { ApiInput } from '../../model/types';
import type { Level } from '@/shared/lib/generator';
import { positionalArgs } from '../args';
import { screenKey } from '../queryKey';
import { inlineQueryOptions } from '../queryOptions';
import { listOf, unwrap } from '../respView';
import type { Ctx } from './ctx';
import { type FieldInfo, isIdent, printObject, propKey, tree } from './fields';
import { formFromApi } from './fromApi';

/** 지금 값을 채워 여는 화면이 될 수 있는 변경 API — PUT · PATCH, POST 는 이름이 수정일 때 */
export const isEditApi = (api: ApiInput) => api.purpose === 'mutation' && (['PUT', 'PATCH'].includes(api.method) || (api.method === 'POST' && /^(update|edit|modify|change)/i.test(api.fnName)));

/** 주소 값 없이 자기 것을 고치는 API (PUT /members/me) — 여러 항목을 한꺼번에 바꾸는 것(orderIds)은 아니다 */
export const isSelfEdit = (api: ApiInput) => isEditApi(api) && !paramsOf(pathOnly(api.url)).length && !formFromApi(api).fields.some((f) => /^ids$|Ids$/.test(f.name.trim()));

/** 주소의 경로 부분 (메서드 · 호스트 · 쿼리 제외) */
const pathOnly = (url: string) => url.trim().replace(/^[A-Z]+\s+/, '').replace(/^https?:\/\/[^/]+/, '').split('?')[0].replace(/\/+$/, '');
const paramsOf = (path: string) => [...path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1].trim());
const shapeOf = (path: string) => path.replace(/\{[^}]+\}/g, '{}');

/** 응답에서 입력칸과 같은 이름의 필드 · 값이 비어 있을 수 있는지 (address.city 는 부모까지 본다) */
function find(root: Shape | undefined, path: string[]): { shape: Shape; parentMaybe: boolean; maybe: boolean } | undefined {
  let shape = root;
  let parentMaybe = false;
  for (const [k, key] of path.entries()) {
    const f: Field | undefined = shape?.kind === 'object' ? shape.fields.find((x) => x.key === key) : undefined;
    if (!f) return undefined;
    const u = unwrap(f.shape);
    const maybe = f.optional || u.nullable;
    if (k === path.length - 1) return { shape: u.shape, parentMaybe, maybe: maybe || parentMaybe };
    parentMaybe = maybe;
    shape = u.shape;
  }
  return undefined;
}

/** 응답 값 → 입력칸 값 식. 응답에 없거나 모양이 다르면 null (비밀번호 · 파일은 채우지 않는다) */
function valueExpr(i: FieldInfo, root: Shape | undefined): string | null {
  if (i.f.control === 'password' || i.isFile) return null;
  const hit = find(root, i.path);
  if (!hit) return null;
  const { shape: s, maybe } = hit;
  const v = i.path.reduce((o, k, n) => `${o}${n === 1 && hit.parentMaybe ? '?.' : isIdent(k) ? '.' : ''}${isIdent(k) ? k : `['${k}']`}`, 'data');
  if (i.isArr) {
    if (s.kind !== 'array' || unwrap(s.item).shape.kind !== 'prim') return null;
    const list = maybe ? `(${v} ?? [])` : v;
    return i.f.control === 'checks' ? `${list}.map(String)` : `${list}.join(', ')`;
  }
  if (s.kind !== 'prim') return null;
  if (i.f.type === 'boolean') return s.t === 'boolean' ? (maybe ? `${v} ?? false` : v) : null;
  if (s.t === 'boolean') return null;
  // 날짜 입력칸은 YYYY-MM-DD 만 받는다 (응답이 날짜 + 시각일 때)
  if (i.f.control === 'date') return maybe ? `${v}?.slice(0, 10) ?? ''` : `${v}.slice(0, 10)`;
  if (s.t === 'string') return maybe ? `${v} ?? ''` : v;
  return maybe ? `${v} == null ? '' : String(${v})` : `String(${v})`;
}

/**
 * 함께 쌓인 API 중 이 수정 API 의 지금 값을 주는 상세 조회 — 주소가 같은 것, 없으면 앞부분이 같은 것(PATCH /products/{id}/price ← GET /products/{id}).
 * 필수 쿼리 · enabled 조건이 따로 있으면 화면이 넣을 값을 몰라 뺀다. 입력칸과 겹치는 필드가 하나는 있어야 한다
 */
export function linkedSource(api: ApiInput, stack: ApiInput[]): ApiInput | null {
  if (!isEditApi(api)) return null;
  const path = pathOnly(api.url);
  const names = paramsOf(path);
  const own = formFromApi(api).fields.filter((f) => f.in !== 'path').map((f) => f.name.trim().split('.'));
  if (!names.length && !isSelfEdit(api)) return null;
  const fits = stack.filter((d) => {
    if (d.purpose !== 'query' || d.method !== 'GET' || d.enabledBy.trim() || d.params.some((p) => p.in === 'query' && p.required && p.name.trim())) return false;
    const dp = pathOnly(d.url);
    if (paramsOf(dp).length !== names.length || !`${shapeOf(path)}/`.startsWith(`${shapeOf(dp)}/`)) return false;
    const spec = buildSpec(d, defaultApiSettings(), 2);
    const root = spec.respModel?.root;
    return spec.respKind === 'json' && root?.kind === 'object' && !listOf(root) && own.some((p) => find(root, p));
  });
  return fits.sort((a, b) => pathOnly(b.url).length - pathOnly(a.url).length)[0] ?? null;
}

export interface SourcePlan {
  spec: Spec;
  /** 조회 줄 (const { data … } = …) */
  query: string;
  /** 응답 → 입력칸 값 객체의 줄 */
  initial: string[];
  /** 응답에 없어 기본값으로 시작하는 입력칸 라벨 */
  missing: string[];
}

/** 상세 조회를 부르는 줄과 입력칸 값 — 경로 값이 화면 props 가 아니면(2단계에서 끔) null */
export function sourcePlan(c: Ctx, source: ApiInput, level: Level): SourcePlan | null {
  const api = c.input.api;
  if (!api || c.kind !== 'form' || c.bare) return null;
  const spec = buildSpec(source, defaultApiSettings(), level);
  const renamed = c.spec.pathRenamed ?? {};
  const mine = paramsOf(pathOnly(api.url));
  const theirs = paramsOf(pathOnly(source.url));
  // 경로 값은 이름이 달라도(id ↔ productId) 자리로 맞춘다
  const args = new Map<string, string>();
  for (const [k, name] of theirs.entries()) {
    const id = c.ids.find((i) => i.key === (renamed[mine[k]] || mine[k]));
    const row = source.params.find((p) => p.in === 'path' && p.name.trim() === name);
    if (!id) return null;
    const same = !row || row.type === id.f.type;
    args.set(name, same ? id.key : row.type === 'number' ? `Number(${id.key})` : `String(${id.key})`);
  }
  const picked = 'const { data, isError, isFetching, error, refetch } =';
  const list = positionalArgs(spec).flatMap((a) => args.get(a.name) ?? []);
  const object = `{ ${[...args].map(([k, v]) => (k === v ? k : `${propKey(k)}: ${v}`)).join(', ')} }`;
  const query =
    level === 1
      ? `  ${picked} useQuery({ queryKey: ${screenKey(spec, list)}, queryFn: () => ${spec.fnName}(${list.join(', ')})${inlineQueryOptions(spec)} });`
      : `  ${picked} ${spec.hookName}(${level >= 4 ? object : list.join(', ')});`;
  const root = spec.respModel?.root;
  // 고르지 않은 선택 파일은 요청에서 빠져 서버 값이 그대로다
  const missing = c.fields.filter((i) => valueExpr(i, root) === null && !(i.isFile && i.optional)).map((i) => i.label);
  const initial = printObject(tree(c.fields), (i) => `${propKey(i.path[i.path.length - 1])}: ${valueExpr(i, root) ?? i.defaultLit}`, '    ');
  return { spec, query, initial, missing };
}
