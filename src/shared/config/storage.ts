/**
 * 브라우저 저장소 키 · 화면 사이 공통값.
 * 같은 값을 여러 화면이 읽고 쓰므로(예: "API 연동" 쌓기 목록을 API 테스트 · Swagger 화면도 읽음) 키를 한곳에 모은다.
 * 실제 저장 이름은 shared/lib/io 가 앞에 'dev-generator:' 를 붙인다.
 */

/** 생성기 작업 공간 키 — gen.id 별 (입력 · 설정 · 레벨 · 프리셋 · 쌓기 목록) */
export const workspaceKeys = (genId: string) => ({
  input: `${genId}:input`,
  settings: `${genId}:settings`,
  level: `${genId}:level`,
  presets: `${genId}:presets`,
  stack: `${genId}:stack`,
  variants: `${genId}:variants`,
  /** 단계 이동으로 넘어온 API 키 — 1단계가 열리며 그 API 를 불러오고 지운다 (2 · 3단계는 아래 form.pick · component.pick) */
  pick: `${genId}:pick`,
  /** API 별로 보관한 입력 (2 · 3단계, shared/lib/drafts) */
  drafts: `${genId}:drafts`,
});

/** "API 연동" 생성기 id (features/api-codegen 의 apiQueryGenerator.id 와 같아야 한다) */
export const API_QUERY_ID = 'api-query';

/** "상태 · 폼" 생성기 id (메뉴 generatorId · 저장 키 바탕 — 3단계 UI 컴포넌트가 2단계 입력 · 출력 방식을 읽는다) */
export const STATE_FORM_ID = 'state-form';
/** "상태 · 폼" 메뉴 id — 메뉴 링크(menuHref)는 메뉴 id 를 받는다 (생성기 id STATE_FORM_ID 와 다르다) */
export const STATE_FORM_MENU_ID = 'state';

/** "UI 컴포넌트" 생성기 id · 메뉴 id */
export const COMPONENT_ID = 'component';

/** "페이지 조립" 생성기 id · 메뉴 id */
export const PAGE_ID = 'page';

/** "목 데이터 · 테스트" 생성기 id · 메뉴 id */
export const MOCK_TEST_ID = 'mock-test';

/** "모듈 조립" 생성기 id · 메뉴 id */
export const MODULE_ID = 'module';

export const STORAGE_KEY = {
  theme: 'theme',
  /** 프레임 공통 설정 — 모든 단계가 같이 따른다 (shared/lib/project) */
  project: {
    /** 폴더 구조 (StructureId) */
    structure: 'project:structure',
    /** 처음 고르기 창을 거쳤는지 — 없으면 앱이 처음 열 때 창을 띄운다 */
    structureChosen: 'project:structureChosen',
  },
  /** 마지막으로 연 메뉴 */
  menu: 'menu',
  /** "API 연동" 작업 공간 — API 테스트 · Swagger 화면도 읽고 쓴다 */
  apiQuery: workspaceKeys(API_QUERY_ID),
  tester: {
    level: 'tester:level',
    selected: 'tester:selected',
    mode: 'tester:mode',
    baseUrl: 'tester:baseUrl',
    headers: 'tester:headers',
    usageFlavor: 'tester:usageFlavor',
    usageDelay: 'tester:usageDelay',
    /** ② 요청 값 "저장" 한 값 — API 키(apiItemKey) → 입력칸 글자 (userId 처럼 계속 쓰는 값) */
    values: 'tester:values',
  },
  form: {
    /** 단계 이동(StepNav · 이전 / 다음 단계 버튼) · 3단계 "2단계에서 다듬기" 가 넘긴 API 키(apiItemKey) — 상태 · 폼이 열리며 그 API 를 가져오고 지운다 */
    pick: 'form:pick',
  },
  component: {
    /** 단계 이동(StepNav · 다음 단계 버튼)이 넘긴 API 키(apiItemKey) — UI 컴포넌트가 열리며 그 API 를 가져오고 지운다 */
    pick: 'component:pick',
  },
  page: {
    /** 단계 이동이 넘긴 API 키 — 페이지 조립이 열리며 그 API 의 화면을 고른다 */
    pick: 'page:pick',
  },
  mockTest: {
    /** 단계 이동이 넘긴 API 키 — 목 데이터 · 테스트가 열리며 그 API 의 도메인을 고른다 */
    pick: 'mock-test:pick',
  },
  module: {
    /** 내 모듈 — 이름을 붙여 저장한 조합 모듈 (사이트가 바뀌어도 남는다) */
    mine: 'module:mine',
    /** 레이아웃 격자의 보기 크기 (%) */
    zoom: 'module:zoom',
    /** 레이아웃 단계의 왼쪽 목록 · 오른쪽 설정 너비 (px) */
    panes: 'module:panes',
  },
  swagger: {
    profiles: 'swagger:profiles',
    current: 'swagger:current',
    /** 변환할 때 기본으로 쓰는 입력값 (도메인 · 응답 방식 등) */
    base: 'swagger:base',
    /** Swagger 연결 화면에서 마지막으로 연결한 문서 — API 연동 화면의 Swagger API 드롭다운이 읽는다 (SwaggerSource) */
    source: 'swagger:source',
    /** 받아 둔 문서 — 연결 정보 + Swagger 주소별 (주소 없이 = 예전 저장 방식 · 파일로 불러온 문서) */
    doc: (profileId: string, specUrl?: string) => (specUrl ? `swagger:doc:${profileId}:${specUrl}` : `swagger:doc:${profileId}`),
  },
} as const;

/** Swagger 문서 출처 — 어느 연결 · 주소의 문서를 어떤 옵션으로 변환했는지 (STORAGE_KEY.swagger.source) */
export interface SwaggerSource {
  profileId: string;
  /** Swagger 주소 (빈 값 = 파일로 불러온 문서) */
  specUrl: string;
  title: string;
  /** 공통 응답 래퍼 키 (toApiInput 의 unwrapKey) */
  unwrapKey: string;
}

/** 메뉴 이동 이벤트 — detail 에 메뉴 id (예: window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: 'api-test' }))) */
export const NAVIGATE_EVENT = 'dev-generator:navigate';

/**
 * 메뉴 링크 주소 — `<a href={menuHref('api-test')}>` (sharedUI ButtonLink tag="a").
 * 앱(App)이 해시 `#/메뉴id` 를 읽어 그 화면으로 옮기고 해시는 바로 지운다 (Ctrl+클릭 · 새 탭으로 열어도 그 화면).
 */
export const menuHref = (id: string) => `#/${id}`;

/** 이전 화면으로 돌아가기 이벤트 — 앱이 기억한 직전 메뉴로 (기록이 없으면 "API 연동") */
export const NAVIGATE_BACK_EVENT = 'dev-generator:navigate-back';

/** API 테스트 "실제 서버" 기본 주소 */
export const DEFAULT_TEST_SERVER = 'http://localhost:8080';
