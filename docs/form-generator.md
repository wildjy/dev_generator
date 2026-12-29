# 상태 · 폼 생성기 (2단계)

1단계 "API 연동" 에 쌓은 API 를 가져와 **입력 폼**(변경 API) 또는 **검색 조건 폼**(조회 API)과 **화면 상태**를 만든다.
코드: `src/features/form-codegen` (생성기 id `state-form`, 메뉴 id `state`). 입력 모델 · 입력칸 정보 · 문맥 · 화면 코드 · 입력 검증은 3단계 UI 컴포넌트도 쓰므로 `src/entities/api` 의 폼 묶음(`model/form.types.ts` · `form.defaults.ts`, `lib/form/`)에 있다 — 2단계 안에서는 `lib/core.ts` 가 짧은 이름(`Ctx` · `makeCtx` …)으로 다시 내보낸다.

## 입력 (`FormInput` — `entities/api/model/form.types.ts`)

| 값 | 뜻 |
|---|---|
| `api` | 가져온 `ApiInput` (1단계 쌓기 목록 `api-query:stack` 에서 복사). 레벨별 훅 이름 · 인자 모양은 여기서 `buildSpec` 으로 다시 계산 |
| `kind` | `form` 입력 폼(변경 → useMutation) · `search` 검색 조건(조회 → useQuery) |
| `name` | 이름 바탕 (PascalCase) — `use{name}Form` · `{name}FormValues` · `{name}View` |
| `fields` | 입력칸 `FormField` — 요청 키(본문 중첩은 `address.city` 한 단계) · 라벨 · 값 타입 · 입력칸 종류 · 위치 · 필수 · nullable · 기본값 · 선택지 · 규칙(`ValueRules`) · 오류 문구 |
| `fixed` | 입력칸이 없는 본문 값(객체 배열 · 깊은 중첩) — 예시 JSON 을 요청 값에 그대로 넣고 경고 |
| `resetAfterSubmit` | 저장 성공 후 입력을 기본값으로 |

### API → 입력칸 (`entities/api/lib/form/fromApi.ts` `formFromApi`)

- 파라미터(path · query · body 행) → 입력칸. `ParamRow.rules` · `enum` 을 규칙 · 선택지로.
- 본문 예시(스키마) 필드 → 입력칸. 원시 값 · 원시 값 배열만. 필수이고 원시 값만 가진 객체는 한 단계 펼친다(`address.city`). 나머지는 `fixed`.
- **경로 값(입력 폼)**: `fromProps` 가 켜지면(가져올 때 기본) 입력칸이 아니라 화면 props 로 받는다 (`isPropField` · `propInfos`, 생성 타입 `{Name}Ids`). L3+ 는 값이 바뀌면 `key` 로 입력을 새로 시작. 입력칸이 하나도 안 남으면(삭제) 버튼만 만들고 화면 상태 파일은 없다 (`isDirectForm`). 삭제 · 취소는 확인 창을 거친다. 수정 API 의 폼 훅은 `initial`(처음 값)을 받고(`takesInitial`), 저장하면 비우지 않고 저장한 값을 새 기준으로 삼는다 — 조회해서 넘기는 화면은 3단계가 만든다.
- 값 타입으로 입력칸 종류를 고른다: boolean → 체크박스, 선택지 → 선택 상자(배열은 여러 개 체크), 숫자 → 숫자, 비밀번호 이름(`password` · `newPassword` · `pwd` …) · `format: password` → 비밀번호, 날짜 형식 → 날짜(아래 "기간 조건"), 긴 글(`maxLength` > 200 · description 등) → 여러 줄, 배열 → 쉼표 목록.
- **기간 조건** (`entities/api/lib/period.ts`): 문서가 날짜라고 밝힌 조건만 날짜 칸으로 (`format` date · date-time, 설명의 ISO 8601 · YYYY-MM-DD · `'T'HH:mm`). 화면 값 · URL 은 고른 날짜 그대로, 요청을 만들 때만 `sendAs` 로 바꾼다 — `start` · `end`(그날 0시 · 23:59:59, 세계 표준시) · `startLocal` · `endLocal`(시간대 없이). ③ 의 "보내는 값" 에서 바꾼다.
- **거꾸로 된 기간**: 검색 조건의 시작 · 끝이 둘 다 날짜 칸이고 같은 이름(`createdFrom` · `createdTo`)이면, 시작이 더 늦을 때 요청하지 않고 끝 칸에 "수정일 끝은 수정일 시작보다 빠를 수 없습니다." 를 보인다 (`genModel.ts` `periodPairs`). 문구는 끝 칸의 오류 문구로 바꾼다. 글자 칸 · 입력 폼은 견주지 않는다.
- **영어 설명 → 한국어 라벨** (`entities/api/lib/koLabel.ts`): 한국어가 없는 설명만. 이름 전체(`WHOLE`) → 기간 · 최소 / 최대 → 낱말(`WORD`) 순서로 옮기고, 모르는 낱말이 있으면 영어 설명을 쓴다(사전에 낱말을 더하면 된다). 저장된 입력의 손대지 않은 영어 라벨은 불러올 때 바꾼다 (`refreshFormLabels`, 생성기의 `fixInput`).
- 조건이 아닌 선택 값은 검색 조건에서 뺀다: 시험용 지연(`delay` …, `isDelayParam`) · 응답 필드 고르기(`select` · `fields`, 설명으로 확인, `isFieldsParam`). 설명이 30자를 넘으면 라벨은 첫 마디나 이름으로.
- `kind` 는 API 용도(`purpose`)로, `name` 은 함수명으로 (검색은 Get · Search 등을 떼고 `…Search`).

### 1단계 변경 맞추기 (`entities/api/lib/form/fromApi.ts` `mergeFormApi`)

가져온 API 의 1단계 정보가 바뀌면 이전 · 새 API 로 만든 입력칸을 비교해 새 값은 더하고 없어진 값은 뺀다. 다듬은 칸과 사용자가 뺀 칸은 그대로. 입력 폼이 통째로 비어 있으면 새로 채운다. 3단계(`formFor` · `freshen`)도 같이 쓴다.

### 입력 검증 (`entities/api/lib/form/validate.ts` `validateForm`)

입력 폼은 변경 API, 검색 조건은 조회 API 만. 이름 영문 · 숫자, 입력칸 1개 이상(없으면 이유 — 객체 목록 · 중첩 객체 · 빈 배열 · 보낼 값 없음 — 과 1단계 훅 이름을 알림, `noFieldReason`. 조회도 본문 · 필수 값이 있으면 막음) · 이름 중복 없음 · 중첩 한 단계. 본문이 배열인 API, 본문 필드가 쿼리 파라미터와 이름이 같은 API(`spec.bodyClash` — 한 입력칸 이름이 두 값을 가리킴)는 만들지 않는다. 경로와 같으면 경로 입력칸이 생성 함수와 같은 `currentXxx`(`formFromApi` 가 `spec.pathRenamed` 를 따름 — 예시 '카테고리 코드 변경'). `enabledBy` 가 있는 조회 API 는 아래 "enabled 조건 → 화면 props" 로 만든다.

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
| 화면 상태 파일 | `use{Name}Screen()` — 검색: `applied · selectedKey · apply · reset · select`, 입력: `isOpen · savedCount · open · close · saved` (방식이 달라도 같은 모양). 로그인 API 는 만들지 않음 |
| `ui/{Name}View.tsx` | `'use client'` 화면 예시. 검색 결과는 조건이 정해진 뒤에만 그리는 `{Name}Result` 가 1단계 조회 훅을 부르고, 응답 값을 빠짐없이 카드로 그린다 (공통 `entities/api` `responseView` — 요약 객체 · 중첩 배열 · 목록 행마다 카드, 모양을 모르면 JSON). 조건 없는 목록은 행마다 값 전부 + 고르기 버튼. 입력칸은 모두 제목 줄 · 입력 줄(`h-9`) · 에러 줄 — 검색 폼은 칸 묶음 `items-start` + 버튼 아래 줄이라 에러 문구가 생겨도 다른 칸이 어긋나지 않는다 |

화면 상태 파일: `slice` → `{camel}.slice.ts` + `use{Name}Screen.ts` + `app/store.ts`(`makeStore` · 타입 훅) / `rtkQuery` → slice + 화면 훅(`useIsFetching` · `useIsMutating`) / `zustand` → `{camel}.store.ts` / `context` → `{camel}.context.tsx`(Provider) / `query` → `use{Name}Screen.ts`.

L1 은 `ui/{Name}View.tsx` 한 파일 — 모델 · 훅 · 화면과 1단계 API 함수를 부르는 `useMutation` / `useQuery`.

위 경로는 평면 구조 기준이다. 실제 경로는 아래 "폴더 구조" 를 따른다.

## 폴더 구조 (1단계와 같은 구조)

프레임 공통 폴더 구조(`project:structure`)를 따른다 — 작업 화면이 `generateForm(…, project.structure)` 로 넘기고, 주지 않으면 `loadStructure()` 를 읽는다. 출력 패널 "생성 파일" 위 칩 · 헤더 "구조" 버튼에서 바꾼다. 경로 규칙은 `shared/config/structure.ts` 의 `form` · `formSlice`(`formPathOf`), import 는 `shared/lib/modulePath` `importSpec` 이 경로에서 계산 (`entities/api/lib/form/ctx.ts` 의 `files` · `imp` · `hookFrom` · `apiFrom`). 예: 상품 등록 폼(`createProduct`, 도메인 `product`).

| 구조 | 폼 모델 · 폼 훅 · 화면 상태 | 화면 | 공개 API | 1단계 훅 import |
|---|---|---|---|---|
| FSD (기본) | `src/features/create-product/model/` | `…/ui/CreateProductView.tsx` | `src/features/create-product/index.ts` 새로 (생성 파일 전부 `export *`) | `@/entities/product` |
| 도메인 폴더형 | `src/features/product/forms/` · `hooks/`(폼 훅 · 화면 훅) · `stores/` | `…/components/` | 만들지 않음 — 1단계 `index.ts` 에 더할 줄을 경고로 안내 | `../hooks/product.mutations` |
| 레이어형 | `src/forms/` · `src/hooks/forms/` · `src/stores/` | `src/components/product/` | 없음 | `@/hooks/queries/product.mutations` |
| 평면 | `model/` | `ui/` | 없음 | ⚙ 설정의 import 경로 (설정 칸은 평면일 때만 보임) |

- 폼 슬라이스 이름은 이름 바탕의 케밥(`kebab` — CreateProduct → create-product, 목록 CategoryList → category-list).
- `app/store.ts` 는 모든 구조에서 `src/app/store.ts`(평면 `app/store.ts`). FSD 는 폼 슬라이스 공개 API 로(`@/features/create-product`), 다른 구조는 슬라이스 파일을 바로 가져온다(`appSliceSpec` — 1단계 도메인 `index.ts` 에는 슬라이스가 없으므로).
- FSD 의 createSlice 화면 훅은 `useAppDispatch` · `useAppSelector`(app) 대신 react-redux `useDispatch` · `useSelector` — features 가 app 을 가져오면 계층 위반 · 순환 import 가 되므로 (`typedReduxHooks`). 슬라이스 `selectors` 가 타입을 갖고 있어 타입은 그대로 맞는다.

### 요청 값 타입은 1단계에서 꺼낸다

`{Name}Args` 는 1단계 훅 · 함수의 타입에서 꺼낸다 — 레벨마다 인자 모양(위치 인자 · Params 객체 · 본문 하나)이 달라도 맞는다.

| 경우 | 타입 |
|---|---|
| L1 | `Parameters<typeof fn>` |
| L2+ 입력 폼 | `Parameters<ReturnType<typeof useXxxMutation>['mutate']>[0]` |
| L2~3 검색 | `Parameters<typeof useXxx>` (위치 인자) |
| L4+ 검색 | `Parameters<typeof useXxx>[0]` (Params 객체) |

`to{Name}Args` 의 모양은 `entities/api/lib/form/ctx.ts` `argShape` — L4+ 는 Params 객체에 본문 필드를 펼치고, L2~3 변경 훅의 인자가 하나면 그 값 그대로(`single`).

## enabled 조건 → 화면 props (조회 API 의 `enabledBy`)

1단계 조회 훅에 enabled 조건 인자(`enabledBy` — 예: `accessToken`)가 있으면, 그 값은 입력칸이 아니라 로그인 상태 · 상위 화면에서 와야 한다. 생성기는 값을 어디서 가져올지 추측하지 않고 **화면이 props 로 받게** 한다 (`Ctx.gate` = `spec.enabledBy`, 검색 조건 · 목록 모드만).

- 화면: `export interface {Name}ViewProps { accessToken: string }` → `{Name}View` · `…Inner`(Provider · Suspense 로 감쌀 때) · 검색 결과 `{Name}Result` 로 넘긴다 (`entities/api/lib/form/ctx.ts` `gateProps`).
- 훅 호출: L2~3 은 위치 인자라 `to{Name}Args(data, accessToken)` 가 1단계와 같은 자리(필수 인자 뒤 · 선택 인자 앞)에 끼운다 — `argShape` 의 `from: 'gate'`, `{Name}Args` 는 그대로 `Parameters<typeof useXxx>`. L4+ 는 `useXxx(to{Name}Args(data), accessToken)`. 목록 모드는 `useXxx(accessToken)`.
- L1 (1단계 API 함수 + `useQuery`) 은 `enabled: !!accessToken` 을 직접 붙인다.
- 미리 보기는 props 로 `'test'` 를 넘겨 그리고(`FormPreviewRuntime.props`) 그 사실을 안내 줄로 보여 준다.
- 입력 화면 "가져온 API" 에 enabled 조건과 props 로 받는다는 안내.

## 목록 모드 (입력칸 없는 조회 — `lib/genList.ts`)

파라미터 · 본문이 없는 GET 조회(지역 목록 · 카테고리 목록 같은 고르기용)는 가져오면 입력칸이 0개다. 검색 조건 + 입력칸 0개면 `Ctx.list` 가 켜져 **폼 모델 · 폼 훅 없이** 화면 상태 + 목록 화면만 만든다 (입력 폼은 여전히 "③ 입력칸이 하나 이상" 이 필요).

- 화면 상태: `selectedKey: string | null` · `select(key)` · `reset()` — 5가지 방식 그대로(`genStore.ts` 의 `c.list` 분기). 폼 방식(useState / react-hook-form)은 쓰지 않는다(출력 경고로 알림).
- 화면(`{Name}View`): 들어오면 1단계 조회 훅을 바로 부르고, 불러오는 중 · 오류 · 빈 목록 · 목록(행마다 버튼, `aria-pressed`), "고른 항목". L1 은 한 파일(`useQuery` + `useState`), L5 는 고른 키를 sessionStorage(`selected:{camel}`)에 보관 · 복원.
- 응답 읽기(`listInfo`): 1단계 `respModel` 의 루트 배열, 아니면 객체 안 첫 배열 필드(`items` …). 행이 원시 값이면 그 값, 객체면 키 = `id` · `code` · `key` · `value` → `…Id` · `…Code` · `…Key` · `…Cd` → 첫 원시 필드, 라벨 = `name` · `title` · `label` · `text` → `…Name` · `…Title` · `…Label` · `…Nm` → 키. 배열을 못 찾으면 응답 JSON 을 그대로 보여 주고 경고(1단계 응답 예시를 넣으라고).
- 이름(`listBaseName`): 동사를 떼고 단수형 + `List` — fetchCategories → CategoryList, fetchOrderStatuses → OrderStatusList, getRegions → RegionList (이미 `…List` 면 그대로).
- 입력 화면 ③ 은 목록 모드 안내, ② 이름 힌트는 `use{Name}Screen · {Name}View (목록)`. 미리 보기는 주소 막대를 숨긴다(쿼리가 없음).

## 바로 검색 (`autoSearch`, 검색 조건)

② 에서 켜면 폼 훅이 입력을 멈춘 지 0.4초 뒤 스스로 검색한다 (`genHook.ts` `autoLines`). 화면 · 화면 상태 코드는 그대로다.

- 검증에 걸리면 기다린다 — 오류는 "검색" 을 누를 때만 보인다. "검색" · "초기화" 는 기다리던 검색을 취소한다.
- L3+ 는 넘긴 조건이 URL · store 를 돌아 `initial` 로 들어온다. 넘긴 조건을 `sent` 에 적어 두고, 그것이 돌아온 것이면 입력칸을 덮지 않는다(그사이 더 친 글자 보호). 바깥에서 바뀐 조건은 전처럼 따라간다.
- 처음 값은 꺼짐 — 조회할 때마다 기록이 남거나 무거운 API 에는 맞지 않는다.

## 입력칸 조건 (`FormField.when`, `entities/api/lib/form/when.ts`)

다른 칸의 값에 따라 칸을 보이거나(`show`) 필수로(`require`) 만든다. ③ 의 `FieldWhenEditor` 에서 고르고, 값 고르기는 3단계 조건 규칙의 `MatchPicker` 를 같이 쓴다. 조건이 없으면 출력은 전과 같다.

- **숨은 칸**: 검사하지도 보내지도 않는다 — 검증 첫 줄 `dropHidden(values)` 가 비운 값으로 바꾼다(체크박스는 `false`). 화면의 값은 남아 되돌리면 다시 보인다. `required` 가 켜져 있으면 보일 때 필수.
- **코드**: 모델의 `{camel}FormWhen.칸(values)` 하나를 화면 · 검증이 같이 쓴다. zod 는 칸 규칙(`…FormFieldRules`)을 먼저 보고 조건 필수를 더해, 다른 칸의 오류와 한 번에 나온다.
- 기준 칸을 바꾸면 조건이 걸린 칸의 오류를 지운다(`LINKED` · `register` 의 `onChange`). 기준 칸이 숨으면 뒤의 칸도 숨는다.
- **막는 것**(`whenErrors`): 없는 기준 칸 · 빈 값 · 선택지에 없는 값 · 숫자 칸에 글자 · 서로 물고 도는 조건 · 체크박스의 필수 · **API 에서 필수인 값**(빼고 보내면 1단계 타입과 맞지 않음 — 1단계에서 필수를 끈다).
- 기준으로 못 쓰는 칸: 파일 · 비밀번호 · 여러 줄 · 쉼표 목록 · 화면 props 로 받는 경로 값.

## 레벨

| 레벨 | 더해지는 것 |
|---|---|
| L1 기본 | 한 파일 |
| L2 분리 | 모델 · 폼 훅 · 화면 상태 · 화면으로 분리, 1단계 훅 사용 |
| L3 팀 표준 | 필드 JSDoc, 선택지 상수(`as const`), 값 → 입력칸(`to{Name}FormValues`), 바깥 조건이 바뀌면 입력칸도 맞춤. `query` 방식 검색은 URL 쿼리(`to{Name}Query` · `from{Name}Query`, Next.js `useRouter` · `usePathname` · `useSearchParams` + Suspense) |
| L4 타입 안전 | 서버 검증 오류 → 입력칸 오류(`read{Name}ServerErrors`, 응답 `{ errors: [{ field, message }] }` — 키 이름은 설정), `isDirty`, 제출 중 · 변경 없음 막기 |
| L5 고급 | 저장 안 하고 나가면 경고(`beforeunload`), 작성 중 값 · 마지막 검색 조건을 sessionStorage 에 보관 · 복원 (비밀번호 칸은 뺌, 경로 값을 props 로 받으면 항목마다 따로 — `draft:{camel}:{id}`) |

## 검증 규칙 → 코드

`ValueRules`: `min` · `max`(`exclusiveMin` · `exclusiveMax`) · `integer` · `minLength` · `maxLength` · `pattern` · `format`(email · uri · url · uuid · date) · `minItems` · `maxItems`. 오류 문구는 라벨로 자동(은/는 · 을/를 받침 구분), 입력칸의 오류 문구가 있으면 그것.

- 필수가 아닌 입력칸은 비우면 요청에서 뺀다(`undefined`), nullable 이면 `null`. 체크박스(boolean)는 늘 true / false.
- zod 는 입력칸 글자를 `transform` · `pipe` 로 숫자 · 배열로 바꾼다. 배열 원소 검사(숫자 아님 · 선택지 밖)는 배열 칸 하나의 오류로 낸다 — 원소 경로(`statuses.0`)에 붙으면 화면의 `errors.statuses` 에 안 나온다.

### 파일 칸 (`control: 'file'`)

- 타입이 `File` · `File[]` 이면 입력칸은 늘 "파일". 폼 값은 `File | null` · `File[]`, 요청 값은 `File` · `File[]`.
- 화면은 `FileInput` 부품 하나를 두 키트 · 두 폼 방식이 같이 씀 (`form/view.ts` `fileInputDecl`). 여러 개는 고를 때마다 더한다.
- 규칙: `accept=.png,.jpg` · `maxMb=5` · `minItems` · `maxItems` (`fileRules`).
- L5 임시 보관에서 뺀다. L4+ 의 바뀜 판단은 이름 · 크기 · 수정일로. 수정 화면은 저장한 뒤 파일 칸만 비운다.

## 미리 보기 (`widgets/screen-preview`)

출력 패널의 **보기 › 미리 보기** — 생성된 `ui/{Name}View.tsx` 를 브라우저에서 실제로 그린다. 생성기의 `Preview` 로 `app/registry.ts` 에서 끼운다(위젯이 `api-test` 실행기 · `api-codegen` 생성기 · `form-codegen` 을 함께 쓰므로).

- `model/runtime.ts` (UI 컴포넌트 미리 보기와 같이 씀) · `model/buildFormPreview.ts`: 같은 레벨의 1단계 코드(`generateApi`, "API 연동" 의 프로젝트 설정) + 상태 · 폼 코드를 `makeLoader`(sucrase)로 모듈처럼 불러온다. 외부 모듈 — react · @tanstack/react-query · ky · zod · react-hook-form · @hookform/resolvers/zod · @reduxjs/toolkit · react-redux · zustand 는 앱에 든 진짜, `next/navigation` 은 흉내(`model/navigation.ts`), apiClient 는 목 서버로 가는 ky (`createEnv`).
- Redux 방식은 store 를 만들어 Provider 로 감싼다 — `slice` 는 생성된 `app/store.ts` 의 `makeStore()`, `rtkQuery` 는 슬라이스로 `configureStore`. context 방식은 화면이 스스로 Provider 를 감싼다.
- 목 서버 시나리오: 정상 · 느린 응답(1.5초) · 서버 검증 오류(400, 입력 폼만 — `createEnv` 의 `override` 로 설정의 키 이름대로 `{ errors: [{ field: 첫 입력칸, message }] }`) · 500 · 네트워크 오류.
- 화면 아래 요청 기록(메서드 · 주소 · 상태 · 본문). 검색 L3 + `query` 방식은 주소 막대(이동 · ← 뒤로)로 URL 쿼리 동기화를 본다. L5 는 "화면 다시 열기"(임시 저장 복원), "처음부터"(sessionStorage 의 `draft:` · `last-search:` 도 지움).
- 그리다 난 오류는 화면 안에 표시(오류 경계). Tailwind 클래스는 `entities/api/lib/form/view.ts` 의 문자열에 있어 앱 CSS 에 포함된다.

## 입력 화면 (`ui/FormInputForm.tsx`)

① API 가져오기(쌓기 목록 선택 — `ApiSelect`(공통, 상단 예시 드롭다운과 같은 형태): 메서드 · 주소만, 길면 줄바꿈. 가져오면 아래 "가져온 API" 에 주소 · 설명(작게) · enabled 조건 안내. 머리 오른쪽에 목록 새로 읽기 (단계 이동은 맨 위 단계 줄 · 출력 옆 다음 단계 버튼). "가져온 API" 옆 **사용 가이드** — `entities/api` `ApiGuideModal`(context `state-form`)에 ③ 입력칸의 필수 · 규칙 · 선택지 · 라벨, ④ 값('입력칸 없음')을 `overrides` 로 넘긴다) ② 종류 · 이름 · 설명 · 저장 후 비우기 ③ 입력칸 표(요청 키 · 라벨 · 필수 / 값 타입 · 입력칸 종류 · 위치 · 선택지 / 기본값 · 규칙 · 오류 문구) ④ 입력칸이 없는 값. 규칙은 한 줄 글자(`min=0 max=100 int pattern=…`, `model/rulesText.ts`).

설정(`FormSettings`): 변경 훅 · 조회 훅 · API 함수 import 경로(`{domain}` 치환 — 평면 구조에서만 쓰고 보임), 서버 검증 오류 응답의 키 이름. 설정 팝업 맨 위에 따르는 폴더 구조 안내.

## 검증 (`npm run verify` 마지막 단계 — `scripts/verify-form.mjs`)

- 예시(`FORM_SAMPLES` 8개 — 목록 3개 · enabled 조건 2개(내 주문 검색 · 내 쿠폰 목록) 포함 + 예시 Swagger 문서에서 3개) × L1~5 × 폼 방식 2 × 화면 상태 5 = 462 조합(FSD) + 나머지 세 구조는 레벨마다 폼 방식 하나씩 231 조합씩 = **1,155 조합**을 1단계 생성 코드(같은 구조)와 같은 폴더에 쓰고 실제 라이브러리 타입으로 tsc. 케이스 안 파일을 가리키는 `@/…` 는 상대경로로 바꿔 쓴다(`localize`). Next.js 는 설치하지 않고 `next/navigation` 타입만 stub.
- 구조 검사: 1단계 파일과 경로가 겹치지 않는지, FSD 는 features/{폼} 이 app 을 가져오지 않고 다른 슬라이스는 공개 API 로만 가져오는지 · 폼 슬라이스 `index.ts` 가 있는지 (`fsdFails`).
- 실행 검사(`scripts/verify-form-runtime.mjs`, FSD 케이스로 — 모델 · store 코드는 구조와 무관): 모델 파일을 묶어 node 에서 — 빈 필수 · 숫자 아님 · 범위 · 길이 · 형식 · 선택지 · 개수 위반은 그 칸에만 오류, 올바른 값은 통과 · 타입 변환, 비운 선택 칸은 undefined(null), 요청 값에 모든 값 · 고정 값, toValues · URL 쿼리 왕복, 서버 오류 → 입력칸 오류, createSlice reducer · zustand store 동작.
- 목록 모드는 폼 모델 · 폼 훅 파일이 없는지, 화면 파일이 있는지, createSlice · zustand 의 select · reset 을 실행 검사.
- 미리 보기는 브라우저 점검으로 — 예시 6개 × 레벨 · 폼 방식 · 화면 상태 252 조합이 오류 없이 그려지는지(C단계: 구조 4가지 × 예시 5개 840 조합), 입력 → 검증 오류 → 등록 요청 → 저장 횟수, 서버 검증 오류가 입력칸 아래에, L5 복원, 검색 URL · 뒤로, 목록 행 고르기 · L5 고른 항목 복원.
- `.verify-out/form/index.txt` 에 케이스 폴더 목록, `node scripts/verify-form.mjs --print` 로 코드 보기.

## API 테스트 저장값 채우기

- 미리 보기: API 테스트에서 "저장" 한 요청 값(`tester:values`, `entities/api` `loadSavedTestValues`)을 입력칸 이름으로 맞춰 기본값으로 바꾼 입력(`withTestValues`)으로 코드를 한 번 더 만들어 그린다 — 출력 코드는 그대로. 켜고 끄기 · 채운 값 표시. 본문 JSON 통째(`__body`)는 쓰지 않음.
- 3 · 4단계 미리 보기도 같은 규칙 (`widgets/screen-preview` 의 `fillScreen` · `fillPage`): 화면에 있는 칸만 채운다 — 목록이 정하는 페이지 · 정렬 · 탭 값은 빼고. 4단계는 첫 화면의 검색 조건 · 등록 · 수정, 목록 없이 상세 · 수정부터 여는 묶음은 처음 주소의 값.
- ③ 입력칸 "API 테스트 저장값을 기본값으로": 출력 코드의 기본값에도 넣고 싶을 때만.
