/**
 * 폴더 구조 규칙표 — 생성 파일을 어디에 넣을지 (구조마다 경로 템플릿).
 * 생성기는 이 표로 파일 경로를 정하고, import 는 경로에서 계산한다 (shared/lib/modulePath).
 * 나중에 프레임 전체의 "처음 구조 고르기" 도 이 표를 쓴다.
 *
 * 템플릿 자리: {d} = 도메인(product), {kind} = queries · mutations, {name} = 컴포넌트 이름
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

export interface StructureRule {
  id: StructureId;
  label: string;
  /** 한 줄 설명 */
  desc: string;
  /** 예: 이런 팀에 */
  when: string;
  /** 도메인 폴더(공개 API index.ts 가 있는 곳) — 이 폴더 밖에서는 '@/…' 로 가져온다. 없으면 도메인 폴더 없음 */
  slice: string | null;
  paths: Record<FileKind, string | null>;
}

export const STRUCTURES: StructureRule[] = [
  {
    id: 'fsd',
    label: 'FSD (기본)',
    desc: 'entities/{도메인}/ 아래 api · model · config · lib — 요청 함수는 api, 타입 · 훅은 model, 상수는 config, 도우미는 lib, 밖에서는 index.ts 로',
    when: 'Feature-Sliced Design 을 쓰거나 도입하려는 팀 (이 프레임의 기본)',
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
  },
  {
    id: 'domain',
    label: '도메인 폴더형',
    desc: 'features/{도메인}/ 아래 api · types · hooks · components (bulletproof-react 방식) — 도메인 하나가 한 폴더',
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
  },
  {
    id: 'layer',
    label: '레이어형',
    desc: 'src/apis · src/types · src/hooks/queries 처럼 종류별 폴더에 도메인 파일 — 도메인 폴더 없음',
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
  },
  {
    id: 'flat',
    label: '평면 (예전 방식)',
    desc: 'model · api · queries 세 폴더 — api 는 모든 도메인을 api/index.ts 한 파일에, 상수 · 가드 · 래퍼도 각 파일 안에. import 경로는 ⚙ 설정값',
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
  },
];

export const DEFAULT_STRUCTURE: StructureId = 'fsd';

export const structureOf = (id: string | undefined): StructureRule => STRUCTURES.find((s) => s.id === id) ?? STRUCTURES[0];

/** 템플릿 → 경로 (도메인 · 종류 · 이름 채우기). 그 구조에 없는 파일이면 null */
export function pathOf(rule: StructureRule, kind: FileKind, vars: { d?: string; kind?: string; name?: string } = {}): string | null {
  const t = rule.paths[kind];
  if (!t) return null;
  return t.replace(/\{d\}/g, vars.d ?? '').replace(/\{kind\}/g, vars.kind ?? '').replace(/\{name\}/g, vars.name ?? '');
}
