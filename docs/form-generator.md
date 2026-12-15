# 상태 · 폼 생성기 (2단계)

1단계 "API 연동" 에 쌓은 API 를 가져와 **입력 폼**(변경 API) 또는 **검색 조건 폼**(조회 API)과 **화면 상태**를 만든다.
코드: `src/features/form-codegen` (생성기 id `state-form`, 메뉴 id `state`).

## 입력 (`FormInput` — `model/types.ts`)

| 값 | 뜻 |
|---|---|
| `api` | 가져온 `ApiInput` (1단계 쌓기 목록 `api-query:stack` 에서 복사). 레벨별 훅 이름 · 인자 모양은 여기서 `buildSpec` 으로 다시 계산 |
| `kind` | `form` 입력 폼(변경 → useMutation) · `search` 검색 조건(조회 → useQuery) |
| `name` | 이름 바탕 (PascalCase) — `use{name}Form` · `{name}FormValues` · `{name}View` |
| `fields` | 입력칸 `FormField` — 요청 키(본문 중첩은 `address.city` 한 단계) · 라벨 · 값 타입 · 입력칸 종류 · 위치 · 필수 · nullable · 기본값 · 선택지 · 규칙(`ValueRules`) · 오류 문구 |
| `fixed` | 입력칸이 없는 본문 값(객체 배열 · 깊은 중첩) — 예시 JSON 을 요청 값에 그대로 넣고 경고 |
| `resetAfterSubmit` | 저장 성공 후 입력을 기본값으로 |

### API → 입력칸 (`lib/fromApi.ts` `formFromApi`)

- 파라미터(path · query · body 행) → 입력칸. `ParamRow.rules` · `enum` 을 규칙 · 선택지로.
- 본문 예시(스키마) 필드 → 입력칸. 원시 값 · 원시 값 배열만. 필수이고 원시 값만 가진 객체는 한 단계 펼친다(`address.city`). 나머지는 `fixed`.
- 값 타입으로 입력칸 종류를 고른다: boolean → 체크박스, 선택지 → 선택 상자(배열은 여러 개 체크), 숫자 → 숫자, 날짜 형식 → 날짜, 긴 글(`maxLength` > 200 · description 등) → 여러 줄, 배열 → 쉼표 목록.
- `kind` 는 API 용도(`purpose`)로, `name` 은 함수명으로 (검색은 Get · Search 등을 떼고 `…Search`).

### 입력 검증 (`lib/validate.ts`)

입력 폼은 변경 API, 검색 조건은 조회 API 만. 이름 영문 · 숫자, 입력칸 1개 이상 · 이름 중복 없음 · 중첩 한 단계. `enabledBy` 가 있는 조회 API 와 본문이 배열인 API 는 아직 만들지 않는다.

## 출력 방식 탭 (`FORM_VARIANTS` — 프레임의 `Generator.variants`)

| 묶음 | 선택 | 비고 |
|---|---|---|
| 폼 방식 `flavor` | `state` 직접 useState · `rhf` react-hook-form + zod | 모든 레벨 |
| 화면 상태 `store` | `slice` createSlice · `zustand` create · `context` createContext + useContext · `rtkQuery` Redux Toolkit + React Query · `query` useQuery(React Query 만) | L2~5 (L1 은 한 파일 안 useState) |

출력 패널 레벨 탭 아래에 칩으로 보이고 `{genId}:variants` 에 저장된다.

## 파일 (L2 이상)

| 파일 | 내용 |
|---|---|
| `model/{camel}.form.ts` | 입력칸 값 `Values`(입력칸 그대로 — 숫자도 문자열) · 기본값 · 검증한 값 `Data` · 검증(`parse{Name}Form` 또는 zod 스키마) · 요청 값 변환 `to{Name}Args` |
| `model/use{Name}Form.ts` | 폼 훅. 입력 폼은 1단계 변경 훅을 부르고 `{ onSuccess }`, 검색은 `{ initial, onSearch, onReset }` 로 조건만 넘긴다 |
| 화면 상태 파일 | `use{Name}Screen()` — 검색: `applied · selectedKey · apply · reset · select`, 입력: `isOpen · savedCount · open · close · saved` (방식이 달라도 같은 모양) |
| `ui/{Name}View.tsx` | `'use client'` 화면 예시. 검색 결과는 조건이 정해진 뒤에만 그리는 `{Name}Result` 가 1단계 조회 훅을 부른다 |

화면 상태 파일: `slice` → `{camel}.slice.ts` + `use{Name}Screen.ts` + `app/store.ts`(`makeStore` · 타입 훅) / `rtkQuery` → slice + 화면 훅(`useIsFetching` · `useIsMutating`) / `zustand` → `{camel}.store.ts` / `context` → `{camel}.context.tsx`(Provider) / `query` → `use{Name}Screen.ts`.

L1 은 `ui/{Name}View.tsx` 한 파일 — 모델 · 훅 · 화면과 1단계 API 함수를 부르는 `useMutation` / `useQuery`.

### 요청 값 타입은 1단계에서 꺼낸다

`{Name}Args` 는 1단계 훅 · 함수의 타입에서 꺼낸다 — 레벨마다 인자 모양(위치 인자 · Params 객체 · 본문 하나)이 달라도 맞는다.

| 경우 | 타입 |
|---|---|
| L1 | `Parameters<typeof fn>` |
| L2+ 입력 폼 | `Parameters<ReturnType<typeof useXxxMutation>['mutate']>[0]` |
| L2~3 검색 | `Parameters<typeof useXxx>` (위치 인자) |
| L4+ 검색 | `Parameters<typeof useXxx>[0]` (Params 객체) |

`to{Name}Args` 의 모양은 `lib/ctx.ts` `argShape` — L4+ 는 Params 객체에 본문 필드를 펼치고, L2~3 변경 훅의 인자가 하나면 그 값 그대로(`single`).

## 레벨

| 레벨 | 더해지는 것 |
|---|---|
| L1 기본 | 한 파일 |
| L2 분리 | 모델 · 폼 훅 · 화면 상태 · 화면으로 분리, 1단계 훅 사용 |
| L3 팀 표준 | 필드 JSDoc, 선택지 상수(`as const`), 값 → 입력칸(`to{Name}FormValues`), 바깥 조건이 바뀌면 입력칸도 맞춤. `query` 방식 검색은 URL 쿼리(`to{Name}Query` · `from{Name}Query`, Next.js `useRouter` · `usePathname` · `useSearchParams` + Suspense) |
| L4 타입 안전 | 서버 검증 오류 → 입력칸 오류(`read{Name}ServerErrors`, 응답 `{ errors: [{ field, message }] }` — 키 이름은 설정), `isDirty`, 제출 중 · 변경 없음 막기 |
| L5 고급 | 저장 안 하고 나가면 경고(`beforeunload`), 작성 중 값 · 마지막 검색 조건을 sessionStorage 에 보관 · 복원 |

## 검증 규칙 → 코드

`ValueRules`: `min` · `max`(`exclusiveMin` · `exclusiveMax`) · `integer` · `minLength` · `maxLength` · `pattern` · `format`(email · uri · url · uuid · date) · `minItems` · `maxItems`. 오류 문구는 라벨로 자동(은/는 · 을/를 받침 구분), 입력칸의 오류 문구가 있으면 그것.

- 필수가 아닌 입력칸은 비우면 요청에서 뺀다(`undefined`), nullable 이면 `null`. 체크박스(boolean)는 늘 true / false.
- zod 는 입력칸 글자를 `transform` · `pipe` 로 숫자 · 배열로 바꾼다. 배열 원소 검사(숫자 아님 · 선택지 밖)는 배열 칸 하나의 오류로 낸다 — 원소 경로(`statuses.0`)에 붙으면 화면의 `errors.statuses` 에 안 나온다.

## 입력 화면 (`ui/FormInputForm.tsx`)

① API 가져오기(쌓기 목록 선택 · 목록 새로 읽기, 비었으면 API 연동 링크) ② 종류 · 이름 · 설명 · 저장 후 비우기 ③ 입력칸 표(요청 키 · 라벨 · 필수 / 값 타입 · 입력칸 종류 · 위치 · 선택지 / 기본값 · 규칙 · 오류 문구) ④ 입력칸이 없는 값. 규칙은 한 줄 글자(`min=0 max=100 int pattern=…`, `model/rulesText.ts`).

설정(`FormSettings`): 변경 훅 · 조회 훅 · API 함수 import 경로(`{domain}` 치환), 서버 검증 오류 응답의 키 이름.

## 검증 (`npm run verify` 마지막 단계 — `scripts/verify-form.mjs`)

- 예시(`FORM_SAMPLES` 4개 + 예시 Swagger 문서에서 3개) × L1~5 × 폼 방식 2 × 화면 상태 5 = 294 조합을 1단계 생성 코드와 같은 폴더에 쓰고 실제 라이브러리 타입으로 tsc. Next.js 는 설치하지 않고 `next/navigation` 타입만 stub.
- 실행 검사(`scripts/verify-form-runtime.mjs`): 모델 파일을 묶어 node 에서 — 빈 필수 · 숫자 아님 · 범위 · 길이 · 형식 · 선택지 · 개수 위반은 그 칸에만 오류, 올바른 값은 통과 · 타입 변환, 비운 선택 칸은 undefined(null), 요청 값에 모든 값 · 고정 값, toValues · URL 쿼리 왕복, 서버 오류 → 입력칸 오류, createSlice reducer · zustand store 동작.
- `.verify-out/form/index.txt` 에 케이스 폴더 목록, `node scripts/verify-form.mjs --print` 로 코드 보기.
