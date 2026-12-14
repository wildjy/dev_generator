/**
 * 사용 설명서 내용.
 * 이미지는 public/guide/*.webp — 화면이 바뀌면 `npm run guide:shots` 로 다시 찍는다 (scripts/guide-shots.mjs).
 * 화면 문구 · 버튼 이름을 바꾸면 여기 설명도 같이 고친다.
 */
import type { DocChapter as GuideChapter } from '@/widgets/doc-viewer';

export const GUIDE: GuideChapter[] = [
  {
    id: 'start',
    title: '시작하기',
    summary: '이 프레임이 하는 일, 여는 방법, 화면 구성',
    blocks: [
      {
        type: 'p',
        text: '**개발 자동화 프레임**은 API 정보를 넣으면 프로젝트에 바로 붙여 쓸 수 있는 **타입 · API 호출 함수 · React Query 훅(useQuery / useMutation)** 코드를 만들어 주는 도구입니다. AI 없이 정해진 규칙으로 만들기 때문에 인터넷이 없는 PC에서도 동작하고, 같은 입력이면 항상 같은 코드가 나옵니다.',
      },
      {
        type: 'table',
        head: ['할 수 있는 일', '메뉴', '설명'],
        rows: [
          ['API 코드 만들기', 'API 연동', 'API 주소 · 파라미터 · 응답 예시를 넣고 L1~L5 수준의 코드를 받습니다.'],
          ['Swagger 에서 가져오기', 'Swagger 연결', 'Swagger 문서에 연결해 API 를 고르면 입력값이 자동으로 채워집니다. (게이트 필요)'],
          ['만든 코드 실행해 보기', 'API 테스트', '생성 코드를 목 서버 · 실제 서버로 실행해 응답 · 오류 · 타입을 확인합니다.'],
        ],
      },
      { type: 'h', text: '여는 방법' },
      {
        type: 'table',
        head: ['상황', '방법', '쓸 수 있는 기능'],
        rows: [
          ['폐쇄망 PC (Node.js 없음)', '`dist/` 폴더를 통째로 복사 → `index.html` 더블클릭', 'API 연동 · API 테스트(목 서버) · Swagger 문서 파일 불러오기'],
          ['개발 PC', '`npm install` 후 `npm run gate` → 자동으로 열리는 `http://127.0.0.1:5180`', '전부 (Swagger 주소로 연결 · 실제 서버 테스트 · 로그인 쿠키)'],
          ['프레임을 고칠 때', '`npm run dev`', '개발 서버 (화면 수정 즉시 반영)'],
        ],
      },
      {
        type: 'tip',
        tone: 'info',
        items: [
          '입력값 · 설정 · 쌓은 API 는 **이 PC 의 브라우저에 자동 저장**됩니다. 브라우저를 닫았다 열어도 그대로 남아 있습니다.',
          '다른 PC 나 팀원에게 옮길 때는 상단 툴바의 **내보내기 → 가져오기**(JSON 파일)를 씁니다.',
        ],
      },
      { type: 'h', text: '화면 구성' },
      {
        type: 'figure',
        src: '01-overview.webp',
        caption: 'API 연동 화면 — 왼쪽에 입력, 오른쪽에 결과 코드',
        marks: ['**헤더**: 지금 화면 이름, 다크 · 라이트 전환, 메뉴', '**툴바**: 예시 불러오기 · 프리셋 · 가져오기/내보내기 · 프로젝트 설정 · 초기화 (스크롤해도 위에 붙어 있음)', '**왼쪽**: (1)~(7) 단계별 입력, 맨 아래 **출력 ▶** 버튼', '**오른쪽**: 레벨(L1~L5) 탭, 쌓인 API 목록, 파일별 코드'],
      },
      {
        type: 'figure',
        src: '02-menu.webp',
        caption: '우상단 "메뉴" — 화면 이동',
        marks: ['**페이지 생성 단계**: 1단계 API 연동이 준비되어 있고, 2~5단계는 "준비 중"', '**연결**: Swagger 연결 · **검증**: API 테스트 · **도구**: 아이콘 목록', '이 설명서도 메뉴의 **안내 › 사용 설명서** 또는 헤더의 **설명서** 버튼으로 엽니다.'],
      },
    ],
  },
  {
    id: 'quick',
    title: '5분 따라 하기',
    summary: '예시 하나로 코드 받기 → 실행해 보기까지',
    open: { menu: 'api-query', label: 'API 연동 열기' },
    blocks: [
      { type: 'p', text: '처음이라면 들어 있는 예시로 전체 흐름을 한 번 해 보세요. 입력은 나중에 자세히 설명합니다.' },
      {
        type: 'steps',
        items: [
          '메뉴에서 **API 연동**을 엽니다 (처음 열면 이 화면입니다).',
          '툴바의 **예시 불러오기…** 에서 `GET · 조회 │ 상품 목록` 을 고릅니다. 왼쪽 (1)~(7) 이 채워집니다.',
          '왼쪽 맨 아래 **출력 ▶** 을 누릅니다 (단축키 `Ctrl + Enter`). 오른쪽에 코드가 나오고 **쌓인 API 1개**가 됩니다.',
          '오른쪽 위 레벨 탭에서 **L3 팀 표준**을 고릅니다. 레벨마다 코드 모양이 달라집니다.',
          '파일 탭(`types` · `api` · `queries` …)을 바꿔 보며 **복사** 또는 **파일 저장**을 누릅니다.',
          '예시에서 `PUT · 변경 │ 상품 전체 수정` 을 하나 더 불러와 **출력 ▶** — 같은 도메인이라 한 파일로 합쳐집니다.',
          '쌓인 목록의 **실행 테스트 ▶** 를 누르면 API 테스트 화면에서 방금 만든 코드를 실제로 실행해 볼 수 있습니다.',
        ],
      },
      {
        type: 'tip',
        tone: 'info',
        items: ['어느 화면에서든 API 테스트의 **← 이전 화면** 으로 돌아올 수 있습니다.', '다 해 봤으면 툴바의 **초기화** 로 비우고 실제 API 를 넣으면 됩니다.'],
      },
    ],
  },
  {
    id: 'input',
    title: 'API 연동 — 단계별 입력',
    summary: '주소 분석부터 응답 타입까지 단계별 입력 방법',
    open: { menu: 'api-query', label: 'API 연동 열기' },
    blocks: [
      { type: 'h', text: '(1) API 주소' },
      {
        type: 'figure',
        src: '04-url.webp',
        caption: '주소를 붙여넣고 "URL 분석" — 무엇이 채워졌는지 결과 상자에 나옵니다',
      },
      {
        type: 'steps',
        items: [
          'Swagger 화면에서 API 주소를 복사해 붙여넣습니다. 세 가지 형태 모두 됩니다.',
          '**URL 분석** 을 누르면 메서드, path · query 파라미터, 함수명, 도메인이 자동으로 채워집니다.',
          '주소를 고친 뒤 다시 누르면 새 파라미터는 추가되고, 주소에 없는 파라미터는 **목록에서 정리** 로 지울 수 있습니다.',
        ],
      },
      {
        type: 'code',
        title: '붙여넣을 수 있는 형태',
        code: `GET /api/v1/products?categoryId={categoryId}&page=1
https://api.example.com/api/v1/products/{productId}
curl -X 'GET' 'https://api.example.com/api/v1/products?ids=1&ids=2' -H 'accept: */*'`,
      },
      {
        type: 'tip',
        tone: 'info',
        items: [
          '`ids=1&ids=2` 처럼 같은 키가 여러 번 나오면 배열 파라미터(`number[]`)로 잡습니다.',
          'curl 의 `-d` 본문(JSON)은 (7) Request Body 예시로 들어갑니다.',
        ],
      },
      {
        type: 'tip',
        tone: 'warn',
        items: [
          '**공통 prefix 경고**: 프로젝트 설정의 "URL 에서 제거할 prefix"(예: `/shop/api`)가 지금 주소에 없으면 노란 경고가 뜹니다. 그대로 두면 요청 주소가 `prefix + 주소` 로 나가 404 가 날 수 있으니, 이 API 가 prefix 를 안 쓰면 **prefix 비우기** 를 누르세요.',
        ],
      },
      { type: 'h', text: '(2) 메서드 · 용도, (3) 이름 · 설명' },
      { type: 'figure', src: '05-method-name.webp', caption: '메서드와 용도(조회 / 변경), 함수명 · 도메인 · 설명' },
      {
        type: 'list',
        items: [
          '**GET** 은 조회용(useQuery)만 됩니다. **POST · PUT · PATCH · DELETE** 는 **조회용 → useQuery** 와 **변경용 → useMutation** 중에서 고릅니다. (검색 조건을 POST 로 보내는 조회 API 라면 조회용)',
          '**API 함수명**: 생성되는 함수 이름입니다 (`getProductList`). 훅 이름은 비우면 자동으로 `useProductList` 처럼 만듭니다.',
          '**도메인**: 파일을 나누는 기준입니다 (`product` → `product.api.ts`, `product.queries.ts`). 같은 도메인의 API 는 한 파일에 쌓입니다.',
          '**설명**: 생성 코드의 주석(JSDoc)에 들어갑니다.',
        ],
      },
      { type: 'h', text: '(4) 파라미터' },
      { type: 'figure', src: '06-params.webp', caption: '파라미터 표 — 이름 · 타입 · 위치 · 필수 · 설명' },
      {
        type: 'list',
        items: [
          '**위치**: `path`(주소 안의 `{productId}`), `query`(`?page=1`), `body`(요청 본문).',
          '**필수**를 끄면 타입에 `?` 가 붙고, 값이 없을 때 요청에서 빠집니다.',
          '**타입**은 `string` · `number` · `boolean` 과 배열(`string[]` · `number[]`).',
          '행 오른쪽 버튼으로 순서를 바꾸거나 지웁니다. 아래 **+ 추가** 로 새 행을 넣습니다.',
        ],
      },
      { type: 'h', text: '(5) queryKey · useQuery 옵션 (변경용이면 useMutation 옵션)' },
      { type: 'figure', src: '07-options.webp', caption: 'queryKey 방식마다 미리보기가 바로 보이고, 목록 조회는 아래에서 무한 스크롤을 고릅니다' },
      {
        type: 'list',
        items: [
          '**queryKey** 는 React Query 의 캐시 주소입니다. 함수명 기반 · 도메인 prefix · 파라미터 객체 · 고정 키 · 계층형 중에서 고릅니다. 팀에서 정한 방식이 없으면 **계층형** 을 권합니다 — `[\'product\', \'list\', \'getProducts\', params]` 처럼 도메인 › 목록/상세 › 함수로 나뉘어, 저장 후 "상품 목록 전부" · "상품 상세 전부"처럼 범위를 골라 무효화할 수 있습니다.',
          '**staleTime**: 이 시간 동안은 다시 요청하지 않습니다. **refetchOnWindowFocus**: 탭으로 돌아올 때 다시 요청할지.',
          '**추가 enabled 조건**: 예) `!!categoryId` — 값이 있을 때만 요청.',
          '**무한 스크롤** (GET 조회): **페이지 번호** 또는 **커서** 를 고르면 `useXxxInfinite` 훅이 함께 만들어집니다 (L2 이상). 페이지 · 커서를 보내는 쿼리 파라미터를 고르고, "다음 페이지 판단식"은 비워 두면 응답의 `hasNext` · `totalCount` · `nextCursor` 같은 필드를 보고 자동으로 정합니다. 자동으로 못 고르면 노란 경고가 뜹니다.',
          '변경용(useMutation)이면 **무효화할 조회 함수명**에 저장 후 다시 불러와야 할 조회 API 를 적습니다 (예: `getProductList`). 성공하면 그 캐시를 새로 고칩니다.',
          '**캐시 직접 갱신** (변경용 · L4 이상): **응답으로 덮어쓰기** 는 수정 API 의 응답을 상세 캐시에 바로 넣고, **낙관적 업데이트** 는 요청과 동시에 화면을 바꾸고 실패하면 되돌립니다. 대상 조회 함수명(예: `getProduct`)을 적고, 그 조회 API 를 **먼저 쌓아 두어야** 만들어집니다.',
          '어떤 방식을 언제 쓰는지, 생성 코드를 화면에서 어떻게 쓰는지는 메뉴 › 안내 › **API 코드 패턴 가이드** 에 예제와 함께 있습니다.',
        ],
      },
      { type: 'h', text: '(6) 응답 타입, (7) Request Body 예시' },
      { type: 'figure', src: '08-response.webp', caption: 'Swagger 의 Example Value 를 그대로 붙여넣으면 타입을 만들어 줍니다' },
      {
        type: 'list',
        items: [
          '**응답 예시**: Swagger 의 응답 Example Value(JSON)를 붙여넣습니다. 중첩 객체 · 배열 · `null` 도 타입으로 바뀝니다.',
          '**타입 이름**: 비우면 함수명으로 만듭니다 (`getProductList` → `ProductListResponse`).',
          '**공통 래퍼 해제 키**: 응답이 `{ "code": 0, "data": { … } }` 처럼 감싸져 있으면 `data` 를 넣습니다. 훅은 `data` 안쪽만 돌려줍니다.',
          '**응답 처리**: 보통 JSON. 본문이 없는 API(204)는 **응답 없음 — void**.',
          '(7) **Request Body 예시**는 POST · PUT · PATCH 일 때 나옵니다. 보낼 JSON 예시를 넣으면 요청 타입이 만들어집니다.',
        ],
      },
      {
        type: 'tip',
        tone: 'info',
        items: ['입력은 언제든 바꿔도 됩니다. 바꾸면 오른쪽 결과 위에 "입력이 바뀌었습니다" 가 뜨고, **출력 ▶** 을 다시 누르면 반영됩니다.'],
      },
    ],
  },
  {
    id: 'output',
    title: '출력 · 레벨 · 쌓기',
    summary: 'L1~L5 차이, 여러 API 를 한 파일로 쌓기, 복사 · 저장',
    open: { menu: 'api-query', label: 'API 연동 열기' },
    blocks: [
      { type: 'figure', src: '09-output.webp', caption: '오른쪽 결과 — 레벨 탭, 쌓인 API, 파일 탭, 복사 · 저장' },
      { type: 'h', text: '레벨 고르기' },
      {
        type: 'table',
        head: ['레벨', '이런 팀에', '만들어지는 코드'],
        rows: [
          ['L1 기본', 'React Query 를 처음 쓸 때', '`fetch` 직접 호출 · 인라인 타입 하나 · 컴포넌트 안에서 바로 useQuery / useMutation'],
          ['L2 분리', '공통 apiClient 가 있을 때', '공통 apiClient(ky) · 중첩 객체를 interface 로 분리 · 커스텀 훅 + enabled'],
          ['L3 팀 표준', '**대부분의 프로젝트 (권장)**', '도메인 API 객체(`productApi`) · JSDoc · `queryKeys` + `queryOptions` 객체 + 훅'],
          ['L4 타입 안전', '타입을 엄격하게 관리할 때', 'Params 단일 객체 · AbortSignal · Key Factory · v5 `queryOptions()` · select 제네릭'],
          ['L5 고급', '규모가 큰 프로젝트', '엔드포인트 상수 · 런타임 타입가드 · Suspense / prefetch / invalidate 헬퍼'],
        ],
      },
      { type: 'h', text: '여러 API 쌓기' },
      { type: 'figure', src: '10-stack.webp', caption: '출력할 때마다 쌓이고, 같은 도메인은 한 파일로 합쳐집니다' },
      {
        type: 'list',
        items: [
          '**출력 ▶** 을 누를 때마다 지금 입력이 **쌓인 API** 목록에 추가됩니다. 도메인 + 함수명이 같으면 새로 쌓지 않고 **갱신**합니다.',
          '같은 도메인의 API 는 한 파일로 합쳐집니다 — 타입은 차례로 쌓이고(같은 선언은 한 번만), `productApi` 객체에 함수가 늘고, 훅도 늘어납니다.',
          '이름이 같은데 모양이 다른 타입이 생기면 뒤의 것을 `ProductDetail2` 처럼 바꾸고 경고로 알려 줍니다.',
          '목록의 항목을 누르면 입력창에 다시 불러오고, **✕** 로 뺍니다. **비우기** 로 목록을 모두 지웁니다.',
          '**실행 테스트 ▶** 는 지금 고른 API 로 API 테스트 화면을 엽니다.',
        ],
      },
      { type: 'h', text: '프로젝트에 넣기' },
      {
        type: 'steps',
        items: [
          '파일 탭에서 파일을 고르고 **복사** — 프로젝트의 해당 파일에 붙여넣습니다. 탭 이름이 파일 이름입니다 (예: `product.types.ts` · `product.api.ts` · `product.queries.ts`).',
          '또는 **파일 저장 / 모두 저장** 으로 파일을 받습니다.',
          'import 경로 · apiClient 이름이 프로젝트와 다르면 **⚙ 프로젝트 설정** 에서 한 번 맞춰 두면 다음부터 그대로 나옵니다.',
        ],
      },
      {
        type: 'tip',
        tone: 'warn',
        items: ['`file://` 로 연 화면에서 복사가 안 되면 코드 영역을 직접 드래그해 복사하세요 (브라우저가 클립보드를 막는 경우).'],
      },
    ],
  },
  {
    id: 'toolbar',
    title: '툴바 · 프로젝트 설정',
    summary: '예시, 프리셋, 가져오기 / 내보내기, 우리 프로젝트에 맞추기',
    open: { menu: 'api-query', label: 'API 연동 열기' },
    blocks: [
      { type: 'figure', src: '03-toolbar.webp', caption: '툴바 — 스크롤해도 화면 위에 붙어 있습니다' },
      {
        type: 'table',
        head: ['버튼', '하는 일'],
        rows: [
          ['예시 불러오기…', '메서드 × 용도별 예시 7종(상품 · 주문)을 입력창에 채웁니다. 처음 익힐 때 쓰세요.'],
          ['내 프리셋 / 현재 입력 저장', '자주 쓰는 입력을 이름 붙여 저장하고 다시 불러옵니다.'],
          ['가져오기 / 내보내기', '입력 · 설정 · 프리셋 · 쌓인 목록을 JSON 파일로 주고받습니다. 다른 PC 로 옮기거나 팀원과 설정을 맞출 때.'],
          ['⚙ 프로젝트 설정', '생성 코드에 들어갈 우리 프로젝트의 관례 (아래).'],
          ['초기화', '입력창을 비웁니다.'],
        ],
      },
      { type: 'h', text: '⚙ 프로젝트 설정' },
      { type: 'figure', src: '11-settings.webp', caption: '한 번 맞춰 두면 모든 생성 코드에 적용됩니다' },
      {
        type: 'list',
        items: [
          '**apiClient import 문**: 예) `import apiClient from \'@/shared/api\';` — 프로젝트의 공통 ky 인스턴스.',
          '**ky 인스턴스 호출식**: 생성 코드에서 요청할 때 쓰는 이름.',
          '**타입 파일 · api 파일 import 경로**: 생성 파일끼리 서로 import 하는 경로.',
          '**URL 에서 제거할 prefix**: apiClient 의 `prefixUrl` 에 이미 들어 있는 공통 경로 (예: `/shop/api`). 주소에서 이 부분을 빼고 코드를 만듭니다.',
          '**sharedUI 경로**: API 테스트 › 실사용 화면의 sharedUI 버전 코드가 가져올 경로 (기본 `@/shared/ui/sharedUI` → `@/shared/ui/sharedUI/Button`).',
          '**훅 오류 타입** (L3 이상): 훅의 `error` 타입. 기본 `Error`, 팀 전체에서 한 번에 정하려면 **DefaultError** (+ 프로젝트의 `Register` 선언), ky 오류를 그대로 쓰면 **HTTPError**, 직접 만든 클래스면 이름과 import 문을 적습니다.',
          '**기본값으로** 를 누르면 처음 값으로 돌아갑니다.',
        ],
      },
    ],
  },
  {
    id: 'swagger',
    title: 'Swagger 연결 (게이트)',
    summary: 'Swagger 문서에서 API 를 골라 입력을 자동으로 채우기',
    open: { menu: 'swagger', label: 'Swagger 연결 열기' },
    blocks: [
      {
        type: 'p',
        text: 'Swagger 를 보며 손으로 옮겨 적는 대신, 문서에 연결해 API 를 고르면 주소 · 메서드 · 파라미터 · 요청/응답 타입을 **Swagger 스키마 그대로** 채워 줍니다.',
      },
      { type: 'h', text: '게이트 켜기' },
      {
        type: 'steps',
        items: [
          '개발 PC 에서 `npm run gate` 를 실행합니다. 빌드 후 브라우저에 `http://127.0.0.1:5180` 이 열립니다.',
          '열린 화면의 메뉴 › **Swagger 연결** 로 갑니다. 오른쪽 위에 **게이트 연결됨** 이 보이면 준비 완료입니다.',
        ],
      },
      {
        type: 'tip',
        tone: 'info',
        items: [
          '**게이트**는 내 PC(127.0.0.1)에서만 열리는 작은 중계 서버입니다. 페이지 대신 Swagger · API 서버를 호출하므로 CORS 제약이 없고, 로그인 쿠키를 보관해 다음 요청에 붙여 줍니다. 게이트를 끄면 쿠키도 사라집니다.',
          '게이트 없이(`index.html` 더블클릭) 쓸 때는 Swagger 문서 JSON 을 받아 **파일로 불러오기** 를 누르세요.',
          '포트를 바꾸려면 `GATE_PORT=5190 npm run gate`.',
        ],
      },
      { type: 'h', text: '(1) 연결하기' },
      { type: 'figure', src: '12-swagger-connect.webp', caption: '연결 정보 — Swagger 주소가 여러 개면 드롭다운으로 골라 연결' },
      {
        type: 'steps',
        items: [
          '**Swagger 주소** 에 Swagger 화면 주소를 그대로 넣습니다 (예: `https://api.example.com/swagger-ui/index.html`). 문서(JSON) 위치는 자동으로 찾습니다. 못 찾으면 Swagger 화면 위쪽의 문서 링크(`/v3/api-docs` 등)를 직접 넣으세요.',
          '**연결 ▶** — 성공하면 "API N개를 불러왔습니다" 가 나오고 아래 (3) 에 API 목록이 생깁니다. 연결 정보는 자동 저장됩니다.',
          '**API 서버 주소** 는 비우면 Swagger 주소의 origin 을 씁니다. **공통 prefix** 는 비우면 문서 경로들의 공통 앞부분을 씁니다.',
          '같은 서버에 Swagger 문서가 여러 개(서비스 · 그룹별)면, 두 번째 주소를 넣고 **주소 추가** 또는 **연결 ▶** — 2개부터 **드롭다운**이 생깁니다. 드롭다운에서 고르면 받아 둔 문서가 바로 보이고, **연결 ▶** 은 그 주소를 다시 불러옵니다.',
          '**프로젝트 설정에 반영** 을 누르면 prefix · API 테스트 서버 주소가 API 연동 화면에도 적용됩니다.',
        ],
      },
      {
        type: 'list',
        items: [
          '**저장한 연결**: 서버(프로젝트)가 여럿이면 연결을 이름 붙여 저장하고 드롭다운으로 바꿔 씁니다. **+ 새 연결**, **삭제**.',
          '연결 정보는 이 PC 의 브라우저에만 저장됩니다.',
        ],
      },
      { type: 'h', text: '(2) 인증 (로그인이 필요한 서버)' },
      {
        type: 'list',
        items: [
          '**로그인 요청** 에 서버의 개발용 로그인 주소를 넣고 **로그인 실행** — 서버가 준 쿠키를 게이트가 보관합니다. 예) `GET /api/auth/dev-login?userId=tester`',
          '또는 브라우저 개발자 도구에서 복사한 쿠키를 **쿠키 직접 넣기** 에 붙여넣습니다.',
          '보관 중인 쿠키 이름이 위에 표시됩니다. 이 쿠키는 API 테스트의 실제 서버 호출에도 함께 갑니다.',
        ],
      },
      { type: 'h', text: '(3) API 고르고 쌓기' },
      { type: 'figure', src: '13-swagger-list.webp', caption: 'API 목록 — 검색 · 태그 · 메서드로 거르고, 체크해서 쌓습니다. API 를 누르면 오른쪽 미리보기에 변환 결과 · 생성될 타입이 보입니다' },
      {
        type: 'steps',
        items: [
          '검색(경로 · 요약 · operationId, 여러 단어)이나 태그 · 메서드로 거릅니다.',
          'API 를 누르면 오른쪽 **미리보기** 에 채워질 입력값과 생성될 타입(L3)이 보입니다.',
          '쓸 API 의 체크박스를 고르고 **선택 N개 쌓고 API 연동으로 ▶** 또는 **쌓기만** (미리보기에서는 **쌓기** · **쌓고 열기 ▶**) — API 연동의 쌓인 목록에 들어가고 마지막 API 가 입력창에 뜹니다.',
          'API 연동 화면에서 레벨을 골라 코드를 복사합니다. 필요하면 함수명 · 도메인을 고쳐 **출력 ▶** (다음에 같은 API 를 다시 쌓아도 고친 이름은 유지됩니다).',
        ],
      },
      { type: 'h', text: '(4) API 연동 화면에서 다른 API 고르기' },
      { type: 'figure', src: '13b-swagger-picker.webp', caption: '① API 주소 위의 Swagger API 드롭다운 — 고른 뒤 **연동** 을 눌러야 입력창에 반영됩니다' },
      {
        type: 'steps',
        items: [
          'Swagger 연결에서 API 를 쌓고 넘어오면 API 연동의 **① API 주소** 입력칸 위에 **Swagger API 에서 고르기** 가 생깁니다. 마지막으로 쌓은 Swagger 문서의 API 목록입니다.',
          '검색칸(경로 · 설명 · 태그)으로 거르고 드롭다운에서 API 를 고릅니다. ✓ 표시는 이미 쌓인 API 입니다.',
          '오른쪽 **연동** 을 누르면 입력창이 그 API 로 바뀝니다. 쌓인 API 면 쌓인 값(고친 함수명 등)을, 아니면 Swagger 연결과 같은 방식으로 변환한 값을 불러옵니다.',
          '**출력 ▶** 으로 쌓인 목록에 추가(이미 있으면 갱신)합니다. Swagger 연결 화면으로 돌아가지 않고 여러 API 를 차례로 연동할 수 있습니다.',
        ],
      },
      {
        type: 'tip',
        tone: 'warn',
        items: ['**연동** 을 누르면 지금 입력창의 내용이 바뀝니다. 고치던 API 가 있으면 먼저 **출력 ▶** 으로 쌓아 두세요.', '드롭다운은 Swagger 연결에서 **쌓기** 또는 **API 연동으로 ▶** 을 한 번 누른 뒤부터 보입니다.'],
      },
      {
        type: 'tip',
        tone: 'warn',
        items: [
          '헤더 · 쿠키 파라미터, 파일 업로드 본문, 순환 참조, 응답 스키마가 없는 API 는 목록과 미리보기에 안내가 붙습니다. 이런 부분은 생성 코드를 직접 확인하세요.',
        ],
      },
    ],
  },
  {
    id: 'test',
    title: 'API 테스트',
    summary: '만든 코드를 목 서버 · 실제 서버로 실행해 확인',
    open: { menu: 'api-test', label: 'API 테스트 열기' },
    blocks: [
      {
        type: 'p',
        text: 'API 연동에서 쌓은 API 의 **생성 코드를 브라우저에서 그대로 실행**합니다. 코드를 프로젝트에 넣기 전에 요청 주소 · 응답 처리 · 오류 처리가 맞는지 눈으로 확인할 수 있습니다.',
      },
      { type: 'figure', src: '14-test-form.webp', caption: '왼쪽 — 테스트할 API, 요청 값, 서버' },
      {
        type: 'steps',
        items: [
          '**(1) 테스트할 API** 와 **실행할 생성 코드 레벨**(L1~L5)을 고릅니다.',
          '**(2) 요청 값** 에 파라미터 · 요청 본문을 넣습니다 (예시 값이 미리 들어 있습니다).',
          '**(3) 서버** 를 고릅니다.\n- **목 서버 (응답 예시로 흉내)**: 서버 없이 (6) 응답 예시로 응답합니다. **응답 시나리오** 로 오류 상황을 만들 수 있습니다.\n- **실제 서버**: 서버 주소와 헤더(Authorization 등)를 넣어 진짜로 호출합니다.',
          '**테스트 실행 ▶** 을 누릅니다.',
        ],
      },
      { type: 'figure', src: '15-test-result.webp', caption: '오른쪽 "실행 결과" 탭 — 실행 순서, 요청 · 응답, 반환값, 타입 검사, React Query 상태' },
      {
        type: 'table',
        head: ['결과 카드', '여기서 보는 것'],
        rows: [
          ['실행 순서', '훅 → API 함수 → 요청 → 응답 → 반환까지 무슨 일이 있었는지'],
          ['요청 / 응답', '실제로 나간 메서드 · URL(빈 값으로 나간 쿼리 강조) · 헤더 · 본문, 서버가 보낸 상태코드 · 본문'],
          ['반환값', '훅의 `data` — 화면에서 실제로 받게 될 값 (공통 래퍼 해제 후)'],
          ['오류', '던져진 오류 종류(`HTTPError` · `TimeoutError` …), 메시지, 원인, **화면에서 처리하는 예** 코드'],
          ['응답 타입 검사', '받은 값과 생성된 타입을 필드 단위로 비교 — 누락 · 타입 다름 · 추가 필드'],
          ['React Query', 'queryKey · 상태 · 실패 횟수, 변경 후 무효화된 조회 캐시'],
        ],
      },
      { type: 'h', text: '오류 상황 한 번에 비교하기' },
      { type: 'figure', src: '16-test-matrix.webp', caption: '"시나리오 전체" — 11가지 응답 상황에서 생성 코드가 어떻게 동작하는지 표로' },
      {
        type: 'list',
        items: [
          '**시나리오 전체** 를 누르면 정상 · 느린 응답 · 구조 다름 · 빈 응답 · HTML 응답 · 400 · 401 · 404 · 500 · 네트워크 오류 · 시간 초과를 차례로 실행해 표로 보여 줍니다.',
          '표의 행을 누르면 그 상황의 자세한 결과를 봅니다. 화면에서 어떤 오류를 처리해야 하는지 정할 때 쓰세요.',
        ],
      },
      { type: 'h', text: '실사용 화면 — 생성 훅으로 만든 화면 그려 보기' },
      { type: 'figure', src: '17-test-usage.webp', caption: '"실사용 화면" 탭 — 생성 훅을 쓰는 화면 컴포넌트를 진짜 React Query 로 그리고, 그 코드를 함께 보여 줍니다' },
      {
        type: 'list',
        items: [
          '테스트를 실행한 뒤 오른쪽 위 **실사용 화면** 탭을 누르면 (파란 창 테두리 안이 실제로 그려진 화면), 생성된 훅을 쓰는 **화면 컴포넌트**를 마지막 요청 값으로 그려 봅니다 (L2 이상, L1 은 생성 코드의 XxxExample).',
          '카드 제목은 **화면 컴포넌트 · 쓰는 훅** (예: 조회 화면 — ProductsView · useProducts). 무한 스크롤을 켠 조회는 테스트한 훅의 화면 아래에 **무한 스크롤 목록 — ProductsInfiniteList · useProductsInfinite** 가 함께 나오고, 그 위 파란 안내에 "더 보기" 동작 · 다음 페이지 판단식이 적혀 있습니다. 스크롤로 자동으로 불러오는 것이 아니라 **더 보기 버튼** 으로 다음 페이지를 요청합니다.',
          '조회는 로딩 · 오류(다시 시도) · 빈 화면 · 데이터(목록은 표, 상세는 항목 · 값), 무한 스크롤은 **더 보기** · 마지막 안내 (목 서버가 페이지를 흉내 내 페이지마다 id 를 바꿔 3페이지까지 돌려주고 끝냅니다), 변경은 입력 폼 → 처리 중 → 성공 · 실패까지 실제로 눌러 볼 수 있습니다.',
          '변경 API 는 무효화 · 캐시 갱신 대상 조회 화면을 **함께** 그립니다. 응답 지연을 3초로 두고 저장하면 낙관적 업데이트(바로 바뀜)와 다시 불러오기를 눈으로 볼 수 있고, 시나리오를 500 으로 두면 되돌림을 봅니다.',
          '**화면 코드** 는 두 가지입니다 — **순수 tsx + Tailwind** (어느 프로젝트에도) / **sharedUI 컴포넌트** (Button · TextInput · TableBase · NoData · Spinner · StatusBadge). 아래 "이 화면의 코드" 를 **복사** 해 프로젝트 ui 폴더에 넣으면 됩니다.',
          '목 서버 시나리오는 테스트하는 API 요청에만 적용되고, 함께 그리는 다른 조회는 정상 응답합니다. 미리보기는 재시도하지 않으며(실제 기본값은 3번), 앱 전역 CSS(sharedUI globals.css)가 함께 적용된 모습입니다.',
        ],
      },
      {
        type: 'tip',
        tone: 'info',
        items: [
          '실제 서버 테스트는 `npm run gate` 로 연 화면에서 하세요. 게이트가 중계하므로 CORS 걱정이 없고, Swagger 연결에서 보관한 로그인 쿠키가 같이 갑니다.',
          '**← 이전 화면** 으로 API 연동 화면에 돌아갑니다.',
        ],
      },
    ],
  },
  {
    id: 'faq',
    title: '자주 묻는 질문 · 문제 해결',
    summary: '404, CORS, 복사 안 됨, 게이트 오류 등',
    blocks: [
      {
        type: 'table',
        head: ['증상', '원인과 해결'],
        rows: [
          ['테스트에서 404 가 나요', '요청 URL 을 보세요. `/shop/api/api/v1/...` 처럼 앞부분이 두 번 붙었거나 엉뚱한 경로면 **프로젝트 설정의 prefix** 가 이 API 와 맞지 않는 것입니다. (1) 또는 (3) 서버의 경고에서 **prefix 비우기**.'],
          ['실제 서버 호출이 "Failed to fetch"', '`index.html` 을 직접 연 경우 서버가 CORS 를 허용하지 않으면 막힙니다. `npm run gate` 로 열어서 하세요.'],
          ['401 이 나요', '로그인이 필요한 API 입니다. Swagger 연결 › (2) 인증에서 로그인 실행 또는 쿠키 넣기, 또는 API 테스트 (3) 서버의 요청 헤더에 `Authorization: Bearer …`.'],
          ['"게이트 토큰이 맞지 않습니다"', '게이트를 다시 켰기 때문입니다. 화면을 새로고침하세요.'],
          ['Swagger 문서를 못 찾아요', 'Swagger 화면 위쪽의 문서 링크(`…/v3/api-docs`, `…-json`, `swagger.json`)를 직접 넣거나, 문서를 받아 **파일로 불러오기**.'],
          ['복사 버튼이 안 돼요', '`file://` 에서 브라우저가 클립보드를 막는 경우입니다. 코드를 드래그해 복사하거나 **파일 저장**.'],
          ['타입 이름 뒤에 2 가 붙어요', '같은 이름인데 모양이 다른 타입이 쌓였습니다. (6) 타입 이름을 서로 다르게 정해 주세요.'],
          ['입력이 사라졌어요', '브라우저 저장소를 지우면 사라집니다. 중요한 설정은 **내보내기** 로 파일을 받아 두세요.'],
        ],
      },
    ],
  },
];
