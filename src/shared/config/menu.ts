/**
 * 우상단 메뉴 구성.
 * 페이지 하나를 만드는 순서대로 단계(step)를 나열한다. 생성기가 준비된 단계는 generatorId 로 연결하고,
 * 아직 없는 단계는 status: 'planned' 로 두면 메뉴에 "준비 중"으로 보인다.
 * id · generatorId 는 글자 그대로 적는다 (설명서 대조 검사가 읽음) — 'state' · 'state-form' · 'component' · 'page' · 'mock-test' · 'module' 은 storage.ts 의 STATE_FORM_MENU_ID · STATE_FORM_ID · COMPONENT_ID · PAGE_ID · MOCK_TEST_ID · MODULE_ID 와 같아야 한다.
 * 새 단계 추가: src/features/<이름> 에 Generator 구현 → registry 등록 → 여기 generatorId 연결.
 */
export interface MenuItem {
  id: string;
  title: string;
  desc: string;
  /** 페이지 생성 단계 번호 */
  step?: number;
  /** 연결된 생성기 (registry 의 id) */
  generatorId?: string;
  /** 화면 안의 도구 (생성기 아님) */
  tool?: 'icons';
  /** 생성기가 아닌 전용 페이지 */
  page?: 'api-test' | 'swagger' | 'guide' | 'api-patterns' | 'practice';
  status: 'ready' | 'planned';
}

export interface MenuGroup {
  title: string;
  desc?: string;
  items: MenuItem[];
}

export const MENU: MenuGroup[] = [
  {
    title: '안내',
    items: [
      { id: 'guide', title: '사용 설명서', desc: '화면 이미지와 함께 보는 기능별 사용 방법', page: 'guide', status: 'ready' },
      { id: 'api-patterns', title: 'API 코드 패턴 가이드', desc: '레벨 고르기 · queryKey · 무한 스크롤 · 캐시 갱신 · 오류 처리 예제', page: 'api-patterns', status: 'ready' },
      { id: 'practice', title: '실습: 휴대폰 번호 관리', desc: '팝업 · useQuery · useMutation · 타이머 · Redux 를 7단계로 눌러 보며 배우기', page: 'practice', status: 'ready' },
    ],
  },
  {
    title: '페이지 생성 단계',
    desc: '한 페이지를 만드는 순서대로 진행합니다.',
    items: [
      { id: 'api-query', step: 1, title: 'API 연동', desc: '타입 · API 호출 함수 · useQuery / useMutation', generatorId: 'api-query', status: 'ready' },
      { id: 'state', step: 2, title: '상태 · 폼', desc: '입력 폼 · 검색 조건 — 값 · 검증 규칙 · 화면 상태(store)', generatorId: 'state-form', status: 'ready' },
      { id: 'component', step: 3, title: 'UI 컴포넌트', desc: '목록 · 상세 · 입력 화면 (응답 분석 · 2단계 폼 → sharedUI 조합)', status: 'ready', generatorId: 'component' },
      { id: 'page', step: 4, title: '페이지 조립', desc: '목록 · 상세 · 등록 · 수정 화면을 주소에 놓고 잇기 (Next.js App Router)', generatorId: 'page', status: 'ready' },
      { id: 'mock-test', step: 5, title: '목 데이터 · 테스트', desc: 'API 함수 · 훅을 서버 없이 시험하기 (MSW · fetch 대역, Vitest · Jest)', generatorId: 'mock-test', status: 'ready' },
    ],
  },
  {
    title: '사이트 만들기',
    desc: '완성된 모듈을 골라 여러 페이지를 한 번에 만듭니다.',
    items: [{ id: 'module', title: '모듈 조립', desc: '격자에 레이아웃을 그리고 모듈을 끌어다 놓아 사이트 초안 만들기', generatorId: 'module', status: 'ready' }],
  },
  {
    title: '연결',
    desc: '게이트로 실제 Swagger 에 연결해 API 를 자동으로 채웁니다.',
    items: [{ id: 'swagger', title: 'Swagger 연결', desc: 'Swagger 문서에서 API 를 골라 타입 · 함수 · 훅 자동 생성 (npm run gate)', page: 'swagger', status: 'ready' }],
  },
  {
    title: '검증',
    desc: '만든 코드를 실제로 실행해 확인합니다.',
    items: [{ id: 'api-test', title: 'API 테스트', desc: '쌓은 API 를 목 서버 · 실제 서버로 호출해 결과 · 오류 · 타입 확인', page: 'api-test', status: 'ready' }],
  },
  {
    title: '도구',
    items: [{ id: 'icons', title: '아이콘 목록', desc: 'sharedUI 가 쓰는 로컬 아이콘', tool: 'icons', status: 'ready' }],
  },
];

export const MENU_ITEMS = MENU.flatMap((g) => g.items);
