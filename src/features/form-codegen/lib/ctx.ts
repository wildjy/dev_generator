/** 생성 문맥 — 입력 · 레벨 · 출력 방식 · 1단계 명세(Spec) · 이름 · 파일 경로 */
import { buildSpec, defaultApiSettings, lowerFirst, pascalCase, positionalArgs, type Spec } from '@/entities/api';
import type { FormInput, FormSettings } from '../model/form';
import type { Level, Variants } from '@/shared/lib/generator';
import { type FlavorKind, type StoreKind, FLAVORS, STORES } from '../model/constants';
import { fieldInfos, type FieldInfo } from './fields';

export interface Names {
  /** CreateProduct · ProductsSearch */
  base: string;
  /** createProduct */
  camel: string;
  /** CreateProductForm · ProductsSearchForm */
  form: string;
  values: string;
  data: string;
  errors: string;
  field: string;
  defaults: string;
  parse: string;
  schema: string;
  args: string;
  toArgs: string;
  toValues: string;
  hook: string;
  screen: string;
  state: string;
  slice: string;
  store: string;
  provider: string;
  view: string;
  result: string;
}

export interface Ctx {
  input: FormInput;
  settings: FormSettings;
  level: Level;
  flavor: FlavorKind;
  store: StoreKind;
  spec: Spec;
  kind: FormInput['kind'];
  /** 입력칸이 없는 검색 조건 → 목록 화면 (화면 상태 = 고른 행) */
  list: boolean;
  n: Names;
  fields: FieldInfo[];
  /** 훅 · 함수 import 경로 */
  hookFrom: string;
  apiFrom: string;
  /** 폼 모델 파일 (model/ 기준 상대 import) */
  files: { model: string; hook: string; screen: string; slice: string; store: string; context: string; view: string; appStore: string };
}

export function makeNames(base0: string): Names {
  const base = pascalCase(base0) || 'Api';
  const camel = lowerFirst(base);
  const form = `${base}Form`;
  return {
    base,
    camel,
    form,
    values: `${form}Values`,
    data: `${form}Data`,
    errors: `${form}Errors`,
    field: `${form}Field`,
    defaults: `${lowerFirst(form)}Defaults`,
    parse: `parse${form}`,
    schema: `${lowerFirst(form)}Schema`,
    args: `${base}Args`,
    toArgs: `to${base}Args`,
    toValues: `to${form}Values`,
    hook: `use${form}`,
    screen: `use${base}Screen`,
    state: `${base}State`,
    // 라이브러리 이름(createSlice 등)과 겹치지 않게
    slice: `${camel}${camel === 'create' ? 'Form' : ''}Slice`,
    store: `use${base}Store`,
    provider: `${base}Provider`,
    view: `${base}View`,
    result: `${base}Result`,
  };
}

export function makeCtx(input: FormInput, settings: FormSettings, level: Level, variants: Variants = {}): Ctx {
  const api = input.api!;
  const spec = buildSpec(api, defaultApiSettings(), level);
  const n = makeNames(input.name);
  const flavor = (FLAVORS.some((f) => f.value === variants.flavor) ? variants.flavor : FLAVORS[0].value) as FlavorKind;
  const store = (STORES.some((s) => s.value === variants.store) ? variants.store : STORES[0].value) as StoreKind;
  const domain = spec.domain;
  const fill = (p: string) => p.replace(/\{domain\}/g, domain);
  return {
    input,
    settings,
    level,
    flavor,
    store,
    spec,
    kind: input.kind,
    list: input.kind === 'search' && fieldInfos(input).length === 0,
    n,
    fields: fieldInfos(input),
    hookFrom: fill(input.kind === 'search' ? settings.queriesImportPath : settings.mutationsImportPath),
    apiFrom: fill(settings.apiImportPath),
    files: {
      model: `model/${n.camel}.form.ts`,
      hook: `model/${n.hook}.ts`,
      screen: `model/${n.screen}.ts`,
      slice: `model/${n.camel}.slice.ts`,
      store: `model/${n.camel}.store.ts`,
      context: `model/${n.camel}.context.tsx`,
      view: `ui/${n.view}.tsx`,
      appStore: `app/store.ts`,
    },
  };
}

/** 같은 폴더(model/) 안 파일 import 경로 */
export const local = (path: string) => `./${path.replace(/^model\//, '').replace(/\.tsx?$/, '')}`;
/** ui/ 에서 model/ 파일 import 경로 */
export const fromUi = (path: string) => `../${path.replace(/\.tsx?$/, '')}`;

/**
 * 1단계 훅 · 함수 인자 모양
 * - tuple: L1 API 함수 · L2~3 조회 훅 (위치 인자)
 * - object: L2~3 변경 훅 (위치 인자 이름 = 객체 키) · L4+ (Params 객체 하나)
 * 키 · 원소는 { name, from } — from = 'param' (경로 · 쿼리 · body 행) | 'body' (본문 객체)
 */
export interface ArgShape {
  /** tuple: 위치 인자 · object: 객체 하나 · single: 값 하나 그대로 (L2~3 변경 훅의 인자가 하나일 때) · none: 없음 */
  mode: 'tuple' | 'object' | 'single' | 'none';
  items: { name: string; from: 'param' | 'body' }[];
  /** L4+ 처럼 본문 필드를 펼쳐 넣는다 */
  flatBody: boolean;
}

export function argShape(c: Ctx): ArgShape {
  const s = c.spec;
  if (s.bodyMode === 'exampleWhole') return { mode: 'none', items: [], flatBody: false };
  if (c.level >= 4) {
    // L4+: 경로 · 쿼리 · body 행 · 본문 필드 모두 Params 객체 하나에 (본문 필드는 펼침)
    if (!s.paramsArgType) return { mode: 'none', items: [], flatBody: true };
    return { mode: 'object', items: [...s.posArgs, ...(s.bodyMode === 'rows' ? s.bodyRows : [])].map((r) => ({ name: r.name, from: 'param' as const })), flatBody: true };
  }
  const list = positionalArgs(s).map((a) => ({ name: a.name, from: (a.name === 'body' && (s.bodyMode === 'exampleFields') ? 'body' : 'param') as 'param' | 'body' }));
  if (!list.length) return { mode: 'none', items: [], flatBody: false };
  const tuple = c.level === 1 || c.kind === 'search';
  if (tuple) return { mode: 'tuple', items: list, flatBody: false };
  return { mode: list.length === 1 ? 'single' : 'object', items: list, flatBody: false };
}
