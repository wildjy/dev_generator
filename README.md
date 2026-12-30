# 개발 자동화 프레임 (dev-generator)

인터넷이 없는 폐쇄망에서도 쓸 수 있는 **규칙 기반 코드 생성기**입니다. AI 없이 동작하며, 같은 입력을 넣으면 항상 같은 코드가 나옵니다.
첫 번째 생성기는 **API → 타입 · API 호출 함수 · useQuery/useMutation** 이고, 결과를 레벨 1~5 중에서 골라 쓸 수 있습니다.

> 구조 · 생성 규칙 · Swagger/게이트 · 검증 · 결정 사항 · 변경 이력은 [docs/](docs/README.md) 에 자세히 정리되어 있습니다. 작업할 때마다 함께 갱신합니다.

## 실행

| 상황 | 방법 |
|---|---|
| 개발 PC (인터넷 O) · 실사용 | `npm install` → `npm run gate` (빌드 후 `http://127.0.0.1:5180`, 실제 서버 연결) |
| 프레임을 고칠 때 | `npm run dev` (`http://127.0.0.1:5181` 고정 — gate(5180) 와 동시에 띄울 수 있음, 저장하면 바로 반영 · 같은 게이트 중계가 붙어 있어 실제 서버 연결도 됨) |
| 공통 컴포넌트 보기 | `npm run storybook` → `http://127.0.0.1:5182` (스토리북) |
| 배포용 빌드 | `npm run build` → `dist/` 생성 |
| **폐쇄망 PC** | `dist/` 폴더(`index.html` + `fonts/` + `icons/` + `guide/`)만 복사 → `index.html` 더블클릭 |

> 처음 쓰는 사람은 화면 오른쪽 위 **설명서** 버튼(메뉴 › 안내 › 사용 설명서)부터 보세요. 화면 이미지와 함께 기능별 사용 방법을 단계별로 설명합니다. 화면을 바꾸면 `npm run guide:shots` 로 이미지를 다시 찍습니다.
>
> **API 테스트 › 실사용 화면** 탭에서는 생성 훅을 쓰는 화면 컴포넌트(Tailwind · sharedUI)를 실제로 그려 보고 코드를 복사할 수 있습니다.
>
> 생성 코드를 팀에서 어떻게 쓰는지(레벨 고르기 · queryKey · 무한 스크롤 · 캐시 갱신 · 오류 처리)는 메뉴 › 안내 › **API 코드 패턴 가이드**, 같은 내용의 문서는 [docs/api-patterns.md](docs/api-patterns.md) 입니다.
>
> 훅을 화면에서 쓰는 방법이 처음이면 메뉴 › 안내 › **실습: 휴대폰 번호 관리** — 팝업부터 Redux 까지 7단계를 직접 눌러 보며 배웁니다.

- `dist/index.html` 에 JS/CSS 가 모두 들어 있어 서버나 Node.js 가 필요 없습니다. (`vite-plugin-singlefile`)
- 입력값, 설정, 프리셋은 브라우저 localStorage 에 자동 저장됩니다.
- 팀원과 공유할 때는 상단 **내보내기/가져오기**(JSON 파일)를 사용합니다.
- `file://` 환경에서 클립보드 접근이 막히면 `execCommand` 방식으로 복사합니다. 그래도 실패하면 코드를 직접 선택해서 복사하세요.

## 온라인으로 보기 (GitHub Pages)

- 주소: https://wildjy.github.io/dev_generator/ — 휴대폰 · 다른 PC 에서 바로 열린다. `main` 에 `dist/` 가 바뀌어 push 되면 자동 배포 (`.github/workflows/pages.yml`).
- 게이트가 없어 Swagger 실제 서버 연결 · API 테스트의 실제 서버 호출은 안 된다 (목 서버 · 코드 생성 · 설명서는 그대로). 입력 · 쌓인 API 는 기기마다 브라우저에 따로 저장된다.
- 처음 한 번: 저장소 Settings › Pages › Source 를 "GitHub Actions" 로.

## 화면 구성

- **메뉴(우상단)**: 페이지 하나를 만드는 순서대로 단계별 생성기를 고릅니다. 지금은 1단계 **API 연동** · 2단계 **상태 · 폼** · 3단계 **UI 컴포넌트** · 4단계 **페이지 조립** · 5단계 **목 데이터 · 테스트**와, 여러 페이지를 한 번에 만드는 **모듈 조립**이 준비되어 있습니다. 메뉴 구성은 `src/shared/config/menu.ts` 에서 바꿉니다.
- **다크모드(우상단)**: 선택은 브라우저에 저장되고, 처음에는 OS 설정을 따릅니다. 색상은 `scripts/dark-mode.cjs`(PostCSS 플러그인)가 모든 색상 규칙의 `.dark` 버전을 자동으로 만들기 때문에 sharedUI 를 고치지 않아도 전체 화면에 적용됩니다. 아이콘은 `public/icons/dark` 의 밝은 버전으로 바뀝니다.

## API 쌓기

**출력**을 누를 때마다 현재 입력이 오른쪽 **쌓인 API 목록**에 추가되고, 결과 코드는 목록 전체로 다시 만들어집니다.

- 같은 도메인의 API 는 한 파일로 합쳐집니다.
  - types: 도메인별 한 파일에 타입이 차례로 쌓입니다. 똑같은 선언은 한 번만 남고, 이름이 같은데 모양이 다르면 나중 API 의 타입을 다른 이름(예: `ProductDetail2`)으로 만들고 경고를 띄웁니다.
  - api: `xxxApi` 객체(L5 는 엔드포인트 상수도)에 함수가 추가됩니다.
  - queries: `xxxQueries`(`createQueryKeys` 키) · `queryOptions`(L4+ 는 `xxxOptions`) 객체에 항목이 추가되고 훅이 늘어납니다.
  - mutations: 훅이 추가되고, 무효화 키는 **함께 쌓인 조회 API 의 queryKey 방식(도메인 prefix 등)** 을 따라 자동으로 맞춰집니다.
- 쌓인 API 중 일부만 합치려면 **골라서 합치기** 를 켜고 API 를 고릅니다. 쌓인 목록은 그대로입니다.
- 도메인과 함수명이 같은 입력을 다시 출력하면 새로 쌓지 않고 그 항목을 갱신합니다.
- 목록의 항목을 누르면 입력창에 불러오고, ✕ 로 뺄 수 있습니다. 목록은 브라우저에 저장됩니다.

## Swagger 연결 · 게이트 (메뉴 › 연결)

실제 Swagger(OpenAPI) 문서에 연결해 API 를 고르면 **"API 연동" 입력값을 자동으로 채워 쌓습니다.**

```bash
npm run gate        # 빌드 후 http://127.0.0.1:5180 이 열림 (GATE_PORT 로 포트 변경)
```

- **게이트**(`scripts/gate.mjs`): 내 PC 에서만 열리는 작은 중계 서버입니다. 페이지 대신 Swagger 문서 · API 를 호출하므로 CORS 제약이 없고, 서버가 준 로그인 쿠키를 보관해 다음 요청에 붙입니다.
  - 127.0.0.1 에만 열리고, 실행할 때마다 만든 토큰을 가진 페이지의 요청만 받습니다. 쿠키는 메모리에만 있어 게이트를 끄면 사라집니다.
  - `file://` 로 연 페이지에서는 게이트를 쓰지 않습니다 (기존처럼 오프라인 동작). 문서 JSON 을 파일로 받아 **파일로 불러오기** 도 됩니다.
- **연결 정보**: Swagger 주소(화면 주소 그대로 — 문서 JSON 위치는 자동으로 찾음), API 서버 주소, 공통 prefix(apiClient prefixUrl 에 포함된 경로), 공통 응답 래퍼 키. 연결하면 이 PC 의 브라우저에 저장되고, 여러 서버를 프로필로 바꿔 가며 쓸 수 있습니다.
- **인증**: 로그인 요청(예: `GET /auth/dev-login?userId=…`)을 실행하면 받은 쿠키를 게이트가 보관합니다. 또는 브라우저에서 복사한 쿠키를 직접 넣습니다.
- **API 목록**: 검색 · 태그 · 메서드로 거르고, 눌러서 변환 결과와 생성될 타입을 미리 봅니다. 고른 API 를 **쌓으면** 주소 · 메서드 · 용도 · 함수명(operationId) · 도메인(컨트롤러) · 파라미터(필수 · 타입 · 배열 · 설명) · 요청 본문 · 응답 구조가 채워집니다.
- **타입은 Swagger 스키마 그대로** 만듭니다: `$ref` 이름(DTO 꼬리 제거), `allOf` 합치기, `nullable` → `| null`, required 가 아니면 `?`, `enum` → 리터럴 유니온, 필드 설명 → JSDoc. 예시 칸을 고치면 그때부터는 예시로 추론합니다.
- 쌓을 때 함수명이 겹치면(도메인이 달라도) 도메인 이름을 붙여 구분합니다. 같은 Swagger API 를 다시 쌓으면 갱신합니다.
- 한 번 쌓고 API 연동으로 넘어가면 **① API 주소 위에 "Swagger API 에서 고르기"** 가 생깁니다. Swagger 연결 화면으로 돌아가지 않고 같은 문서의 다른 API 를 검색 · 선택한 뒤 **연동** → **출력 ▶** 으로 차례로 쌓을 수 있습니다.
- 변환이 어려운 부분은 안내로 보여 줍니다: 헤더 · 쿠키 파라미터(생성 코드에서 제외), 파일 업로드 본문, 순환 참조(`unknown`), 응답 스키마 없음.

## API 테스트 (메뉴 › 검증)

"API 연동" 에서 쌓은 API 의 **생성 코드를 브라우저에서 그대로 실행**해 결과를 눈으로 확인합니다. 1단계에서 출력한 뒤 나오는 **다음 단계: API 테스트** 로도 열 수 있습니다.

- 테스트할 API · 레벨(L1~L5)을 고르고 요청 값을 넣어 실행합니다. 생성 코드는 그 자리에서 JS 로 바꿔(sucrase) 실행하며, 훅은 React 렌더 없이 실제 `QueryClient` 로 돌립니다.
- 쌓인 API 는 끌어 놓기 · ↑ ↓ 로 순서를 바꾸고 ✕ 로 뺄 수 있습니다 (책 아이콘 = 사용 가이드) ("API 연동" 의 쌓인 목록에도 반영).
- 요청 값은 **저장** 해 두면 다른 화면에 다녀와도 · 새로 고침해도 유지됩니다 (userId 같은 고정 값). **저장 해제** 로 지웁니다.
- **목 서버**: 응답 예시로 서버를 흉내 냅니다. 시나리오 — 정상 · 느린 응답 · 구조 다름 · 빈 응답 · HTML 응답 · 400 · 401 · 404 · 500 · 네트워크 오류 · 시간 초과. **시나리오 전체** 로 한 번에 비교표를 만듭니다.
- **실제 서버**: 서버 주소와 헤더(Authorization 등)를 넣어 진짜로 호출합니다. 게이트로 열었으면 게이트가 중계하므로 CORS 제약이 없고 보관한 로그인 쿠키가 함께 갑니다. `file://` 로 열었으면 서버가 CORS 를 허용해야 합니다.
- 보여 주는 것
  - 요청: 메서드 · URL(빈 값으로 나간 쿼리 강조) · 헤더 · 본문
  - 응답: 상태코드 · 헤더 · 서버가 보낸 본문
  - 반환값: 훅의 `data` (공통 래퍼 해제 후), 복사 버튼
  - 오류: 실제로 던져진 오류 타입(`HTTPError` · `TimeoutError` · `TypeError` · `SyntaxError` …), 메시지, 원인, 서버 오류 본문, 화면에서 처리하는 예시 코드
  - 응답 타입 검사: 받은 값을 생성된 타입과 필드 단위로 비교 (누락 · 타입 다름 · 추가 필드). 실제 서버 응답이 Swagger 문서와 다르면 맞춤 — 조회는 실행할 때 받은 응답에 맞춰 자동으로 고쳐 다시 실행 (목록 · 필드 차이, Swagger 설명 유지), 변경은 "받은 응답을 응답 예시로 반영" 버튼
  - React Query: queryKey · 상태 · 실패 횟수, 변경 후 무효화된 조회 캐시, L5 응답 구조 경고
- **실사용 화면** 탭: 마지막 실행 값으로 생성 훅을 쓰는 화면 컴포넌트를 진짜 React Query 로 그립니다 (파란 창 테두리 = 실제 화면).
  - 화면 코드 두 버전: **순수 tsx + Tailwind** / **sharedUI 컴포넌트** (import 경로 = 프로젝트 설정 "sharedUI 경로"). 복사해서 프로젝트 `ui/` 에 넣으면 됩니다.
  - 조회 = 테스트한 훅의 화면(`XxxView`) + 무한 스크롤이면 "더 보기" 목록(`XxxInfiniteList`). 목 서버는 페이지마다 id 를 바꿔 3페이지까지 돌려주고 끝냅니다.
  - 변경 = 입력 폼(`XxxForm`) + 무효화 · 캐시 갱신 대상 조회 화면. 응답 지연(1 · 3초)으로 로딩 · 낙관적 업데이트 · 되돌림을 천천히 봅니다.

## 상태 · 폼 (메뉴 › 2단계)

"API 연동" 에서 쌓은 API 로 **입력 폼**(변경 API → 1단계 변경 훅) 또는 **검색 조건 폼**(조회 API → 결과에서 1단계 조회 훅)과 **화면 상태**를 만듭니다. API 테스트를 실행한 뒤 나오는 **다음 단계: 상태 · 폼** 으로도 열 수 있습니다.

1. ① 쌓인 API 를 골라 **가져오기** — 파라미터 · 본문 필드가 입력칸으로, Swagger 의 값 제약(필수 · 범위 · 길이 · 형식 · 개수) · 선택지가 규칙으로 채워집니다.
2. ② 입력 폼 / 검색 조건, 이름 · 설명. ③ 입력칸마다 라벨 · 값 타입 · 입력칸 종류(글자 · 숫자 · 선택 상자 · 라디오 · 체크박스 · 여러 개 체크 · 쉼표 목록 · 날짜 · 여러 줄) · 필수 · 기본값 · 규칙 · 오류 문구를 다듬습니다. 다른 칸의 값에 따라 칸을 보이거나 필수로 만들 수도 있습니다.
3. **출력** 후 레벨과 **출력 방식 탭**을 고릅니다 — 폼 방식(직접 useState / react-hook-form + zod) × 화면 상태(createSlice / create(zustand) / createContext + useContext / Redux Toolkit + React Query / useQuery(React Query 만)).
4. **보기 › 미리 보기** 로 생성된 화면을 그 자리에서 실행해 봅니다 — 입력 · 검증 오류 문구 · 제출 요청(목 서버) · 서버 검증 오류(400) · 검색 URL 쿼리 · 임시 저장 복원. 아래 요청 기록에 보낸 값이 남습니다.

조건이 없는 조회 API(카테고리 목록처럼 파라미터가 없는 GET)는 입력칸이 0개라 **목록 화면**을 만듭니다 — 들어오면 바로 불러와 목록을 보여 주고, 고른 항목을 화면 상태에 담습니다(폼 파일 없음).

레벨: L1 한 파일 · L2 모델 · 폼 훅 · 화면 상태 · 화면으로 분리 · L3 선택지 상수 · 검색 조건 URL 쿼리(Next.js) · L4 서버 검증 오류 → 입력칸 오류 · isDirty · L5 이탈 경고 · 작성 중 값 임시 저장. 요청 값 타입은 1단계 훅 타입에서 꺼내므로 같은 레벨의 1단계 코드와 함께 씁니다. 자세한 규칙은 [docs/form-generator.md](docs/form-generator.md).

## UI 컴포넌트 (메뉴 › 3단계)

"API 연동" 에서 쌓은 API 를 분석해 **목록 화면**(표 · 카드 · 총 n건 · 페이지 번호 · 위 검색 조건), **상세 화면**(항목 : 값), **입력 화면**(변경 API)을 만듭니다. 입력 · 검색 화면은 2단계 **상태 · 폼**이 만든 폼 훅을 가져와 sharedUI 로 그리므로, 2단계도 같은 API · 레벨 · 출력 방식으로 출력합니다.

1. ① 쌓인 API 를 골라 **가져오기**. 응답 구조 · 필드 이름 · 파라미터로 화면 종류, 페이지 넘김, 행 key, 이어지는 상세 API 를 정합니다.
2. ② 판단 근거를 보고 이름을 정합니다. 입력칸은 2단계에 저장된 입력을 쓰고(**2단계에서 다듬기** · **2단계 입력 다시 읽기**), 목록은 **목록 위에 검색 조건**을 켜고 끕니다. ③ **화면 설계표**에서 열마다 보임 · 라벨 · 역할(제목 · 상태 · 금액 · 날짜 · 이미지 · 링크 …) · 순서를 고칩니다. 상태 열은 선택지마다 라벨 · 배지 색도 고칩니다.
3. **출력** 후 레벨과 **출력 방식 탭**(UI 키트 sharedUI / Tailwind × 목록 모양 표 / 카드)을 고릅니다.

레벨: L1 한 파일 · L2 열 정의 + 로딩 · 오류 · 빈 화면 · 페이지 번호 · L3 표시 규칙(라벨 · 배지 색 맵, 금액 · 날짜 표기) · L4 뷰모델(순수 함수, 선택지를 빠짐없이 채우는 맵) · L5 정렬 · 모바일 카드. Swagger 에서 가져온 API 는 선택지 · 형식까지 보고 판단합니다. 자세한 규칙은 [docs/component-generator.md](docs/component-generator.md).

## 페이지 조립 (메뉴 › 4단계)

3단계 화면을 Next.js App Router 의 주소에 놓고 잇습니다 — 목록 `/products` → 행을 누르면 상세 `/products/[productId]`, "등록" 버튼 → `/products/new` → 저장하면 목록으로. 상세의 "수정" 버튼 → `/products/[productId]/edit`, "삭제" 버튼 → 확인 창 → 목록으로.

1. ① 에서 목록을 고르면 이어질 상세 · 등록 · 수정 · 삭제 API 를 쌓인 목록에서 찾아 채웁니다. 짝이 맞는 API 에는 "추천" 이 붙고, 놓을 수 없는 것은 이유와 함께 꺼집니다.
2. ② 주소와 제목, ③ 행을 누르면 상세 페이지로 갈지 레이어 팝업을 열지 · 등록 · 수정한 뒤 갈 곳을 정합니다.
3. ④ 목록의 검색 · 탭 · 정렬 · 페이지 번호를 켜고 끄고, ⑤ 아코디언 · 슬라이더 · 안내 상자 · 접는 상자 · 툴팁(모두 sharedUI)을 넣은 뒤 "출력". 레벨 · UI 키트는 3단계와 같게 고릅니다.
4. "미리 보기" 에서 페이지를 실제로 오가 볼 수 있습니다.

레벨: L1 라우트 파일 하나 · L2 페이지 컴포넌트 분리 · L3 경로 상수 · 제목(metadata) · L4 주소 값 검사 · L5 error.tsx · 주소 값 점검. 전체 레이아웃과 `QueryClientProvider` 는 프로젝트에 있어야 합니다. 자세히 [docs/page-generator.md](docs/page-generator.md).

## 목 데이터 · 테스트 (메뉴 › 5단계)

1단계가 만든 API 함수 · 훅을 서버 없이 시험하는 코드를 만듭니다 — 맞는 주소 · 본문을 보내는지, 오류를 전하는지, 값이 없을 때 요청하지 않는지.

1. ① 에서 시험할 API 를 고르고 "출력". 목 데이터는 1단계 응답 예시로 만듭니다.
2. 목 방식(MSW · 패키지 없는 fetch 대역)과 테스트 도구(Vitest · Jest)를 고릅니다. **레벨은 1단계와 같게** 둡니다.
3. 1단계 코드와 함께 프로젝트에 넣고, 설정 파일 첫머리의 패키지를 설치한 뒤 `npx vitest run` 또는 `npx jest`.

레벨: L1 API 함수 테스트 · L2 훅 테스트 · L3 목 데이터 만들기 함수 · 훅 오류 · L4 필수 값 검사 · L5 지연 · 오류 스위치. 자세히 [docs/mock-test-generator.md](docs/mock-test-generator.md).

## 사용 순서

1. API 주소를 붙여넣고 **URL 분석**을 누릅니다. Swagger 의 `GET /path?x={x}` 형태 그대로 붙여넣어도 됩니다. 메서드, path/query 파라미터, 함수명 · 도메인이 자동으로 채워지고, 무엇이 바뀌었는지 "URL 분석 결과" 박스에 나옵니다. 주소를 고친 뒤 다시 누르면 새 파라미터는 추가하고, 주소에 없는 파라미터는 "목록에서 정리"로 지울 수 있습니다.
   - Swagger 의 **curl 명령**(`curl -X 'GET' 'https://host/api/...?ids=1&ids=2' -H ...`)도 그대로 붙여넣을 수 있습니다. `-X` 로 메서드를, `-d` 본문(JSON)으로 요청 본문 예시를 채우고, 주소는 `GET https://host/...` 한 줄로 정리합니다.
   - 같은 쿼리 키가 여러 번 나오면(`years=2026&years=2025`, `ids[]=1`) `number[]` / `string[]` 배열 파라미터로 잡고, 생성 코드는 값마다 `append` 해서 같은 형태로 보냅니다.
2. 메서드와 용도를 고릅니다. GET 은 조회용(useQuery)만, PUT · PATCH · DELETE 는 변경용(useMutation)만 되고, POST 는 **조회용** 과 **변경용** 중에서 고릅니다 (처음에는 변경용, 검색 · 조회 API 로 보이면 조회용). 고른 메서드 · 용도에 맞춰 입력칸의 예시(placeholder)가 바뀝니다.
3. 파라미터를 추가하거나 수정합니다. 각 행에 이름, 타입, 위치(path/query/body), 필수 여부, 설명을 입력합니다.
4. queryKey 방식을 고릅니다: createQueryKeys(기본 — 프로젝트에 `@lukemorales/query-key-factory` 필요) / 함수명 기반 / 도메인 prefix / 파라미터 객체 / 고정 키 / 계층형. 선택지마다 미리보기가 표시됩니다.
5. 응답 Example Value 를 붙여넣고 타입 이름을 정합니다. 공통 래퍼가 있으면 래퍼 해제 키(예: `data`)를 입력합니다.
6. **출력**을 누른 뒤 L1~L5 를 바꿔 보며 필요한 탭(types / api / queries)을 복사하거나 저장합니다.

⚙ **프로젝트 설정**에서 다음 관례를 바꿀 수 있습니다: apiClient import 문, 호출식, 타입·api import 경로, URL 에서 제거할 prefix(예: `/api/v1`).

## 예시 (상단 "예시 불러오기")

목록 맨 위의 **필수 8개**는 실무에서 거의 매번 만나는 API 이고, 그 아래 **기본 9개**는 메서드 × 용도 조합마다 하나씩과, 필수 "상태 변경" 이 캐시를 채울 **주문 상세** 입니다 (상품 · 주문 · 회원).

### 필수

| 예시 | 주소 | 보여주는 것 |
|---|---|---|
| 로그인 | `POST /api/v1/auth/login` | 토큰 응답 타입, 성공 후 내 정보 캐시를 응답으로 채우기(setData, L4+) |
| 내 정보 | `GET /api/v1/members/me` | 파라미터 없음, 고정 키, 10분 캐시, 토큰이 있을 때만 요청(`enabledBy: accessToken`) |
| 공통 코드 | `GET /api/v1/codes?group=…` | 응답이 배열 그대로(`CodeItem[]`), 캐시 무기한(`Infinity`) — 선택 상자 옵션 |
| 관리자 목록 | `GET /api/v1/orders?status=…&status=…&from=&to=&keyword=&page=` | 배열 쿼리(값마다 append), 기간 · 검색어 선택 값(비면 안 보냄), 페이지 번호 표 |
| 종속 조회 | `GET /api/v1/orders/{orderId}/items` | 앞에서 고른 값이 있어야 요청 — 필수 파라미터라 `enabled: !!orderId` 자동 |
| 상태 변경 | `PATCH /api/v1/orders/{orderId}/status` | enum body(`'PAID' \| 'SHIPPED' \| …`), 응답으로 상세 캐시 갱신 + 목록 무효화 |
| 일괄 삭제 | `POST /api/v1/products/bulk-delete` | 배열 body(`{ ids: number[] }`), 처리 건수 응답, 목록 무효화 |
| 중복 확인 | `GET /api/v1/members/check-id?loginId=…` | 입력값이 있을 때만 요청, boolean 응답, `staleTime: 0` |

함께 쌓으면 캐시 연결까지 확인됩니다: 로그인 → 내 정보, 주문 목록 · 상세 · 품목 + 상태 변경.

### 기본

| 메서드 · 용도 | 예시 | 보여주는 것 |
|---|---|---|
| GET · 조회 | 상품 목록 `GET /api/v1/products?categoryId=…` | query 파라미터 4개(선택 포함), 공통 래퍼 `data` 해제, 파라미터 객체 키 |
| GET · 조회 | 상품 상세 `GET /api/v1/products/{productId}` | path 파라미터, 중첩 객체 · 배열 타입, 도메인 prefix 키 |
| POST · 조회 | 상품 검색 `POST /api/v1/products/search` | body 예시로 요청 타입 생성, POST 인데 `useQuery` |
| POST · 변경 | 주문 생성 `POST /api/v1/orders` | body 파라미터 행, `useMutation` + 조회 캐시 무효화 |
| PUT · 변경 | 상품 전체 수정 `PUT /api/v1/products/{productId}` | path + body 예시 |
| PATCH · 변경 | 재고 수정 `PATCH /api/v1/products/{productId}/stock` | path + body 1개, 응답 없음 |
| DELETE · 변경 | 상품 삭제 `DELETE /api/v1/products/{productId}` | path 만, 응답 없음(void) |
| GET · 조회 | 상품 리뷰 `GET /api/v1/products/{productId}/reviews?cursor=…` | 커서 무한 스크롤, 계층형 키 |
| GET · 조회 | 주문 상세 `GET /api/v1/orders/{orderId}` | path, 필수 "상태 변경"(`updateOrderStatus`)의 캐시 직접 갱신 대상 — 함께 쌓으면 응답으로 바로 덮어씀 |

## 레벨

| Lv | 타입 | API 함수 | Query / Mutation |
|---|---|---|---|
| 1 기본 | 인라인 `type` 하나 | `fetch` 직접 호출 | 컴포넌트 안에서 바로 사용하는 예시 |
| 2 분리 | 중첩 객체를 `interface` 로 분리 | 공통 `apiClient()`(ky) | 커스텀 훅 + `enabled` |
| 3 팀 표준 | 예시값 JSDoc, 같은 구조 중복 제거 | 도메인 객체 `xxxApi` | `createQueryKeys` 키 + `queryOptions` 객체 + 훅, mutation options |
| 4 타입 안전 | `Params` 단일 객체, `ApiResponse<T>` | `searchParams`, `AbortSignal` | Key Factory + v5 `queryOptions()`, `select` 제네릭, `UseMutationOptions` + invalidate |
| 5 고급 | 런타임 타입 가드 `isXxx()` | 엔드포인트 상수, 응답 구조 경고 | Suspense / prefetch / invalidate 헬퍼, `keepPreviousData`, `mutationKey` + `onSettled` |

## 검증

```bash
npm run docs:practice     # 실습 장의 API 코드 다시 만들기 (생성 규칙을 바꾸면 다시)
npm run check:practice    # 실습 7단계를 브라우저로 눌러 보기 (npm run build 뒤에)
npm run check:panes       # 좌우 두 칸이 따로 스크롤되는지 (npm run build 뒤에)
npm run docs:patterns     # 패턴 가이드 → docs/api-patterns.md (생성 규칙을 바꾸면 다시)
npm run verify            # 예시 · 무한 스크롤 · 쌓기(캐시 갱신 · 오류 타입 포함) + 예시 Swagger 변환, 레벨 5 조합을 ① tsc 타입 검사 ② 목 서버로 실제 실행 검사
npm run verify -- --print # 생성된 코드도 함께 출력
npm run verify -- --openapi <문서.json> [--unwrap data] [--singles]
                          # 그 Swagger 문서의 API 를 전부 쌓아 L1~L5 로 생성 · 검사 (예시 문서 scripts/fixtures/openapi-sample.json 은 항상 포함)
npm run verify:form       # 상태 · 폼만: 예시 × L1~5 × 폼 방식 × 화면 상태 조합 tsc + 실행 검사 (npm run verify 에 포함)
npm run verify:matrix     # 여러 모양의 API 문서 54개 → 화면 · 코드 · 목 서버 요청 검사 (npm run verify 에 포함)
npm run verify:mock       # 목 데이터 · 테스트만: 생성된 테스트를 Vitest · Jest 로 실제 실행 (npm run verify 에 포함)
npm run verify:component  # UI 컴포넌트만: 화면 분석 기대값 + 465 조합 tsc + 뷰모델 실행 검사 (npm run verify 에 포함)
```

**실행 검사**는 생성된 코드를 실제로 실행해 로컬 목 서버(응답 예시를 그대로 돌려주는 서버)로 요청을 보냅니다. React 화면 없이 `useQuery` / `useMutation` 에 넘긴 옵션을 가로채 진짜 `QueryClient` 로 실행합니다.

- API 함수: 메서드, 경로(path 파라미터 치환), 쿼리스트링, 요청 본문, 반환값(공통 래퍼 해제)
- 조회 훅: 같은 인자면 같은 queryKey, 다른 인자면 다른 queryKey, queryFn 결과 / L5 는 prefetch 가 훅과 같은 키에 들어가는지, 응답 구조가 다르면 경고가 뜨는지
- 변경 훅: 요청과 반환값, 저장 후 무효화 대상 조회의 캐시가 실제로 무효화되는지 (쌓기 묶음에서는 다른 도메인의 조회까지)

생성 규칙(`src/features/api-codegen/**`, `src/entities/api/**`)을 수정한 뒤에는 반드시 실행하세요. 첫 단계에서 FSD 의존 규칙(`npm run check:fsd`)도 검사합니다.

## 구조

```
scripts/
├─ check-fsd.mjs         # FSD 의존 규칙 검사 (verify 첫 단계)
├─ verify.mjs            # 생성 코드 검증 (타입 검사 → 실행 검사)
├─ verify-runtime.mjs    # 실행 검사: 생성 코드를 실제로 돌려 목 서버에 요청
├─ verify-form.mjs       # 상태 · 폼 생성 코드 검증 (tsc → verify-form-runtime.mjs 실행 검사)
├─ gate.mjs              # 게이트: localhost 로 페이지 제공 + Swagger · API 호출 중계 + 쿠키 보관
├─ fixtures/openapi-sample.json  # Swagger 변환 검사용 예시 문서
├─ draw-icons.mjs        # 로컬 아이콘 그리기 → public/icons (+ dark/)
├─ guide-shots.mjs       # 사용 설명서 이미지 촬영 → public/guide (npm run guide:shots)
├─ practice-code.mjs     # 실습 장의 API 코드 만들기 · 대조 (npm run docs:practice)
├─ check-practice-browser.mjs  # 실습 장 브라우저 점검 (npm run check:practice)
├─ patterns-md.mjs       # 패턴 가이드 → docs/api-patterns.md (npm run docs:patterns)
└─ dark-mode.cjs         # 다크모드 PostCSS 플러그인
public/
├─ fonts/                # Pretendard (SIL OFL 1.1)
└─ icons/                # sharedUI 가 쓰는 아이콘 28종 (로컬 SVG)
src/                     # FSD (Feature-Sliced Design) — 위 계층만 아래 계층을 가져옵니다
├─ app/                  # 진입(main.tsx) · App(헤더 · 페이지 전환) · registry(생성기 등록) · styles/
├─ pages/                # generator(생성기 작업 화면) · swagger · api-test · planned(준비 중)
├─ widgets/              # output-panel(레벨 · 탭 · 복사/저장 · 쌓기 · 코드/미리 보기) · screen-preview(상태 · 폼 · UI 컴포넌트 미리 보기) · app-menu · icon-gallery
├─ features/
│  ├─ api-codegen/       # 첫 번째 생성기: ui/ApiForm · ui/sections(입력 화면) · model/useApiForm · model/analyze(URL 분석) · lib/gen* · lib/api · lib/query(레벨별 코드 생성)
│  ├─ form-codegen/      # 두 번째 생성기(상태 · 폼): ui/FormInputForm · model/types · lib/fromApi(API → 입력칸) · lib/gen*(모델 · 훅 · 화면 상태 · 화면)
│  ├─ api-test/          # 생성 코드 브라우저 실행기 (model/runTest · env · usagePreview · lib/loader · mock · paged · classify · checkType · usage/)
│  └─ swagger-import/    # OpenAPI → 입력값 변환 (lib/readDoc · schema · convert)
├─ entities/api/         # ApiInput 모델 · Spec(입력 정규화) · parseUrl · naming · inferType(JSON → 구조) · printType(구조 → interface)
└─ shared/
   ├─ ui/                # sharedUI/(범용 UI 컴포넌트) · kit/(이 도구 전용 · 색 규칙 tone.ts) · CodeBlock
   ├─ api/gate.ts        # 게이트 연결 (gateFetch · 쿠키)
   ├─ lib/               # io(클립보드 · 파일 · localStorage) · generator(Generator 규격) · next-link(shim)
   └─ config/            # menu(우상단 메뉴) · storage(저장 키 · 공통값) · icons(아이콘 목록, npm run icons 가 생성)
```

### 새 생성기 추가

`src/features/<이름>/` 에 `Generator<Input, Settings>` 를 구현해 `index.ts` 에서 export 하고, `src/app/registry.ts` 에 추가한 뒤 `src/shared/config/menu.ts` 의 단계에 `generatorId` 를 연결하면 메뉴에 나타납니다. 자세한 규칙은 `docs/architecture.md` 의 FSD 절.

## sharedUI (공통 UI 컴포넌트)

- 화면은 `src/shared/ui/sharedUI` 의 공통 UI 컴포넌트를 그대로 사용합니다. 이 도구 전용 부품은 `src/shared/ui/kit/` 에 있고, 화면 코드는 둘을 함께 내보내는 `@/shared/ui` 에서 가져옵니다.

  | 화면 요소 | sharedUI 컴포넌트 |
  |---|---|
  | 버튼 · 버튼 묶음 | `Button`, `ButtonBox` |
  | 메서드/용도 선택 | `Chip` (filter) |
  | 입력칸 · 선택칸 · 필수 토글 | `TextInput`, `Select`, `Toggle` |
  | 섹션 제목 · 설명 | `Title`, `SubTitle` |
  | 안내 · 경고 · 오류 | `InfoText`, `InfoBox` |
  | 레벨 선택 · 파일 탭 | `Tab` (type2 · type4) |
  | 설정 · 프리셋 · 저장 · 초기화 팝업 | `LayerPopup` |
  | 알림 | `ToastPopup` |
  | 출력 레벨 · 경고 수 · 줄 수 표시 | `StatusBadge` |

- 회사 전용 부분은 다음처럼 바꿨습니다.
  - **외부 이미지 → 로컬 아이콘**: 컴포넌트가 외부 서버에서 불러오던 아이콘을 `public/icons/*.svg` 로 새로 그리고, 소스의 주소를 `icons/<이름>.svg` 상대경로로 바꿨습니다. 폐쇄망 · `file://` 에서도 그대로 보입니다. 아이콘을 고치려면 `scripts/draw-icons.mjs` 수정 후 `npm run icons`. 화면 우상단 **아이콘 목록**에서 확인할 수 있습니다.
  - **업무 전용 컴포넌트 제외**: 광고 배너, 쿠폰, 서비스 전용 레이아웃, 업무 전용 리포트 · 결과 화면, 업무 전용 검색, 사내 공통 코드 정의는 범용 UI 가 아니라서 넣지 않았습니다.
  - 백업(`bak`) 파일은 넣지 않았습니다. storybook 은 원본 것을 옮기지 않고 이 저장소에서 새로 작성했습니다 (컴포넌트 폴더마다 `storybook/`).
  - `next/link` 는 `src/shared/lib/next-link.tsx` 로 대체합니다. (vite alias + tsconfig paths)
