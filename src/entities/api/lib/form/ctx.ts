/** 생성 문맥 — 입력 · 레벨 · 출력 방식 · 1단계 명세(Spec) · 이름 · 파일 경로 */
import { buildSpec } from '../../model/spec';
import { defaultApiSettings } from '../../model/defaults';
import type { Spec } from '../../model/spec.types';
import { lowerFirst, pascalCase } from '../naming';
import { positionalArgs } from '../args';
import { enabledArgs } from '../queryOptions';
import { formPathOf, pathOf, structureOf, type StructureId, type StructureRule } from '@/shared/config/structure';
import { directSpec, importSpec } from '@/shared/lib/modulePath';
import { loadStructure } from '@/shared/lib/project';
import type { FlavorKind, FormInput, FormSettings, StoreKind } from '../../model/form.types';
import type { Level, Variants } from '@/shared/lib/generator';
import { FLAVORS, STORES, UI_KITS } from '../../model/form.defaults';
import type { UsageFlavor } from '../viewKit';
import { fieldInfos, type FieldInfo, propInfos } from './fields';
import { isEditApi, isSelfEdit } from './source';

export interface Names {
  /** CreateProduct · ProductsSearch */
  base: string;
  /** createProduct */
  camel: string;
  /** CreateProductForm · ProductsSearchForm */
  form: string;
  values: string;
  /** createOrderFormWhen — 입력칸 조건 함수 모음 */
  when: string;
  data: string;
  errors: string;
  field: string;
  defaults: string;
  parse: string;
  schema: string;
  /** UpdateProductIds — 화면 props 로 받는 경로 값 */
  ids: string;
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
  /** CreateProductFormResult — 변경 API 의 응답 (onSuccess 로 넘긴다) */
  saved: string;
}

export interface Ctx {
  input: FormInput;
  settings: FormSettings;
  level: Level;
  flavor: FlavorKind;
  store: StoreKind;
  /** 화면 예시 부품 (UI 키트) — 기본 sharedUI */
  kit: UsageFlavor;
  spec: Spec;
  kind: FormInput['kind'];
  /** 입력칸이 없는 검색 조건 → 목록 화면 (화면 상태 = 고른 행) */
  list: boolean;
  /** 조회 훅의 enabled 조건 인자 (1단계 enabledBy — 예: accessToken). 화면이 props 로 받아 훅에 넘긴다. 없으면 '' */
  gate: string;
  n: Names;
  fields: FieldInfo[];
  /** 입력칸 대신 화면 props 로 받는 경로 값 (상품 ID 등) */
  ids: FieldInfo[];
  /** 입력칸이 하나도 없는 입력 폼 (경로 값만 있는 삭제 등) — 폼 값 · 검증 없이 버튼만 */
  bare: boolean;
  /** 폴더 구조 (1단계 API 연동의 구조를 따른다) */
  rule: StructureRule;
  /** 1단계 훅(입력 폼 = 변경 훅, 검색 = 조회 훅) · L1 API 함수를 from 파일에서 가져올 import 경로 */
  hookFrom: (from: string) => string;
  apiFrom: (from: string) => string;
  /** 생성 파일끼리의 import 경로 (from 파일 → to 파일) */
  imp: (from: string, to: string) => string;
  /** 생성 파일 경로 (구조 규칙표 shared/config/structure 의 form) */
  files: { model: string; hook: string; screen: string; slice: string; store: string; context: string; view: string; appStore: string; index: string | null };
  /** 폼 슬라이스 이름 (create-product) */
  slug: string;
}

/** 성공했을 때 응답을 onSuccess 로 넘기는지 — 응답이 없는(void) API 는 넘길 것이 없다 */
export const passesResult = (c: Pick<Ctx, 'kind' | 'spec'>) => c.kind === 'form' && c.spec.respKind !== 'void';

/** CreateProduct → create-product */
export const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2').toLowerCase();

export function makeNames(base0: string): Names {
  const base = pascalCase(base0) || 'Api';
  const camel = lowerFirst(base);
  const form = `${base}Form`;
  return {
    base,
    camel,
    form,
    values: `${form}Values`,
    when: `${lowerFirst(form)}When`,
    data: `${form}Data`,
    errors: `${form}Errors`,
    field: `${form}Field`,
    defaults: `${lowerFirst(form)}Defaults`,
    parse: `parse${form}`,
    schema: `${lowerFirst(form)}Schema`,
    ids: `${base}Ids`,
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
    saved: `${form}Result`,
  };
}

/**
 * structure 를 주지 않으면 1단계 "API 연동" 의 저장된 설정(폴더 구조)을 따른다.
 * 평면은 ⚙ 설정의 import 경로, 나머지는 파일 경로에서 import 를 계산한다 (shared/lib/modulePath).
 */
export function makeCtx(input: FormInput, settings: FormSettings, level: Level, variants: Variants = {}, structure?: StructureId): Ctx {
  const api = input.api!;
  const spec = buildSpec(api, defaultApiSettings(), level);
  const n = makeNames(input.name);
  const flavor = (FLAVORS.some((f) => f.value === variants.flavor) ? variants.flavor : FLAVORS[0].value) as FlavorKind;
  const store = (STORES.some((s) => s.value === variants.store) ? variants.store : STORES[0].value) as StoreKind;
  const kit = (UI_KITS.some((k) => k.value === variants.kit) ? variants.kit : UI_KITS[0].value) as UsageFlavor;
  const domain = spec.domain;
  const fill = (p: string) => p.replace(/\{domain\}/g, domain);
  const rule = structureOf(structure ?? loadStructure());
  const slug = kebab(n.base);
  const at = (kind: Parameters<typeof formPathOf>[1], name = '') => formPathOf(rule, kind, { f: slug, d: domain, name });
  const flat = rule.id === 'flat';
  const hookFile = pathOf(rule, input.kind === 'search' ? 'queries' : 'mutations', { d: domain })!;
  const apiFile = pathOf(rule, 'api', { d: domain })!;
  return {
    input,
    settings,
    level,
    flavor,
    store,
    kit,
    spec,
    kind: input.kind,
    list: input.kind === 'search' && fieldInfos(input).length === 0,
    gate: input.kind === 'search' ? spec.enabledBy : '',
    n,
    fields: fieldInfos(input),
    ids: propInfos(input),
    bare: input.kind === 'form' && fieldInfos(input).length === 0,
    rule,
    slug,
    hookFrom: (from) => (flat ? fill(input.kind === 'search' ? settings.queriesImportPath : settings.mutationsImportPath) : importSpec(rule, from, hookFile)),
    apiFrom: (from) => (flat ? fill(settings.apiImportPath) : importSpec(rule, from, apiFile)),
    imp: (from, to) => importSpec(rule, from, to),
    files: {
      model: at('model', `${n.camel}.form.ts`)!,
      hook: at('hook', `${n.hook}.ts`)!,
      screen: at('hook', `${n.screen}.ts`)!,
      slice: at('store', `${n.camel}.slice.ts`)!,
      store: at('store', `${n.camel}.store.ts`)!,
      context: at('store', `${n.camel}.context.tsx`)!,
      view: at('view', `${n.view}.tsx`)!,
      appStore: at('appStore')!,
      index: at('index'),
    },
  };
}

/**
 * app/store.ts 가 화면 상태 슬라이스를 가져올 경로 — 폼 슬라이스에 공개 API 가 있으면 그것(@/features/create-product),
 * 없으면 슬라이스 파일을 바로 (1단계 도메인 폴더의 index.ts 에는 슬라이스가 없으므로)
 */
export const appSliceSpec = (c: Ctx) => (c.files.index ? c.imp(c.files.appStore, c.files.slice) : directSpec(c.files.appStore, c.files.slice));

/** 화면 상태 훅(use…Screen)이 놓이는 파일 · 감쌀 Provider (L2+ — 화면 상태 방식마다 다르다) */
export function screenHookOf(c: Ctx): { path: string; provider?: string } {
  if (c.store === 'zustand') return { path: c.files.store };
  if (c.store === 'context') return { path: c.files.context, provider: c.n.provider };
  return { path: c.files.screen };
}

/**
 * 화면 상태 훅이 createSlice 방식의 타입 훅(useAppDispatch · useAppSelector)을 app/store.ts 에서 가져오는지.
 * FSD 는 features 가 app 을 가져올 수 없어(위 계층) react-redux 훅을 쓴다 — 슬라이스 selectors 가 타입을 갖고 있어 타입은 그대로 맞는다
 */
export const typedReduxHooks = (c: Ctx) => c.store === 'slice' && c.rule.id !== 'fsd';

/**
 * 1단계 훅 · 함수 인자 모양
 * - tuple: L1 API 함수 · L2~3 조회 훅 (위치 인자)
 * - object: L2~3 변경 훅 (위치 인자 이름 = 객체 키) · L4+ (Params 객체 하나)
 * 키 · 원소는 { name, from } — from = 'param' (경로 · 쿼리 · body 행) | 'body' (본문 객체) | 'gate' (L2~3 조회 훅의 enabled 조건 인자 — 필수 인자 뒤에 낀다)
 */
export interface ArgShape {
  /** tuple: 위치 인자 · object: 객체 하나 · single: 값 하나 그대로 (L2~3 변경 훅의 인자가 하나일 때) · none: 없음 */
  mode: 'tuple' | 'object' | 'single' | 'none';
  items: { name: string; from: 'param' | 'body' | 'gate' }[];
  /** L4+ 처럼 본문 필드를 펼쳐 넣는다 */
  flatBody: boolean;
}

/** 처음 값(initial)을 받을 수 있는 폼 — 경로 값으로 한 항목을, 또는 자기 것(/members/me)을 고치는 화면 */
export const takesInitial = (c: Ctx) => !c.bare && c.kind === 'form' && !!c.input.api && (c.ids.length > 0 ? isEditApi(c.input.api) : isSelfEdit(c.input.api));

export function argShape(c: Ctx): ArgShape {
  const s = c.spec;
  if (s.bodyMode === 'exampleWhole') return { mode: 'none', items: [], flatBody: false };
  if (c.level >= 4) {
    // L4+: 경로 · 쿼리 · body 행 · 본문 필드 모두 Params 객체 하나에 (본문 필드는 펼침)
    if (!s.paramsArgType) return { mode: 'none', items: [], flatBody: true };
    return { mode: 'object', items: [...s.posArgs, ...(s.bodyMode === 'rows' ? s.bodyRows : [])].map((r) => ({ name: r.name, from: 'param' as const })), flatBody: true };
  }
  // L2~3 조회 훅은 enabled 조건 인자를 위치 인자로 받는다 (1단계 positionalArgs 와 같은 자리)
  const gate = c.level >= 2 && c.gate ? enabledArgs(s) : [];
  const list = positionalArgs(s, gate).map((a) => ({
    name: a.name,
    from: (gate.some((g) => g.name === a.name) ? 'gate' : a.name === 'body' && s.bodyMode === 'exampleFields' ? 'body' : 'param') as 'param' | 'body' | 'gate',
  }));
  if (!list.length) return { mode: 'none', items: [], flatBody: false };
  const tuple = c.level === 1 || c.kind === 'search';
  if (tuple) return { mode: 'tuple', items: list, flatBody: false };
  return { mode: list.length === 1 ? 'single' : 'object', items: list, flatBody: false };
}

/**
 * enabled 조건 인자(gate)를 화면 props 로 — 값을 어디서 가져올지(로그인 스토어 · 상위 화면)는 쓰는 쪽이 정한다.
 * decl: props 타입 선언 줄, sig: 컴포넌트 인자, pass: JSX 로 넘기는 속성 (gate 가 없으면 모두 빈 값)
 */
export function gateProps(c: Ctx): { decl: string[]; sig: string; pass: string } {
  if (!c.gate) return { decl: [], sig: '', pass: '' };
  const type = `${c.n.view}Props`;
  return {
    decl: [
      `export interface ${type} {`,
      `  /** 조회 조건 (1단계 enabled 조건) — ${c.spec.enabledByType === 'boolean' ? 'true 일 때만 요청한다' : '비어 있으면 요청하지 않는다'}. 로그인 상태 · 상위 화면 등에서 넘긴다 */`,
      `  ${c.gate}: ${c.spec.enabledByType};`,
      `}`,
      '',
    ],
    sig: `{ ${c.gate} }: ${type}`,
    pass: ` ${c.gate}={${c.gate}}`,
  };
}
