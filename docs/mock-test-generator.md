# 목 데이터 · 테스트 생성기 (5단계)

`src/features/mock-codegen` — 1단계가 만든 **API 함수 · 훅**을 서버 없이 시험하는 코드를 만든다. 화면(3 · 4단계) 테스트는 아직 없다.

## 입력

- ① 시험할 API: 1단계에 쌓인 API 를 도메인별로 켜고 끈다 (`MockInput.apis` 에 `ApiInput` 을 복사 — 1단계에서 고치면 `freshenApis` 로 따라간다). 다른 단계에서 넘어오면(`mock-test:pick`) 그 API 의 도메인을 함께 고른다.
- 돌려줄 값 = 1단계 응답 예시, 보낼 값 = 사용 가이드의 예시 값(`buildApiGuide().fill` — 문서 example · 선택지 · 규칙). API 테스트에서 저장한 값은 쓰지 않는다 (개인 값이 테스트 코드에 남지 않게).
- ⚙ 설정: 테스트 도구 설정 파일도 출력 (이미 있는 프로젝트는 끈다).
- 출력 방식 탭: **목 방식** MSW · fetch 대역, **테스트 도구** Vitest · Jest.

## 레벨

| 레벨 | 더해지는 것 |
|---|---|
| L1 기본 | `mocks/{d}.mock.ts` 하나 + API 함수 테스트: 보낸 메서드 · 주소 · 쿼리 · 본문, 돌려받은 값, 오류 응답 |
| L2 분리 | 목 데이터 · 요청 처리 파일 분리, 훅 테스트: 조회 결과 · `enabled` 조건 · 무한 스크롤 첫 페이지 · 변경 훅이 보낸 요청 |
| L3 팀 표준 | 일부 값만 바꾸는 `make…Mock(overrides)`, 훅의 `isError` |
| L4 요청 검사 | `checkRequired` — 필수 쿼리 · 본문이 빠지면 400. 스키마 없이 예시만 있는 본문은 필수 여부를 알 수 없어 검사하지 않는다 |
| L5 고급 | `scenario` — 개발 화면에서 응답 지연 · API 별 오류 켜고 끄기 |

테스트는 1단계 코드를 그대로 부르므로 **1단계와 같은 레벨**로 출력해야 한다 (다르면 화면에 경고).

## 파일 자리

- 목 · 준비 파일: `shared/config/structure.ts` 의 `mocks` (`src/mocks`, 평면은 `mocks`). 여러 도메인을 모으므로 FSD 계층 밖에 둔다.
- 테스트: 1단계 요청 함수 · 훅 파일 옆 (`testPathOf` — `product.api.test.ts` · `product.hooks.test.tsx`).
- `server.ts` 는 두 목 방식이 같은 함수(`startMock` · `resetMock` · `stopMock` · `lastRequest` · `mockError`)를 내보낸다 — 테스트 코드는 목 방식과 무관하게 같다.
- 응답 타입은 `Awaited<ReturnType<typeof productApi.fetchProducts>>` — 1단계가 타입 이름을 바꿔도 맞는다.

## 규칙

- 목 경로는 서버 주소와 앞부분을 보지 않는다(`*/api/v1/…`). 그래서 **좁은 경로부터** 놓는다 (`inOrder` — 칸이 많은 것, 값 자리가 적은 것 먼저. 도메인 순서는 `orderDomains`). 그래도 겹치면 경고.
- `{id}.json` · `{id}:cancel` · 한글 경로는 정규식으로 적는다 (`mockPath`).
- 메서드 · 주소가 같은 API 는 첫 번째만 만들고 이유를 알린다.
- **업로드는 파일을 다 받은 뒤 답한다** (MSW, `RECEIVE`): MSW 3 은 진짜 연결처럼 움직여, 먼저 답하면 Node 24 이상의 fetch 가 남은 본문을 끊는다(`AbortError`). 오류로 답하는 `mockError` · L5 `scenario.fail` 도 같다. fetch 대역은 연결이 없어 필요 없다.
- 오류 테스트는 **400** — 5xx 는 ky 가 다시 시도해 테스트가 늦어진다.
- API 함수 테스트는 Node 환경, 훅 테스트는 jsdom 환경 (파일 첫 줄 주석). Vitest 5.1.2 + jsdom 31.3 에서는 파일이 든 FormData 를 보내지 못해 업로드 훅 테스트를 빼고 알린다 (보낸 파일은 API 함수 테스트가 확인, Jest 는 훅도 시험).
- Node 의 `Request` 는 상대 주소를 받지 못해 `setupTests.ts` 가 `http://localhost` 를 붙인다.
- Jest: ESM 으로만 나오는 패키지(ky · msw 와 그 의존 패키지)를 변환 목록에 넣고, jsdom 에 없는 통신 기능을 `jest.environment.cjs` 로 넣는다.
- MSW 는 **3.x** 기준 (`onUnhandledFrame` — 2.x 는 옵션 이름이 `onUnhandledRequest`).
- fetch 대역은 `fetch` · ky 만 가로챈다 (axios 등 XMLHttpRequest 는 못 함).

## 검증 — `npm run verify:mock` (약 1분)

1. API 53개 × 레벨 5 × 목 방식 2 × 도구 2 × 구조 4 (+ 래퍼 키가 다른 API 만 쌓은 5묶음) = 85개 조합을 1단계 코드와 함께 tsc.
2. 그중 27개 묶음을 **생성된 설정 파일 그대로** Vitest · Jest 로 실행 (4,073건). 폴더 구조는 레벨 · 방식마다 돌아가며 하나씩 — 나머지 구조는 타입 검사까지만.
3. 1단계 코드를 7가지로 망가뜨려(메서드 · 경로 · 쿼리 · 본문 · 래퍼 · 오류 삼킴 · enabled) 생성된 테스트가 실패하는지.
4. 경로 · 순서 · 필수 값 검사 · 지연 · 오류 스위치 · 입력 검증.

Node 버전에 따라 결과가 다를 수 있다 — 출력 첫 줄에 버전을 적는다. 업로드 순서는 Node 22 에서 실행으로 잡히지 않아 생성 코드 모양으로도 본다.

`browser.ts`(MSW 서비스 워커)는 타입만 검사한다 — 실제 브라우저에서 돌려 보지는 않았다. 검사 도구(msw · vitest · jest …)는 `devDependencies` 이고 `dist` 에는 들어가지 않는다.
