# 검증 · 테스트

세 겹으로 확인한다: **① `npm run verify`(Node, 자동)** · **② API 테스트 페이지(브라우저, 눈으로)** · **③ 브라우저 점검(헤드리스 Chrome, 작업할 때)**.

## ① `npm run verify` (`scripts/verify.mjs`)

```bash
npm run verify
npm run verify -- --print                                   # 생성 코드 출력
npm run verify -- --openapi <문서.json> [--unwrap data] [--singles]
```

`npm run verify` = `scripts/verify-all.mjs` — FSD → `verify.mjs`(인자 그대로) → `verify-form.mjs` → `verify-component.mjs` → `verify-page.mjs` → `verify-mock.mjs`(넷 다 `--print` 만) → `verify-matrix.mjs` 차례로, 실패하면 멈춘다. 공개 문서로 해 보기: DummyJSON, FakeRESTApi, Petstore v2 (`pages/swagger/model/publicSwaggers.ts` 의 주소를 받아 `--openapi` 로).

0. **FSD 의존 규칙** (`scripts/check-fsd.mjs`, `npm run check:fsd` 로 따로도 실행) — 위 계층 import · 같은 계층 다른 슬라이스 · 공개 API 우회 · 슬라이스 밖 상대경로를 잡는다. 실패하면 이후 단계를 돌리지 않는다. 규칙은 architecture.md 의 폴더 절.
1. **주소 해석 검사** — curl · 배열 쿼리 · `{x}` · `ids[]` · `:id` · `--request=` · `-d` 만 있는 POST, "URL 분석" 규칙(새 행 · 배열 승격 · path 이동 · 주소에 없는 행 · 이름 재제안 · 사용자 이름 유지 · 본문 채움 · 도메인 제안), 메서드 ↔ 용도 규칙(선택지 · 저장값 바로잡기 · POST 제안 · Swagger 2.0/3.x) 등 104개 (`parseCases`).
1-1. **사용 가이드 검사** — 예시 API · 예시 Swagger 26개로 `buildApiGuide`: 파라미터가 꼭 넣을 값 / 선택 값에 맞게 들어갔는지, 예시 값 62개가 자기 규칙을 지키는지(`checkGuideValue`), 요청 주소에 `{}` 가 남지 않는지, 채우기 값(파라미터 · 본문 · enabled 조건). 단위 점검 13개(규칙 문장 · 설명에 적힌 값 · 빈 값 · 범위 · 정수 · 선택지 · 개수 · 이메일 · 패턴, 덮어쓰기로 필수 · 규칙 · 라벨 바꾸기).
2. **케이스 생성** — `.verify-out/cases/cNNN/` 에 파일로 쓴다. 목록은 `.verify-out/index.txt`.
   - 예시 8종 × (조회/변경 반전 · keyStyle 6종) + 무한 스크롤 변형 9 (페이지 · 커서 × 판단식 자동 경우들) + 엣지(파라미터 없음 · text · boolean · body 배열 · curl 배열 쿼리 · curl POST)
   - 쌓기 (예시 전부 · 도메인 prefix 무효화 · 같은 모양 공유 · keyStyle 혼합 · 계층형 · setData · 낙관적 · 다른 도메인 낙관적 · 대상 없음(TODO)) + 훅 오류 타입 3종(`DefaultError` · `HTTPError` · 직접 만든 `ApiError`, 케이스별 `settings`) + 래퍼 키가 다른 API(구조 4가지 · 순서 반대)
   - 예시 Swagger 문서: 전체 쌓기 + API 하나씩
   - `--openapi`: 그 문서 전체 쌓기 (+ `--singles` 면 하나씩)
   - 모두 L1~L5
3. **tsc 타입 검사** (넷으로 나눠 동시에) — `ky` · `@tanstack/react-query` · `@types/react` 실제 타입으로 `strict` 검사. L2 이상 케이스는 **실사용 화면 코드**(`usageView`, Tailwind · sharedUI 두 버전)도 케이스의 `ui/` 에 써서 함께 검사한다 (`@/shared/ui/sharedUI/*` · `next/link` 는 저장소 원본으로 경로 연결).
4. **실행 검사** (`scripts/verify-runtime.mjs`) — 케이스마다 esbuild 로 묶어 실제로 실행한다.
   - `@/shared/api` → ky 스텁(목 서버 주소), `@tanstack/react-query` → 훅 옵션을 가로채는 shim (렌더 없이 진짜 `QueryClient` 로 실행)
   - Node http 목 서버가 `responseExample` 을 돌려준다 (메서드 + 경로 정규식으로 라우팅, 경로 파라미터가 적은 고정 경로부터 — `/user/login` 이 `/user/{username}` 보다 먼저). L1 의 상대 · 절대 주소 fetch 도 목 서버로 돌린다.
   - 확인 항목:
     - 요청: 메서드, 경로(파라미터 치환 · 인코딩), 쿼리 값(배열은 `getAll` 순서까지), 정의되지 않은 쿼리 없음, 본문
     - **선택 쿼리를 비우고 호출하면 쿼리스트링에서 빠지는지**
     - 반환값 (래퍼 해제, 변경 void → `undefined`, 조회 void → `null`)
     - queryKey: 같은 인자 → 같은 키, 다른 인자 → 다른 키 (static 제외)
     - L5: prefetch 가 훅과 같은 키에 들어가는지, 구조가 다르면 경고가 뜨는지 (필수 필드가 있는 응답만)
     - 변경: 무효화 대상 조회를 먼저 캐시에 올리고, 실행 후 `isInvalidated` 인지 (없으면 `invalidateQueries` 호출 확인)
     - 무한 스크롤(`checkInfinite`): 첫 페이지 · 다음 페이지 요청 값, 키가 일반 훅과 다르고 `'infinite'` 포함, L5 prefetch
     - 캐시 직접 갱신: setData 는 응답이 대상 캐시에 들어가는지 (verify 는 수정 응답을 상세와 다른 값으로 둬 확인), 낙관적은 요청 값 병합 · 무효화 · 500 응답(`failStatus`) 시 되돌림
   - Swagger 문서 케이스는 문서마다 prefix 설정이 달라 `runRuntime` 을 따로 돌린다.

결과 예 (문서 기준 커밋): 725 케이스(단일 106 + 쌓기 27, 실사용 화면 코드 3,008개 포함), 실행 검사 31,898개 통과. 예시는 필수 · 기본 17개가 모두 케이스가 되고, 위치로 고르는 변형 · 쌓기 케이스는 `BASIC_SAMPLES`, 필수 쌓기(로그인 → 내 정보 · 주문 목록 · 상세 · 품목 + 상태 변경 · 필수 전부 · 필수 + 기본 전부)는 함수명으로 찾는다. 마지막에 `docs/api-patterns.md` 가 지금 생성 결과로 만든 것과 같은지 확인한다(다르면 `npm run docs:patterns`). 대형 실제 문서(API 343개)도 `--openapi` 로 전부 통과(25,076개).

   - 게이트 중계: 원래 서버가 캐시를 허용해도(`cache-control` · `expires` 등 4가지) 응답은 `no-store`
5. **상태 · 폼** (`scripts/verify-form.mjs` · `verify-form-runtime.mjs`, `npm run verify:form` 로 따로도) — 입력 38개(`FORM_SAMPLES` · 경로 값 → 화면 props 의 경우 5 · 거꾸로 된 기간의 경우 7 · 입력칸 조건의 경우 8 · 예시 Swagger 문서) × L1~5 × 폼 방식 · 화면 상태 · UI 키트 × 폴더 구조 4 = **3,990 조합**을 1단계 생성 코드와 같은 폴더(`.verify-out/form/cases/fNNNN/`)에 써서 tsc + FSD 계층 규칙 · 경로 겹침 검사 (react-hook-form · zod · @hookform/resolvers · @reduxjs/toolkit · react-redux · zustand 실제 타입, `next/navigation` 은 stub). 이어서 FSD 케이스의 모델 · store 파일을 묶어 **실행 검사 16,510개** — 규칙 위반은 그 칸에만 오류 문구, 올바른 값 통과 · 타입 변환, 비운 선택 칸, 요청 값에 모든 값, toValues · URL 쿼리 왕복, 서버 오류 → 입력칸 오류, createSlice · zustand, 목록 모드(폼 파일 없음 · select · reset). 자세한 내용 form-generator.md.

6. **UI 컴포넌트** (`scripts/verify-component.mjs`, `npm run verify:component` 로 따로도) — 화면 분석 기대값(주문 · 상품 목록, 상품 상세, 종속 조회, 변경 API = 입력 화면, 검색 조건 켬 · 끔), 입력 148개(3단계 예시 · 조건 규칙의 경우 12 · 수정 화면 · 확인 창의 경우 14 · 일괄 처리의 경우 13 · 1단계 예시의 API · 2단계 예시의 입력 폼 · 검색 조건 · 예시 Swagger 문서의 상품 목록 · 상세) × L1~5 × UI 키트 2 × 목록 모양 2 (· 폼 방식 2 · 화면 상태 5 — FSD 전부, 나머지 구조는 레벨마다 하나) = **5,980 조합**을 1단계 코드 · 2단계 코드(같은 레벨 · 폼 방식 · 화면 상태)와 같은 폴더(`.verify-out/component/cases/kNNNN/`)에 써서 tsc(sharedUI · react-hook-form · zod · Redux Toolkit · zustand 실제 타입, `next/navigation` 은 stub, 메모리 때문에 8묶음으로 나눠 3개씩 — 약 6분) + FSD 계층(widgets) · 경로 겹침 · 경고 없음(응답에 없는 입력칸 경고는 정해 둔 입력에서만 — `MISSING_FIELDS`). 이어서 L4 뷰모델 실행 11개, 입력 · 검색 화면 글자 검사 6개. 자세한 내용 component-generator.md.
7. **페이지 조립** (`scripts/verify-page.mjs`, `npm run verify:page` 로 따로도) — 묶음 64개 × 레벨 × 키트 × 구조 4 → 1,600개 조합 tsc, 계층 · 이어짐 · 추천 · 블록 · 수정 · 삭제 · 주소 판단 54,089개, L5 주소 값 점검 98개 실행. 자세히 [page-generator.md](page-generator.md) "검증".
8. **목 데이터 · 테스트** (`scripts/verify-mock.mjs`, `npm run verify:mock` 로 따로도, 약 1분) — 생성된 테스트를 Vitest · Jest 로 실제 실행하고, 망가뜨린 1단계 코드를 잡아내는지 본다. 자세히 [mock-test-generator.md](mock-test-generator.md) "검증".
9. **API 문서 조합** (`scripts/verify-matrix.mjs`, `npm run verify:matrix` 로 따로도, 약 10초) — "어떤 API 가 들어와도" 를 보는 검사. 11개 축(Swagger 버전 · 감싸개 · 목록 자리 · 전체 개수 · 페이지 방식 · 정렬 방식 · 기간 표기 · ID · GET / POST 본문 · 필수 여부 · 응답 예시)에서 **모든 두 값의 짝**이 한 번은 나오게 문서 54개를 만들고, 레벨 5 = 270묶음을 tsc. 목 서버에 759번 요청해 페이지를 이어 붙인 결과 · 정렬 순서 · 기간이 맞는지 1,221개 검사. 세 값 이상이 겹칠 때만 나는 문제와 축에 없는 모양은 보지 못한다. 검사마다 `.verify-out` 안의 자기 폴더만 비우므로 급하면 따로따로 동시에 돌려도 된다.

**검사가 제대로 잡는지 확인하는 법**: 생성 규칙을 일부러 망가뜨려(경로 접미사, 무효화 도메인, 래퍼 해제 생략, queryKey 가 파라미터 무시 등) 실패가 나오는지 본 뒤 되돌린다. 새 검사를 추가하면 고치기 전 코드로 한 번 돌려 실패하는지 확인한다.

## ② API 테스트 페이지 (`src/pages/api-test` 화면 + `src/features/api-test` 실행기)

메뉴 › 검증 › API 테스트, 맨 위 단계 줄, 또는 1단계 출력 옆 "다음 단계: API 테스트". 쌓인 API 의 **생성 코드를 브라우저에서 그대로 실행**한다.

- 실행기 (`features/api-test`): `model/runTest.ts`(실행 흐름) · `lib/loader.ts`(모듈 해석) · `lib/mock.ts`(목 서버) · `lib/classify.ts`(오류 분류) · `lib/checkType.ts`(응답 타입 검사) · `lib/args.ts`(훅 인자 · 기본값), 상수 `model/constants.ts`(`SCENARIOS` · `KY_TIMEOUT` · `RUNNER_TIMEOUT`), 타입 `model/types.ts`. 화면 상태 · 동작은 `pages/api-test/model/useApiTester.ts`, 결과 화면은 `ui/ResultView.tsx` · `ui/ExchangeView.tsx`.
- 실행 방식: 생성 파일을 `sucrase` 로 TS → CJS 변환 후 `new Function` 으로 실행. 모듈 해석 — 상대경로, `apiImportPath`, 타입 경로, 외부(`ky`, react-query shim, `react`), apiClient 모듈(Proxy, 호출 · ky 메서드 모두 가능).
- 요청 기록 fetch (`tracedFetch`): 모든 요청 · 응답(헤더 · 본문 · 시간)을 기록. ky 는 `retry 0`, `timeout` 은 목 서버 3초 · 실제 서버 25초 (`timeoutsFor` — 목은 "시간 초과" 시나리오를 빨리 보려고 짧게, 실제 서버는 느린 검색 · 조회도 있으므로 길게, 게이트 중계 제한 30초보다 짧게). 전체 실행 제한 목 6초 · 실제 30초(`RunnerTimeout`, L1 fetch 는 시간 제한이 없음을 알려 줌).
- **목 서버 경로**: 생성 코드가 실제로 요청하는 경로(`stripPrefix` + `/` + 상대경로)와 입력 주소 그대로(`rawPath`) 둘 다 받는다 (`lib/mock.ts` 의 `routeRegExp`). 주소에 prefix 가 없는데 prefix 설정이 있으면 요청 경로가 입력 주소와 달라지기 때문.
- **prefix 경고**: 프로젝트 설정의 prefix 가 이 API 주소에 없으면(`prefixMissing`) ③ 서버 칸에 경고 + "prefix 비우기" (비우면 "API 연동" 설정에도 저장).
- **순서 바꾸기**: ① 테스트할 API 에 2개 이상 쌓여 있으면 손잡이 ⠿ 끌기(공통 `useDragReorder` — 포인터 이벤트라 마우스 · 터치 모두) 또는 ↑ ↓ 버튼(공통 `RowActions` size md, `moveOnDesktop` — PC 만)으로 순서를 바꾼다 (`useApiTester.moveApi`). "API 연동" 의 쌓기 목록(`api-query:stack`)에 그대로 저장 → 출력 · 생성 순서도 같이 바뀐다. 선택 · 입력 값은 API 키 기준이라 유지.
- **빼기**: 쌓인 API 가 있으면 각 행 오른쪽 **✕** 로 목록에서 뺀다 (`useApiTester.removeApi`, "API 연동" 쌓인 목록 칩의 ✕ 와 같음 — 확인 창 없음). `api-query:stack` 에 저장, 다 빼면 "API 연동" 의 현재 입력(`api-query:input`)으로 돌아간다. 고른 API 를 빼면 첫 API 가 선택된다.
- **요청 값 저장**: ② 요청 값의 **저장** → `tester:values` 에 API 키별로 저장, 다른 화면에 다녀오거나 새로 고침해도 그 값으로 채운다 (저장 안 한 값은 화면을 떠나면 기본값). 입력칸 = 입력 중 값 → 저장값 → 기본값 순. 상태 안내: 저장 안 함 · 저장한 값 · 저장 후 바뀜. **저장 해제** 는 저장값만 지우고 지금 입력칸은 그대로. "기본값으로" 는 입력칸만 기본값으로.
- **사용 가이드** (`entities/api` `ApiGuideModal`, context `api-test`): ① 목록 행마다 **책 아이콘**(`IconButton`), ② 요청 값 머리 **사용 가이드**. 한눈에 보기(조회 / 변경 · 필수 · 선택 개수 · 응답 모양 · 예시 요청 주소) · 따라하기 · 꼭 넣을 값 / 선택 값 표(규칙 문장 · 선택지 · 예시 값 · 비워 두면) · 조건 · 본문 · 응답 필드. **지금 넣은 값** 열이 입력칸(본문 필드는 본문 JSON 안의 값)을 규칙과 비교, **예시 값으로 채우기** 가 `fill` 을 입력칸 · 본문에 넣는다. ② 입력칸 안내에 규칙 · 선택지, 규칙에 맞지 않는 값은 요청 값 아래 한 줄(본문 JSON 안 필드는 팝업에서만).
- **반환값 복사**: 실행 결과의 "반환값 — 훅의 data" 카드 오른쪽 위 **복사** → `JSON.stringify(data, null, 2)` (복사됨 ✓ 1.5초).
- **열 때 선택**: 단계 줄 · 다음 단계 버튼은 지금 API 를 `tester:selected` 에 넣고 이동한다. 실행한 뒤 나오는 "다음 단계: 상태 · 폼" 은 고른 API 를 2단계에 넘긴다.
- **목 서버 시나리오 11개**: 정상 · 느린 응답(1.5초) · 구조 다름(첫 키 제거 + 숫자 → 문자열) · 빈 응답(204) · HTML · 400 · 401 · 404 · 500 · 네트워크 오류 · 시간 초과. "시나리오 전체" = 비교표.
- **실제 서버**: 서버 주소 + 헤더 (값이 빈 줄 · `Bearer` 처럼 토큰 없이 인증 방식 이름만 있는 줄은 보내지 않음). 게이트로 열었으면 `gateFetch` 로 중계 (CORS 없음, 보관 쿠키 전송).
- **오류 분류** (`classify`): `HTTPError`(서버 본문 포함) · L1 `요청 실패: NNN` · `TimeoutError` · `RunnerTimeout` · `AbortError` · `TypeError`(네트워크 · CORS · 게이트 연결 실패) · `SyntaxError`(파싱) · "Query data cannot be undefined" · 그 밖의 `TypeError`(코드). 각각 원인 · 화면 처리 예시 코드.
  - 파싱 오류는 실제로 받은 본문으로 구체화 (`runTest.ts` `refineParse`): 빈 본문(예: NestJS 핸들러가 null · undefined 를 돌려 201 + 빈 본문) · HTML(로그인 · 프록시 오류 페이지) · 그 밖의 글자(앞부분 표시). 빈 본문이면 빈 본문을 null 로 읽는 처리 예시.
- **오류가 난 곳** (`lib/origin.ts` `traceOrigin` → `ErrorInfo.source`): 상자 맨 위에 핵심 문구 하나(서버 메시지, 없으면 판단 근거)를 크게 보인다. 오류 종류가 아니라 실제로 오간 요청 · 응답으로 정한다. 요약 · 비교표 · 실행 기록의 뱃지(`OriginBadge`) + 근거 상자(`OriginPanel`: 이유 · 서버 메시지 · 보낸 요청 ↔ API 정보에서 다른 칸 · 다음에 확인할 것).
  - 코드 오류 = 요청 전에 멈춤 · 2xx 를 받은 뒤 멈춤 / 서버가 거절(보낸 값 · 권한) = 3xx · 4xx / 서버 오류 = 5xx · 408 · 429 · 2xx 인데 JSON 이 아니거나 빈 본문 / 연결 문제 = 답을 못 받음(연결 실패 · 시간 초과 · 게이트 오류).
  - 5xx 여도 보낸 값이 문서와 다르면 그것부터 고치라고 안내한다 (값 검사 없이 500 을 내는 서버).
- **응답 타입 검사** (`checkType`): 받은 값을 생성 타입 구조와 필드별로 비교 — 일치 · 누락 · 타입 다름 · 추가 필드.
  - **자동 보정** (실제 서버 · 조회): 응답이 타입과 다르면(누락 · 타입 다름 · 타입에 없는 필드) 실행할 때 고쳐 다시 실행한다 (`useApiTester.fixFor`).
    - 받은 응답으로 추론한 구조에 Swagger 구조를 겹친다 (`fromBody` · `keepDocs`): 같은 이름 필드의 설명 · 타입 이름 · null 가능을 옮기고, null · 빈 배열이라 모르는 값은 Swagger 타입, Swagger 에만 있는 필드는 선택(?)으로 남긴다 — 단 이름이 하나도 겹치지 않는 객체는 Swagger 쪽을 버린다 (예: 문서는 `{ userId, userName }`, 실제는 `{ user: {…}, token }`).
    - 객체 → 객체 배열이고 배열로 감싸기만 하면 맞을 때는 아래 배열 보정이 우선 (Swagger 구조 그대로).
  - **자동 배열 보정**: 생성 타입은 객체인데 데이터(래퍼 해제 후)가 객체 배열이면 `lib/fixResponse.ts` 의 `asArrayFix` 로 응답 예시를 배열로 감싸고(래퍼가 있으면 그 안쪽만), Swagger 구조(`schema.response.shape`)도 배열로 바꿔 필드 설명 · null 가능 · 유니언을 살린다. 그 입력으로 다시 생성해 한 번 더 실행하고, 결과 위에 안내(`RunResult.autoFixed`). Swagger 문서가 목록 응답을 객체 하나로 적은 경우 — 실사용 화면이 `data.필드` 로 읽어 값이 비던 문제.
  - 그 밖의 차이는 **받은 응답을 응답 예시로 반영** (`useApiTester.applyRealResponse`, 객체 → 배열이면 같은 `asArrayFix`, 아니면 `fromBody`): 마지막 2xx 응답 본문(공통 래퍼 포함 그대로, 배열은 앞 20개)을 그 API 의 `responseExample` 로 — `api-query:stack`(쌓인 API 가 없으면 `api-query:input`)에 저장. 다시 실행하면 새 타입으로 검사 · 실사용 화면을 그린다. 응답 전체 모양부터 다르면(객체 ↔ 배열) 그 사실을 따로 알린다. 목 서버 결과에는 나오지 않는다.
  - 실사용 화면 탭도 그 실행의 실제 응답이 타입과 달랐으면 "값이 비어 보일 수 있다" 안내를 띄운다.
- React Query: queryKey · 상태 · 실패 횟수 · 무효화된 조회 · L5 구조 경고. 입력 값: path · query · body, 배열은 쉼표 구분, 선택 값은 비우면 안 보냄.
- 요청 환경(`model/env.ts` 의 `createEnv`): 요청 기록 fetch · ky 인스턴스(지연만큼 시간 제한을 늘림) · apiClient 모듈. 실행기와 실사용 화면이 함께 쓴다.

### 실사용 화면 탭

결과 영역의 **실행 결과 / 실사용 화면** 탭. 마지막 "테스트 실행"(또는 시나리오 전체)의 값(`lastRun`)으로 생성 훅을 쓰는 화면 컴포넌트를 **진짜 React Query** 로 그린다.

| 부분 | 파일 | 하는 일 |
|---|---|---|
| 화면 코드 생성 | `features/api-test/lib/usage/views.ts` (화면 부품은 공통 `entities/api/lib/viewKit.ts` — 3단계 UI 컴포넌트도 씀, 응답 값 블록 · 필드 도우미는 공통 `entities/api/lib/respView.ts` — 상태 · 폼 결과 화면도 씀) | `usageViews(spec, flavor, files, settings)` → `ui/XxxView.tsx`(테스트한 훅 useXxx) + 무한 스크롤이면 `XxxInfiniteList`(useXxxInfinite), 변경은 `XxxForm` (sharedUI 는 `.sharedui.tsx`). L2 이상. 카드 제목에 컴포넌트 · 훅 이름 |
| 미리보기 실행 | `features/api-test/model/usagePreview.ts` | `buildPreview`: 생성 파일 + 화면 코드를 sucrase 로 불러 실제 `@tanstack/react-query` · sharedUI 모듈에 연결, props 는 실행기 규칙(`queryHookArgs` · `paramsObj` · `mutationVars`) |
| 화면 | `pages/api-test/ui/UsagePanel.tsx` | 화면 버전 · 응답 지연(0 · 1 · 3초) · 처음부터 다시, 화면 오류 경계, 요청 기록, 코드 복사 |

- 화면 코드: 조회 = 로딩 · 오류(다시 시도) · 데이터 없음 · 데이터 · 새로 고침. 무한 스크롤 = 모든 페이지 항목을 이은 카드 + 더 보기 · 마지막 안내. **표는 쓰지 않는다** — 다음 단계(UI 컴포넌트 · 페이지 조립)의 실사용 화면도 이 카드 모양을 쓴다.
- **응답 값은 빠짐없이 그린다** (`views.ts` 의 `objectBlock` · `nestedBlock` · `listBlock`, 필드 수 상한 없음): 항목 이름은 **응답 필드 이름 그대로**(`labelOf` = key — 설명으로 바꾸지 않음, 설명은 `title`). 단순 값(원시 값 · null 가능 · 원시 값 배열은 쉼표로)은 항목 · 값 목록, 중첩 객체는 필드 이름 제목 + 테두리 묶음, 객체 배열은 항목마다 카드(겹친 목록 변수 `item` · `item2` …, 카드 안은 "항목 : 값" 줄 `dl` — `respView.ts` `cardFields`, 모바일 라벨 칸 7rem · md 9rem, 두 방식 같은 마크업), null 가능한 중첩 값은 `-`. 목록 응답(`items` 등 목록 필드, 또는 배열 + 페이지 숫자뿐인 객체)은 함께 온 값(전체 개수 제외)도 위에 보여 준다. 깊이 `MAX_DEPTH`(4) 를 넘거나 모양을 모르면 `JSON.stringify`. 변경 = 원시 값 입력칸(enum 은 선택 상자, 목록 · 객체는 initial 값 그대로) → 처리 중 → 성공 · 실패. 변수 타입은 `Parameters<ReturnType<typeof useXxxMutation>['mutate']>[0]`.
- sharedUI 버전: `Button` · `Input/TextInput` · `Loading`(Spinner) · `NoData` · `Badge`(StatusBadge). 카드 · 항목 : 값은 sharedUI 에 부품이 없어 Tailwind 마크업 그대로. import 경로 = 프로젝트 설정 `sharedUiPath` + 부품 경로.
- 변경 API 는 무효화 · 캐시 갱신 대상 조회(쌓여 있는 것)의 화면도 같은 QueryClient 로 함께 그린다 → 낙관적 업데이트 · 다시 불러오기 · 되돌림 확인.
- **페이지 흉내** (`lib/paged.ts`, `pagedMock`): 무한 스크롤 API 는 응답 예시로 3페이지를 만든다 — 페이지 번호(파라미터 − 첫 페이지) · 커서(`mock-1` …)로 몇 번째인지 보고, 목록 항목의 `id` · `xxxId` 를 페이지마다 바꾸고(+1000), 마지막 페이지에서 커서 null · `hasNext` false · `last` true, `totalCount` = 예시 개수 × 3 · `totalPages` 3, 배열 응답은 그다음 요청에 빈 배열. 실행기(runTest)와 verify 는 예시 그대로.
- 실제 화면은 창 모양 테두리(머리띠: 컴포넌트 · 훅 이름)로 도구 화면과 구분, 무한 스크롤 카드에는 동작 · 판단식 설명.
- 목 서버 시나리오는 테스트하는 API 요청에만(`scenarioOnly`), 다른 조회는 정상. 미리보기 QueryClient 는 `retry: false`. 앱 전역 CSS(sharedUI globals.css)가 적용된 모습.
- L1 은 생성 코드의 `XxxExample` 을 그대로 그린다.

## ③ 사용 설명서 대조 (`npm run verify:guide` · `scripts/verify-guide.mjs`)

설명서(`src/pages/guide/model/content.ts`)가 지금 화면 · 코드와 맞는지. `npm run verify` 끝에서도 돌지만 거기서는 **⚠ 경고만** (설명서는 요청할 때만 고치므로 — 경고가 나오면 changelog 에 `설명서 반영 대기:`). 설명서를 고친 뒤에는 `npm run verify:guide`(실패로)로 확인한다.

- 이미지: 설명서가 가리키는 `public/guide/*.webp` 가 있는지, 안 쓰는 이미지가 없는지, `guide-shots.mjs` 가 찍는지.
- 굵은 글씨(`**…**`) = 화면 글자: 화면 코드(src, 설명서 · 패턴 가이드 · 주석 제외)에 그 글자가 있는지. 표기 변형 허용 — 끝 `… ▾ ▶`, 단계 번호 `(1)`, 끝 "버튼", `[필수]`, `A › B` · `A / B` · `A · B` · `A | B`, 레벨 탭 `L3 팀 표준`(레벨 title), `파일 N개`(N = `{…}`). 화면 글자가 아닌 강조는 `scripts/guide-terms.json` concepts 에 이유와 함께 (설명서에서 사라지면 지우라고 알림). `--list` 로 전체 목록.
- 코드 표기: `npm run x` 가 package.json 에, `… │ …` 예시 이름이 1 ~ 4단계 예시 목록에.
- 메뉴: 장의 `open.menu` 가 `shared/config/menu.ts` 에.
- 숫자 · 이름 주장 (설명서 문장에서 읽어 코드 값과 비교): 필수 · 기본 예시 개수, 응답 시나리오 개수, 목 · 실제 서버 시간 제한, 실사용 화면 지연 3초, 무한 스크롤 흉내 페이지 수, 응답 예시 저장 배열 건수, 1100px, 게이트 · 개발 서버 포트, 1 ~ 4단계 번호, 공개 Swagger 예시 이름, 폴더 구조 이름. 문장을 바꿔 정규식이 못 찾으면 그것도 실패로 알린다.
- 한계: 화면 이름이 바뀌어도 같은 글자가 다른 화면 문장(안내 · 경고)에 남아 있으면 통과한다. 동작 흐름(누르면 무엇이 되는지)은 `npm run guide:shots` 가 화면을 조작하며 확인한다.

## ④ 브라우저 점검 (작업할 때)

헤드리스 Chrome 을 CDP(WebSocket)로 조작하는 일회성 스크립트를 임시 폴더에 만들어 쓴다 (저장소에 넣지 않음).

- `dist/index.html` 을 `file://` 로, 또는 게이트를 띄우고 `http://127.0.0.1:5180` 으로 연다.
- React 입력은 네이티브 setter + `input` 이벤트로 값을 넣는다. 클릭은 가능하면 `Input.dispatchMouseEvent`(실제 마우스)로 — JS `click()` 은 다른 요소에 가려진 버튼도 눌러 버려 문제를 숨긴다 (팝업 X 버튼 사례).
- 확인한 흐름: 예시 쌓기 → 출력 → API 테스트 L1~L5 · 시나리오 전체 / curl 붙여넣기 → URL 분석 → 출력 / Swagger 연결 → 검색 → 미리보기 → 쌓기 → API 연동 → API 테스트(실제 서버, 게이트) / 다크모드 캡처 / 콘솔 오류 없음.
- 다크모드 점검: 화면 요소의 계산된 색을 모아 밝은 배경 · 어두운 글자가 남았는지 확인.

## 작업 후 체크리스트

- [ ] `npm run build` (tsc 포함) 통과
- [ ] `npm run verify` 통과 (생성 규칙 · 변환기를 건드렸다면 필수, 파일을 옮기거나 import 를 바꿨다면 최소 `npm run check:fsd`)
- [ ] 화면을 바꿨다면 브라우저로 라이트 · 다크 확인
- [ ] `npm run verify` 의 설명서 대조 ⚠ 가 나오면 changelog 에 `설명서 반영 대기:` (설명서를 고쳤다면 `npm run verify:guide` 통과)
- [ ] 공개 저장소 점검: 사내 주소 · 회사명 문자열이 diff · `dist/index.html` 에 없는지
- [ ] 문서 갱신 (docs/README.md 의 갱신 규칙)
