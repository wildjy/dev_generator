/**
 * 폴더 구조 규칙표 — 생성 파일을 어디에 넣을지 (구조마다 경로 템플릿).
 * 생성기는 이 표로 파일 경로를 정하고, import 는 경로에서 계산한다 (shared/lib/modulePath).
 * 고른 구조는 프레임 공통 설정(shared/lib/project — project:structure)에 두고, 모든 단계가 같은 값을 따른다.
 *
 * 템플릿 자리: {d} = 도메인(product), {kind} = queries · mutations, {name} = 컴포넌트 이름 (폼 파일은 확장자까지 — createProduct.form.ts)
 * {f} = 폼 슬라이스(create-product — 2단계 상태 · 폼의 이름을 케밥으로)
 * null = 그 구조에서는 따로 파일을 만들지 않는다 (평면: 한 파일 안에 둔다)
 */
export type StructureId = 'fsd' | 'domain' | 'layer' | 'flat';

export type FileKind =
  /** 요청 · 응답 타입 */
  | 'types'
  /** 요청 함수 (xxxApi) */
  | 'api'
  /** 조회 훅 · queryKeys · queryOptions */
  | 'queries'
  /** 변경 훅 */
  | 'mutations'
  /** L1 — 훅을 바로 쓰는 컴포넌트 (.tsx) */
  | 'component'
  /** L5 — 엔드포인트 상수 */
  | 'endpoints'
  /** L5 — 런타임 타입 가드 */
  | 'guards'
  /** 도메인 공개 API (export *) */
  | 'index'
  /** L4+ — 공통 응답 래퍼 ApiResponse */
  | 'response'
  /** L5 — 응답 모양 경고 warnShape */
  | 'warn'
  /** 실사용 화면 (API 테스트) */
  | 'view';

/** 3단계 UI 컴포넌트 파일 종류 */
export type ScreenFileKind =
  /** 데이터를 불러와 그리는 화면 (ProductList.tsx) */
  | 'view'
  /** 표시 규칙 · 뷰모델 (코드 → 라벨 · 배지 색 맵, API 값 → 표시 값) */
  | 'model'
  /** 화면 슬라이스 공개 API (export *) — 화면마다 슬라이스를 따로 두는 구조만 */
  | 'index'
  /** 숫자 · 날짜 표기 함수 (여러 화면이 같이 쓴다). null = 표시 규칙 파일 안에 둔다 */
  | 'format';

/** 2단계 상태 · 폼 파일 종류 */
export type FormFileKind =
  /** 폼 모델 (값 · 기본값 · 검증 · 요청 값 변환) */
  | 'model'
  /** 폼 훅 · 화면 상태 훅 (use…Form · use…Screen) */
  | 'hook'
  /** 화면 상태 store (createSlice · zustand · createContext) */
  | 'store'
  /** 화면 예시 (…View.tsx) */
  | 'view'
  /** 폼 슬라이스 공개 API (export *) — 폼마다 슬라이스를 따로 두는 구조만 */
  | 'index'
  /** createSlice 방식의 store 구성 (makeStore · 타입 훅) */
  | 'appStore';

/** 4단계 페이지 파일 종류 (Next.js App Router) */
export type PageFileKind =
  /** 라우트 파일 — {r} 주소 폴더 + page.tsx · error.tsx */
  | 'route'
  /** 페이지 컴포넌트 (ProductListPage.tsx) */
  | 'view'
  /** 페이지 슬라이스 공개 API — 페이지마다 슬라이스를 따로 두는 구조만 */
  | 'index'
  /** 경로 상수 · 주소 값 해석 ({d}.routes.ts) */
  | 'routes'
  /** 루트의 빈 pages 폴더를 남기는 안내 파일 — Next.js 가 src/pages 를 예전 방식 라우터로 읽지 않게 */
  | 'keep';

export interface StructureRule {
  id: StructureId;
  label: string;
  /** 짧은 이름 (헤더 버튼 · 칩) */
  short: string;
  /** 이름 옆 배지 (기본 · 예전 방식) */
  tag?: string;
  /** 핵심 한 줄 — 이 구조가 무엇으로 폴더를 나누는가 */
  tagline: string;
  /** 특징 2~3개 (짧게) */
  points: string[];
  /** 이런 팀에 */
  when: string;
  /** 도메인 폴더(공개 API index.ts 가 있는 곳) — 이 폴더 밖에서는 '@/…' 로 가져온다. 없으면 도메인 폴더 없음 */
  slice: string | null;
  paths: Record<FileKind, string | null>;
  /** 2단계 폼 슬라이스 폴더 (폼마다 따로 — 공개 API index.ts 가 있는 곳). 없으면 1단계 도메인 폴더 안이나 종류별 폴더에 둔다 */
  formSlice: string | null;
  /** 2단계 상태 · 폼 파일 경로 */
  form: Record<FormFileKind, string | null>;
  /** 3단계 화면 슬라이스 폴더 (화면마다 따로 — 공개 API index.ts 가 있는 곳). 없으면 1단계 도메인 폴더 안이나 종류별 폴더에 둔다 */
  screenSlice: string | null;
  /** 3단계 UI 컴포넌트 파일 경로 ({f} = 화면 이름 케밥 · {d} 도메인 · {name} 파일 이름) */
  screen: Record<ScreenFileKind, string | null>;
  /** 4단계 페이지 슬라이스 폴더 (페이지마다 따로). 없으면 화면과 같은 폴더에 둔다 */
  pageSlice: string | null;
  /** 4단계 페이지 파일 경로 ({r} 주소 폴더 · {f} 페이지 이름 케밥 · {d} 도메인 · {name} 파일 이름) */
  page: Record<PageFileKind, string | null>;
  /** 5단계 목 데이터 · 요청 처리 · 테스트 준비 폴더 — 계층(FSD) 밖. 테스트 파일은 1단계 코드 옆에 둔다 */
  mocks: string;
}

export const STRUCTURES: StructureRule[] = [
  {
    id: 'fsd',
    label: 'FSD (기본)',
    short: 'FSD',
    tag: '기본',
    tagline: '계층으로 나눔 — API 는 entities, 폼은 features',
    points: ['상품 타입 · API · 조회 훅은 entities/product 한 곳에', '폼 · 화면은 기능마다 따로 — features/create-product', '다른 폴더에서는 index.ts(공개 API)로만 가져옴'],
    when: 'Feature-Sliced Design 을 쓰거나 도입하려는 팀',
    slice: 'src/entities/{d}',
    paths: {
      types: 'src/entities/{d}/model/{d}.types.ts',
      api: 'src/entities/{d}/api/{d}.api.ts',
      queries: 'src/entities/{d}/model/{d}.queries.ts',
      mutations: 'src/entities/{d}/model/{d}.mutations.ts',
      component: 'src/entities/{d}/ui/{d}.{kind}.tsx',
      endpoints: 'src/entities/{d}/config/{d}.endpoints.ts',
      guards: 'src/entities/{d}/lib/{d}.guards.ts',
      index: 'src/entities/{d}/index.ts',
      response: 'src/shared/api/response.ts',
      warn: 'src/shared/lib/warnShape.ts',
      view: 'src/entities/{d}/ui/{name}.tsx',
    },
    formSlice: 'src/features/{f}',
    form: {
      model: 'src/features/{f}/model/{name}',
      hook: 'src/features/{f}/model/{name}',
      store: 'src/features/{f}/model/{name}',
      view: 'src/features/{f}/ui/{name}',
      index: 'src/features/{f}/index.ts',
      appStore: 'src/app/store.ts',
    },
    screenSlice: 'src/widgets/{f}',
    screen: {
      view: 'src/widgets/{f}/ui/{name}',
      model: 'src/widgets/{f}/model/{name}',
      index: 'src/widgets/{f}/index.ts',
      format: 'src/shared/lib/format.ts',
    },
    pageSlice: 'src/pages/{f}',
    page: {
      route: 'app/{r}{name}',
      view: 'src/pages/{f}/ui/{name}',
      index: 'src/pages/{f}/index.ts',
      routes: 'src/shared/config/{name}',
      keep: 'pages/README.md',
    },
    mocks: 'src/mocks',
  },
  {
    id: 'domain',
    label: '도메인 폴더형',
    short: '도메인 폴더형',
    tagline: '도메인 하나 = 폴더 하나',
    points: ['상품의 API · 훅 · 폼 · 화면이 모두 features/product 안에', '그 안에서 api · types · hooks · forms · components 로 나눔 (bulletproof-react 방식)'],
    when: '기능(도메인)별로 폴더를 나누는 팀 — 실무에서 흔한 방식',
    slice: 'src/features/{d}',
    paths: {
      types: 'src/features/{d}/types/{d}.types.ts',
      api: 'src/features/{d}/api/{d}.api.ts',
      queries: 'src/features/{d}/hooks/{d}.queries.ts',
      mutations: 'src/features/{d}/hooks/{d}.mutations.ts',
      component: 'src/features/{d}/components/{d}.{kind}.tsx',
      endpoints: 'src/features/{d}/config/{d}.endpoints.ts',
      guards: 'src/features/{d}/utils/{d}.guards.ts',
      index: 'src/features/{d}/index.ts',
      response: 'src/types/api.ts',
      warn: 'src/utils/warnShape.ts',
      view: 'src/features/{d}/components/{name}.tsx',
    },
    formSlice: null,
    form: {
      model: 'src/features/{d}/forms/{name}',
      hook: 'src/features/{d}/hooks/{name}',
      store: 'src/features/{d}/stores/{name}',
      view: 'src/features/{d}/components/{name}',
      index: null,
      appStore: 'src/app/store.ts',
    },
    screenSlice: null,
    screen: {
      view: 'src/features/{d}/components/{name}',
      model: 'src/features/{d}/utils/{name}',
      index: null,
      format: 'src/utils/format.ts',
    },
    pageSlice: null,
    page: {
      route: 'src/app/{r}{name}',
      view: 'src/features/{d}/components/{name}',
      index: null,
      routes: 'src/config/{name}',
      keep: null,
    },
    mocks: 'src/mocks',
  },
  {
    id: 'layer',
    label: '레이어형',
    short: '레이어형',
    tagline: '종류별 폴더 — 도메인은 파일 이름으로 구분',
    points: ['types · apis · hooks · forms · components 아래에 product 파일', '도메인 폴더 · index.ts 없이 파일을 바로 가져옴'],
    when: '작은 프로젝트 · 종류별 폴더에 익숙한 팀 — 가장 흔한 방식',
    slice: null,
    paths: {
      types: 'src/types/{d}.types.ts',
      api: 'src/apis/{d}.api.ts',
      queries: 'src/hooks/queries/{d}.queries.ts',
      mutations: 'src/hooks/queries/{d}.mutations.ts',
      component: 'src/components/{d}/{d}.{kind}.tsx',
      endpoints: 'src/constants/{d}.endpoints.ts',
      guards: 'src/utils/{d}.guards.ts',
      index: null,
      response: 'src/types/api.ts',
      warn: 'src/utils/warnShape.ts',
      view: 'src/components/{d}/{name}.tsx',
    },
    formSlice: null,
    form: {
      model: 'src/forms/{name}',
      hook: 'src/hooks/forms/{name}',
      store: 'src/stores/{name}',
      view: 'src/components/{d}/{name}',
      index: null,
      appStore: 'src/app/store.ts',
    },
    screenSlice: null,
    screen: {
      view: 'src/components/{d}/{name}',
      model: 'src/utils/{name}',
      index: null,
      format: 'src/utils/format.ts',
    },
    pageSlice: null,
    page: {
      route: 'src/app/{r}{name}',
      view: 'src/components/{d}/{name}',
      index: null,
      routes: 'src/constants/{name}',
      keep: null,
    },
    mocks: 'src/mocks',
  },
  {
    id: 'flat',
    label: '평면 (예전 방식)',
    short: '평면',
    tag: '예전 방식',
    tagline: 'model · api · queries 세 폴더만 (src 없이)',
    points: ['API 함수는 모든 도메인을 api/index.ts 한 파일에', '상수 · 가드도 각 파일 안에, import 경로는 ⚙ 설정에서 직접'],
    when: '예전 출력과 같게 쓰거나 경로를 직접 정할 때',
    slice: null,
    paths: {
      types: 'model/{d}.types.ts',
      api: 'api/index.ts',
      queries: 'queries/{d}.queries.ts',
      mutations: 'queries/{d}.mutations.ts',
      component: 'ui/{d}.{kind}.tsx',
      endpoints: null,
      guards: null,
      index: null,
      response: null,
      warn: null,
      view: 'ui/{name}.tsx',
    },
    formSlice: null,
    form: {
      model: 'model/{name}',
      hook: 'model/{name}',
      store: 'model/{name}',
      view: 'ui/{name}',
      index: null,
      appStore: 'app/store.ts',
    },
    screenSlice: null,
    screen: {
      view: 'ui/{name}',
      model: 'ui/{name}',
      index: null,
      format: null,
    },
    pageSlice: null,
    page: {
      route: 'app/{r}{name}',
      view: 'ui/{name}',
      index: null,
      routes: 'config/{name}',
      keep: null,
    },
    mocks: 'mocks',
  },
];

export const DEFAULT_STRUCTURE: StructureId = 'fsd';

export const structureOf = (id: string | undefined): StructureRule => STRUCTURES.find((s) => s.id === id) ?? STRUCTURES[0];

/** 2단계 폼 파일 경로 — {f} 폼 슬라이스 · {d} 도메인 · {name} 파일 이름(확장자까지). 그 구조에 없는 파일이면 null */
export function formPathOf(rule: StructureRule, kind: FormFileKind, vars: { f: string; d: string; name?: string }): string | null {
  const t = rule.form[kind];
  if (!t) return null;
  return t.replace(/\{f\}/g, vars.f).replace(/\{d\}/g, vars.d).replace(/\{name\}/g, vars.name ?? '');
}

/** 3단계 화면 파일 경로 — {f} 화면 이름(케밥) · {d} 도메인 · {name} 파일 이름(확장자까지). 그 구조에 없는 파일이면 null */
export function screenPathOf(rule: StructureRule, kind: ScreenFileKind, vars: { f: string; d: string; name?: string }): string | null {
  const t = rule.screen[kind];
  if (!t) return null;
  return t.replace(/\{f\}/g, vars.f).replace(/\{d\}/g, vars.d).replace(/\{name\}/g, vars.name ?? '');
}

/** 4단계 페이지 파일 경로 — {r} 주소 폴더(끝에 / 포함, 첫 화면이면 빈 값) · {f} 페이지 이름(케밥). 그 구조에 없는 파일이면 null */
export function pagePathOf(rule: StructureRule, kind: PageFileKind, vars: { r?: string; f?: string; d?: string; name?: string } = {}): string | null {
  const t = rule.page[kind];
  if (!t) return null;
  return t.replace(/\{r\}/g, vars.r ?? '').replace(/\{f\}/g, vars.f ?? '').replace(/\{d\}/g, vars.d ?? '').replace(/\{name\}/g, vars.name ?? '');
}

/** 5단계 테스트 파일 경로 — 1단계 요청 함수 · 훅 파일과 같은 폴더 (product.api.test.ts · product.hooks.test.tsx) */
export function testPathOf(rule: StructureRule, kind: 'api' | 'hooks', d: string): string {
  const beside = pathOf(rule, kind === 'api' ? 'api' : 'queries', { d })!;
  return `${beside.slice(0, beside.lastIndexOf('/'))}/${d}.${kind}.test.${kind === 'api' ? 'ts' : 'tsx'}`;
}

/** 템플릿 → 경로 (도메인 · 종류 · 이름 채우기). 그 구조에 없는 파일이면 null */
export function pathOf(rule: StructureRule, kind: FileKind, vars: { d?: string; kind?: string; name?: string } = {}): string | null {
  const t = rule.paths[kind];
  if (!t) return null;
  return t.replace(/\{d\}/g, vars.d ?? '').replace(/\{kind\}/g, vars.kind ?? '').replace(/\{name\}/g, vars.name ?? '');
}

/**
 * 구조 미리 보기 — 상품 API(1단계: 타입 · 요청 함수 · 훅 · 공개 API), 상품 등록 폼(2단계: 폼 모델 · 폼 훅 · 화면),
 * 상품 목록 화면(3단계: 화면 · 뷰모델)이 놓일 경로.
 * 처음 고르기 창 · 헤더 "구조" 창의 카드에 보인다. 그 구조에 없는 파일은 뺀다.
 */
export function structureSample(rule: StructureRule): { step: 1 | 2 | 3; path: string }[] {
  const d = 'product';
  const api = (['types', 'api', 'queries', 'mutations', 'index'] as const).map((k) => pathOf(rule, k, { d }));
  const vars = { f: 'create-product', d };
  const form = [formPathOf(rule, 'model', { ...vars, name: 'createProduct.form.ts' }), formPathOf(rule, 'hook', { ...vars, name: 'useCreateProductForm.ts' }), formPathOf(rule, 'view', { ...vars, name: 'CreateProductView.tsx' }), formPathOf(rule, 'index', vars)];
  const sv = { f: 'product-list', d };
  const screen = [screenPathOf(rule, 'view', { ...sv, name: 'ProductList.tsx' }), screenPathOf(rule, 'model', { ...sv, name: 'productList.view.ts' }), screenPathOf(rule, 'index', sv)];
  const pick = (step: 1 | 2 | 3, list: (string | null)[]) => [...new Set(list.filter((p): p is string => !!p))].map((path) => ({ step, path }));
  return [...pick(1, api), ...pick(2, form), ...pick(3, screen)];
}
