# API 연동 생성기 (`src/features/api-codegen` + `src/entities/api`)

API 하나(또는 여럿)를 받아 **타입 · API 호출 함수 · useQuery/useMutation 훅**을 레벨 1~5 로 만든다.

## 처리 흐름

```
ApiInput (폼 입력 · Swagger 변환 결과)
  └─ buildSpec()  entities/api/model/spec.ts ── 정규화: 경로 · 파라미터 정렬 · body 방식 · 응답 타입 모델 · 경고
       ├─ genTypes()   features/api-codegen/lib/genTypes.ts + entities/api/lib/printType.ts ── model/{domain}.types.ts
       ├─ genApi       features/api-codegen/lib/genApi.ts (조립) + lib/api/*     ── api/index.ts
       └─ genQuery     features/api-codegen/lib/genQuery.ts (조립) + lib/query/* ── queries/{domain}.queries.ts · {domain}.mutations.ts (L1 은 ui/*.tsx)
  features/api-codegen/lib/generate.ts: generateApi(input) = generateApiStack([input]) / 쌓기 · 도메인별 파일 합치기 (타입 쌓기는 lib/typeStack.ts)
       └─ 폴더 구조(settings.structure)가 평면이 아니면 splitFiles() — 도메인마다 파일, 경로는 shared/config/structure.ts, import 는 shared/lib/modulePath.ts
```

### 폴더 구조 (`shared/config/structure.ts` · 프레임 공통 `project:structure`, 기본 `fsd`)

고르는 곳: 처음 열 때 창 · 헤더 "구조" 버튼 · 출력 패널 칩 · ⚙. 생성 함수는 `settings.structure` 를 보며, 작업 화면이 공통 값을 넣어 넘긴다 (`model/generator.ts` 의 `withStructure`).

| 파일 종류 | FSD (기본) | 도메인 폴더형 | 레이어형 | 평면 (예전) |
|---|---|---|---|---|
| 타입 | `src/entities/{d}/model/{d}.types.ts` | `src/features/{d}/types/{d}.types.ts` | `src/types/{d}.types.ts` | `model/{d}.types.ts` |
| 요청 함수 | `…/api/{d}.api.ts` | `…/api/{d}.api.ts` | `src/apis/{d}.api.ts` | `api/index.ts` (모든 도메인) |
| 조회 · 변경 훅 | `…/model/{d}.queries.ts` · `mutations.ts` | `…/hooks/…` | `src/hooks/queries/…` | `queries/…` |
| L1 컴포넌트 | `…/ui/{d}.queries.tsx` | `…/components/…` | `src/components/{d}/…` | `ui/…` |
| L5 엔드포인트 상수 | `…/config/{d}.endpoints.ts` (export) | `…/config/…` | `src/constants/…` | api 파일 안 |
| L5 타입 가드 | `…/lib/{d}.guards.ts` | `…/utils/…` | `src/utils/…` | 타입 파일 안 |
| L4+ `ApiResponse` | `src/shared/api/response.ts` | `src/types/api.ts` | `src/types/api.ts` | 타입 파일 안 |
| L5 `warnShape` | `src/shared/lib/warnShape.ts` | `src/utils/warnShape.ts` | `src/utils/warnShape.ts` | api 파일 안 |
| 공개 API | `src/entities/{d}/index.ts` (타입 · 요청 함수 · 훅 `export *`) | `src/features/{d}/index.ts` | 없음 | 없음 |
| 실사용 화면 (API 테스트) | `…/ui/{Name}.tsx` | `…/components/…` | `src/components/{d}/…` | `ui/…` |

- import 계산(`importSpec`): 같은 도메인 폴더 · 같은 폴더 = 상대경로, 다른 도메인 폴더 = 그 폴더의 공개 API(`@/entities/product` — 다른 도메인 대상 캐시 갱신의 key factory), 그 밖의 `src/` = `@/` 별칭. 평면은 ⚙ `typesImportPath` · `apiImportPath` 를 그대로 쓴다.
- API 테스트 로더 · 실사용 화면도 같은 규칙으로 경로를 푼다 (`resolveSpec`). verify 는 케이스마다 `src/` 가 따로라 케이스 안 파일을 가리키는 `@/` 를 상대경로로 바꿔 쓴다.
- 2단계 상태 · 폼은 아직 평면 구조 경로로 1단계 코드를 가져온다 (폼 미리 보기 · verify-form 은 1단계를 평면으로 생성) — 폼 경로를 구조에 맞추는 일은 다음 단계.

| 파일 (FSD 위치) | 역할 |
|---|---|
| `entities/api/model/types.ts` | 입력 타입 `ApiInput`, `ApiSettings`, `ParamRow`, `KeyStyle`, `SchemaSource` … (타입만) |
| `entities/api/model/shape.ts` · `spec.types.ts` | 구조 타입 `Shape` · `Field` · `ObjectShape` / 명세 타입 `Spec` · `Arg` · `BodyMode` |
| `entities/api/model/constants.ts` · `defaults.ts` | `METHODS` / 기본값 `defaultApiInput` · `defaultApiSettings` · `emptyParam` · `newParamId` |
| `entities/api/lib/params.ts` | `isArrayType`, `schemaShape` (스키마 구조 고르기) |
| `entities/api/lib/parseUrl.ts` | 주소 · curl 해석, 상대경로(`toRelativePath`), 설정 prefix 가 주소에 없는지(`prefixMissing` → ① 경고 · "prefix 비우기"), 함수명 제안(`suggestFnName` — 조회는 `fetch` + 바로 앞 조각 + 마지막 조각, 변경은 `save` · `update` · `delete` + 마지막 조각) |
| `entities/api/lib/queryKey.ts` | queryKey 만들기 — 1단계 훅과 2 ~ 4단계 화면(L1 의 `useQuery` · 무효화 `screenKey`)이 같이 쓴다. createQueryKeys 항목 이름 `keyNameOf` · 겹침 정리 `settleKeyNames` |
| `features/api-codegen/model/analyze.ts` | "URL 분석" — 해석 결과로 입력값 채우기(`analyzeApiUrl`) + 결과 보고(`AnalyzeReport`), 도메인 제안(`suggestDomain`) |
| `entities/api/lib/inferType.ts` | 예시 JSON → 구조(`Shape`) 추론 · 병합 · 서명, 예시 파싱(끝 쉼표 · 주석 보정) |
| `entities/api/lib/printType.ts` | `Shape` → 이름 붙은 타입 모델(`buildModel`), interface · 타입식 · L5 가드 출력 |
| `entities/api/model/spec.ts` | `buildSpec` (입력 정규화) |
| `entities/api/lib/guide.ts` · `ui/ApiGuideModal.tsx` | **사용 가이드** — `buildApiGuide(input, spec, overrides?)`: 꼭 넣을 값 · 선택 값(들어가는 곳 · 타입 · 규칙 문장 `ruleTexts` · 선택지 · 규칙에 맞는 예시 값 · 비워 두면), 본문(필드 · 통째 · 행) · 응답 모양 · 필드, 예시 요청 주소, 채우기 값(`fill`). `checkGuideValue` 지금 값 점검, `descOptions` 설명에 적힌 값('a' \| 'b'). 스키마 없이 예시로 짐작한 본문 필수 여부는 요약에 알림. `overrides` 로 사람이 고친 필수 · 규칙 · 선택지 · 라벨을 덮어쓴다. 팝업은 API 테스트 · 상태 · 폼이 함께 쓴다 |
| `entities/api/lib/args.ts` | 인자 규칙(`positionalArgs` / `objectArgs` / `argsFor` · `sigOf` · `namesOf`), `wireRespExpr` |
| `features/api-codegen/lib/genTypes.ts` · `codeUtil.ts` | 타입 파일 · 공통 코드 조각 |
| `features/api-codegen/lib/genApi.ts` + `lib/api/` | API 파일 조립 / `helpers.ts`(쿼리스트링 · ky 반환식 · 주석) · `entries.ts`(레벨별 함수 본문) |
| `features/api-codegen/lib/genQuery.ts` + `lib/query/` | 훅 파일 조립 / `helpers.ts`(enabled · 옵션 줄) · `queries.ts`(useQuery L1~L5) · `mutations.ts`(useMutation · 무효화 키, `generateMutations`) |
| `features/api-codegen/lib/generate.ts` · `typeStack.ts` | 쌓기(`generateApiStack`) · 도메인별 파일 합치기 / 타입 파일 쌓기(`parseTypes` · `printTypes`) |
| `entities/api/lib/item.ts`(api-codegen 이 다시 내보냄) · `features/api-codegen/lib/validate.ts` | 쌓기 목록 키(`apiItemKey` · `apiItemLabel`) / 입력 검사(`validateApi`) |
| `features/api-codegen/model/levels.ts` · `samples.ts` | 레벨 설명(`API_LEVELS`) / 예시 22종 `API_SAMPLES` = **필수 8**(`ESSENTIAL_SAMPLES` — 로그인 setData · 내 정보 고정 키 + enabledBy · 공통 코드 배열 응답 · 관리자 목록 배열 쿼리 · 종속 조회 · 상태 변경 enum body(Swagger 스키마 모양을 함께 둠) · 일괄 삭제 배열 body · 중복 확인 boolean) + **기본 14**(`BASIC_SAMPLES` — 상품 목록 페이지 번호 무한 스크롤, 재고 수정 낙관적 업데이트, 리뷰 커서 무한 스크롤 · 계층형 키, 주문 상세 `fetchOrder` = 상태 변경의 캐시 갱신 대상, 인증번호 발송 enum body, 내 휴대폰 번호 목록 · 해제 …). 예시가 가리키는 캐시 갱신 · 무효화 대상은 모두 예시에 있어야 한다 (verify 의 "함께 쌓을 API" 가 검사 — 없으면 "예시 · Swagger 문서에 없음" 이 뜸) |
| `features/api-codegen/model/generator.ts` | 생성기 플러그인 `apiQueryGenerator` (`app/registry.ts` 에 등록) |
| `features/api-codegen/model/useApiForm.ts` | 입력 화면 커스텀 훅 — 값 바꾸기 · URL 분석 · 파라미터 행 편집 · JSON 정렬 · 화면용 계산값 (`ApiFormModel`) |
| `features/api-codegen/model/constants.ts` · `hints.ts` · `types.ts` | `STALE_PRESETS` · `KEY_STYLES` · `TYPE_OPTIONS` / 메서드 · 용도별 placeholder(`hintOf`) / `ApiFormProps` · `Hint` |
| `features/api-codegen/ui/ApiForm.tsx` | 입력 화면 조립 — `useApiForm` + `ui/sections/`(`UrlSection` ① 주소 · `MethodSection` ② · `NameSection` ③ · `ParamsSection` ④ · `OptionsSection` ⑤ · `ResponseSection` ⑥ · `BodySection` ⑦) + `ui/parts/`(`UrlAnatomy` · `AnalyzeResult` · `ParamCounts` · `JsonStatus`), 설정 팝업은 `ui/ApiSettingsForm.tsx`. ① 아래 `UrlAnatomy` 가 주소를 색으로 나눠 보여 주고(경로 파라미터 보라 · 쿼리 키 청록 · 선택 쿼리 점선 밑줄 · origin/prefix 흐림), ④ 파라미터 행은 위치별 색 띠 · 배경 · 이름 색, 제목 옆에 위치별 개수. ⑥ **예시 모양 넣기**(`DropSelect`) — 이 API 의 Swagger 응답 예시(지웠을 때) · 넘겨받은 `responseShapes`(Swagger 스키마) · 기본 틀 4개(`model/responseTemplates.ts` 단건 · 목록 · 페이지 · 공통 래퍼 + 해제 키 data) |
| `entities/api/lib/purpose.ts` | 메서드 ↔ 용도 규칙 — 선택지(`allowedPurposes`) · 바로잡기(`fitPurpose` · `fixPurpose`) · POST 제안(`suggestPurpose`). 화면 · URL 분석 · Swagger 변환 · 생성이 같이 씀 |
| `entities/api/lib/naming.ts` | camel / Pascal, 식별자 검사, 단수형, 훅 이름 |

## 입력 (`ApiInput`)

| 필드 | 설명 |
|---|---|
| `url` | `GET /api/v1/products/{id}?page={page}` · 전체 URL · curl. 경로 파라미터는 `{x}` 또는 `:x` |
| `method`, `purpose` | GET 은 조회만, PUT/PATCH/DELETE 는 변경만, POST 만 조회용(useQuery) / 변경용(useMutation) 선택 (`entities/api/lib/purpose.ts`). 예전에 저장한 맞지 않는 값은 불러올 때 고친다(`fixPurpose`) |
| `domain` | 파일 · 객체 이름 단위 (`product` → `productApi`, `model/product.types.ts`) |
| `fnName`, `hookName` | 훅 이름은 비우면 자동 (`useGetProducts`, `useUpdateProductMutation`) |
| `params: ParamRow[]` | `name · type · in(path/query/body) · required · desc`. 타입: `string` `number` `boolean` `string[]` `number[]` |
| `keyStyle` | `factory`(기본) · `fnName` · `domainPrefix` · `paramsObject` · `static` · `hierarchical` |
| `staleTime`, `gcTime`, `refetchOnWindowFocus`, `refetchInterval`, `retry`, `keepPrevious` | 조회 옵션 → 아래 "조회 옵션" |
| `enabledBy`, `enabledByType` | 추가 enabled 조건 인자. `string`(값이 있을 때, 예: userId) · `boolean`(참일 때, 예: 팝업이 열렸을 때 isOpen) |
| `queryNote` | 옵션을 그렇게 정한 이유 — 생성 코드의 옵션 위 주석 |
| `invalidateKeys` | 변경 성공 후 무효화할 조회 함수명 (쉼표) |
| `typeName`, `responseKind`, `responseExample`, `unwrapKey` | 응답. `auto`/`json`/`text`/`blob`/`void`, 공통 래퍼 키(예: `data`) |
| `bodyExample` | 요청 본문 예시 JSON |
| `schema?` | Swagger 에서 온 구조 `{ response?, body?, from? }` — 아래 "타입 생성" 참고 |

`ApiSettings`(⚙ 프로젝트 설정): `structure`(폴더 구조 — 공통 값으로 채워 넘김, 저장된 값은 예전 것), `apiClientImport`, `apiClientCall`(예: `apiClient()`), `typesImportPath`(`{domain}` 치환, 평면 구조만), `apiImportPath`(평면 구조만), `stripPrefix`(apiClient prefixUrl 에 포함된 경로 → 상대경로에서 뺀다).

## 주소 해석 (`parseUrl`)

- 형태: `METHOD 경로`, 전체 URL, 상대경로, **curl** (`-X` / `--request` / `-XPOST`, `-d` / `--data*` / `--json`, `--url`, 따옴표, 줄 끝 `\` `^` `` ` `` 이어쓰기). `-X` 없이 `-d` 만 있으면 POST.
- 분석 결과 `normalized` = `METHOD url` 한 줄. 폼은 curl 을 이 형태로 바꿔 저장하고, `-d` 본문이 JSON 이면 본문 예시 칸을 채운다.
- 쿼리: 같은 키가 여러 번(`ids=1&ids=2`, `ids[]=1`) → `number[]` / `string[]`. 한 번이면 값 모양으로 `number` / `boolean` / `string`. `{x}` 값은 string.
- `%7Bx%7D` 처럼 인코딩된 경로 파라미터도 인식.
- "URL 분석" 으로 추가된 파라미터는 모두 **필수**로 들어간다 (화면에 빨간 안내).

## "URL 분석" (`analyze.ts` → `analyzeApiUrl`)

주소 칸이 비어 있을 때 붙여넣으면 바로, 그 뒤에는 버튼으로 실행한다. 결과는 주소 칸 아래 **"URL 분석 결과"** 박스에 보여 주고, 주소를 고치면 박스는 사라진다.

| 항목 | 규칙 |
|---|---|
| 메서드 · 용도 | 주소에 메서드가 있으면 바꾼다. GET → 조회, PUT/PATCH/DELETE → 변경. POST 는 `suggestPurpose` 로 제안 — 함수명 → 설명 → 주소 마지막 조각에 조회 단서(search · list · 조회 · 목록 …)가 있으면 조회, 없으면 변경. 다른 주소로 바뀌었으면 주소만 보고, 같은 주소를 다시 분석하면 고른 용도를 유지. 바뀌면 결과 박스에 "용도" 줄. ② 에서 POST 를 누를 때도 같은 제안(`changeMethod`) |
| 새 파라미터 | 경로 `{x}` → path, 쿼리 → query (반복 키는 배열). 모두 필수 |
| 기존 행 | 지우지 않는다. 주소에서 배열로 나오면 단일 → 배열 타입으로, 경로에 나오면 위치를 path(필수)로 맞춘다 |
| 주소에 없는 path/query 행 | 보고만 하고 **"목록에서 정리"** 버튼으로 지운다 (body 행은 대상 아님) |
| 함수명 · 도메인 | 비어 있거나(도메인은 `common` 포함) **이전 주소에서 자동으로 만든 값 그대로**면 새 주소로 다시 제안. 사용자가 고친 이름은 유지. 이전 주소 = 마지막으로 분석한 주소 · 현재 입력(`prevUrls`) |
| 도메인 제안 | prefix · `api` · `v1` · `{x}` 를 뺀 첫 경로 조각 (`/api/v1/orders/{id}` → `orders`) |
| 요청 본문 | curl `-d` 가 JSON 이고 본문 예시가 비어 있으면 채운다 |

## 인자 규칙

- **L1~L3 위치 인자** (`positionalArgs`): path + query(필수 먼저) → body 행 또는 `body` → 필수 뒤에 `enabledBy` → 선택 인자.
- **L4~L5 단일 객체** (`objectArgs`): `params: XxxParams`(path · query · body 를 한 객체로). body 예시만 있고 path/query 가 없으면 `params: XxxRequest`. 본문 필드(예시 필드 · body 행)가 **경로** 파라미터와 이름이 같으면(`PUT /categories/{categoryCode}` + 본문 `categoryCode`) 경로 쪽 이름을 바꾼다 — `current` + 이름 → 겹치면 `path` + 이름 → 번호 (`spec.pathRenamed`, `pathParams` · `rawPath` · `relPath` · `fullPath` 자리 표시까지, 경고로 알림). 경로 이름은 서버로 가지 않아 요청은 같다. 캐시 직접 갱신의 대상 키는 경로 값(바꾸기 전 데이터)을 먼저 쓴다. **쿼리** 파라미터와 같으면(쿼리 이름은 서버로 가는 키) 본문을 `body` 키로 따로 넘긴다 (`spec.bodyClash` · `bodyMode = 'exampleWhole'`).
- **mutation 변수**: L4+ 는 params 객체. 그 외 인자 0개 → `void`, 1개 → 그 값, 여럿 → 객체.
- **enabled**: 필수 원시 파라미터가 있으면 자동 (`number` → `!= null`, 배열 → `.length > 0`, 그 외 `!!x`) + `enabledBy`.

## 조회 옵션 (`entities/api/lib/queryOptions.ts`)

| 옵션 | 뜻 | 생성 |
|---|---|---|
| `staleTime` | 이 시간 안에는 탭 복귀 · 재연결 · 재마운트에도 다시 요청하지 않음 | 모든 레벨 |
| `gcTime` | 화면을 떠난 뒤 캐시 보관 (React Query 기본 5분) | 모든 레벨 |
| `refetchOnWindowFocus` · `refetchInterval` · `retry` | 탭 복귀 때 재조회 · 주기적 재조회 · 실패 재시도 | 모든 레벨 |
| `keepPrevious` | `placeholderData: keepPreviousData`. 비우면 L5 만, `on` 은 L2+ (무한 스크롤 훅 포함), `off` 는 만들지 않음 | 파라미터가 있을 때 |

- 고르지 않은 옵션은 코드에 적지 않는다 (프로젝트의 QueryClient 기본값을 따름).
- **조회 성격**(`QUERY_PRESETS`): 기본값 · 한 번만 조회 · 거의 안 바뀌는 값 · 항상 최신 · 실시간 현황 · 무거운 조회 — 누르면 `staleTime` ~ `retry` 다섯 개를 채운다.
- **안내**(`queryOptionNotes`): `staleTime` 이 `gcTime` 보다 길면 캐시가 먼저 지워져 다시 요청함 · ky 가 스스로 재시도함(`kyRetryNote` — GET 조회는 `retry: false` 일 때, PUT · DELETE 변경은 늘) · 무한 스크롤의 주기적 재조회.
- 2 · 3단계의 L1 화면은 `useQuery` 를 직접 쓰므로 같은 옵션을 한 줄로 붙인다(`inlineQueryOptions`). 조건 인자는 `enabledArgs`, 시험 값은 `enabledSample` 한 곳에서.
- 만들지 않는 것: `refetchOnMount` · `refetchOnReconnect`(`staleTime` 으로 정해짐), `select`(L4+ 훅의 `options.select`), 응답 값에 따라 멈추는 주기 조회(→ roadmap.md).

## 쿼리스트링

| 상황 | L1 (fetch) | L2 · L3 (ky) | L4 · L5 (ky) |
|---|---|---|---|
| 필수 · 단일 값만 | URL 템플릿 `?a=${a}` | URL 템플릿 | `searchParams: { a }` |
| 선택 파라미터 있음 | `URLSearchParams` 에 값 있는 것만 `set` | `searchParams: { a, b }` (undefined 는 ky 가 제외) | 같음 |
| 배열 파라미터 있음 | `for (const v of ids) query.append('ids', String(v))` | `const searchParams = new URLSearchParams()` … `{ searchParams }` | 같음 |

값을 넣지 않은 선택 쿼리는 어떤 레벨에서도 `page=` 처럼 빈 값으로 나가지 않는다.

## 파일 업로드 (`File` · `File[]`)

- body 위치 행의 타입이 `File` · `File[]` 이면 본문 전체를 FormData 로 보낸다 (`usesFormData` → `Spec.multipart`). Body 예시(JSON)는 쓰지 않고 경고.
- 코드는 `formDataLines` 한 곳 — 배열은 값마다 같은 이름으로 append, 선택 값은 있을 때만, 숫자 · 불리언은 `String()`. Content-Type 은 적지 않는다 (브라우저가 경계값을 붙임).
- 검증: 파일은 body 위치 · 변경용(useMutation)만. 낙관적 업데이트는 만들지 않음. L2+ 는 ky 제한 시간(10초) 경고.
- 규칙 `accept`(`.png,.jpg` · `image/*`) · `maxMb` 는 2단계 검증과 목 서버 검사가 쓴다.

## 레벨별 출력

| 레벨 | 파일 | 특징 |
|---|---|---|
| L1 기본 | 타입 · 요청 함수 · `{domain}.queries.tsx` 컴포넌트 (경로는 폴더 구조, 평면이면 `api/index.ts`, `model/*.types.ts`, `ui/{domain}.queries.tsx`) | `fetch` 직접 호출, 컴포넌트 안에서 바로 `useQuery`/`useMutation` (`XxxExample` 컴포넌트), 실패 시 `요청 실패: 404` |
| L2 분리 | + `queries/*.ts` | 공통 `apiClient`(ky), 중첩 객체 interface 분리, 커스텀 훅 + enabled, 무한 스크롤이면 `useXxxInfinite` |
| L3 팀 표준 | | 도메인 객체 `xxxApi`, JSDoc · 예시 주석, 키 모음(`createQueryKeys`, 다른 방식은 `queryKeys`) + `queryOptions` 객체 + 훅, `export default queryOptions`, 훅 오류 타입(설정) |
| L4 타입 안전 | | `Params` 단일 객체, `ApiResponse<T>`, `searchParams` · `AbortSignal`, Key Factory + v5 `queryOptions()` · `infiniteQueryOptions()`, `select` 제네릭, `xxxMutations` (`mutationOptions()` + `mutationKey`) + `UseMutationOptions`, 캐시 직접 갱신(setData · 낙관적) |
| L5 고급 | | 엔드포인트 상수, 런타임 타입 가드 `isXxx()` + 구조 다르면 `warnShape`, Suspense · `prefetchXxx` · `invalidateXxx` 헬퍼, `keepPreviousData`, `prefetchXxxInfinite`, `onSettled` 무효화 |

### 응답

- 래퍼(`unwrapKey`): 응답 최상위의 그 키만 꺼내 반환. L1~L3 은 구체 타입(`XxxResponse`), L4+ 는 `ApiResponse<T>`. 래퍼 키가 다른 API 를 함께 쌓으면 키마다 하나 (`Spec.wrapper.sharedName` — 처음 키 `ApiResponse`, `result` → `ApiResultResponse`, 이름으로 못 쓰면 번호).
- `void`: 변경용이면 `Promise<void>`. **조회용인데 void** 면 `return null` (React Query 는 `undefined` 데이터를 오류로 본다) + 경고.
- `text`: `response.text()` / `string`.
- `blob` (파일 · 이미지): `response.blob()` / `Blob`. 화면은 공통 `FileView`(`entities/api` `fileViewDecl`) — 이미지면 `<img>`, 아니면 내려받기 링크.
- 예시가 비면 `unknown` + 경고.

### queryKey · 무효화

| keyStyle | 키 |
|---|---|
| `factory` (기본) | `['product', 'products', categoryId]` — L3 이상은 `productQueries = createQueryKeys('product', { products: (categoryId) => [categoryId] })` |
| `fnName` | `['fetchProducts', categoryId]` |
| `domainPrefix` | `['product', 'fetchProducts', categoryId]` → 도메인 단위 일괄 무효화 가능 |
| `paramsObject` | `['fetchProducts', { categoryId }]` (L4+ 는 params 객체) |
| `static` | `['fetchProducts']` (파라미터 있으면 경고) |
| `hierarchical` | `['product', 'list', 'fetchProducts', params]` / 상세는 `'detail'` — key factory 에 `all` · `lists()` · `details()` 가 생겨 범위별 무효화 |

- 목록 · 상세 구분(`keyScopeOf`, `entities/api/lib/infinite.ts`): 무한 스크롤이거나 응답이 배열 · 목록 필드(`items` · `content` · `list` …)를 가지면 `list`, 아니면 path 파라미터가 있을 때 `detail`, 그 밖은 `list`.
- 무한 스크롤 키는 일반 키 뒤에 `'infinite'` 를 붙여(`[..., 'fetchProducts', 'infinite', params]`) 같은 함수의 일반 캐시와 섞이지 않게 하면서, 함수 접두어 무효화에는 함께 걸린다.

`factory` 방식 (패키지 `@lukemorales/query-key-factory`):

- 키는 `productQueries.products(…).queryKey`, 인자가 없으면 항목이 `null` 이라 `productQueries.me.queryKey`. 접두는 `._def`.
- 이름: 키 모음이 `{도메인}Queries` 라 L4+ 의 queryOptions 모음은 `{도메인}Options` (다른 방식만 쓰는 도메인은 예전처럼 `Keys` · `Queries`).
- 항목 이름: 함수명이 주소 마지막 조각으로 끝나면 그 조각(`fetchOrderReportDistribution` → `distribution`), 아니면 함수명에서 `fetch` 를 뗀 것. 같은 도메인에서 겹치면 나중 것이 함수명 쪽. L1 · L2 는 키 객체가 없어 배열만, 이름은 늘 함수명에서.
- 무한 스크롤: 항목을 따로 만들지 않고 `[...productQueries.products._def, 'infinite', …]` — 그 조회를 무효화하면 함께 걸린다.
- 함께 쌓지 않은 조회의 무효화: 항목 이름을 알 수 없어 도메인 전체(`['product']`) + 안내 주석. 다른 도메인의 조회면 함께 쌓아야 맞는 키가 나온다.

변경 훅의 무효화: `invalidateKeys` 에 적은 조회마다 `invalidateQueries`. 키 모양은 **쌓여 있는 그 조회의 keyStyle · 도메인**을 따른다 (`prefixKeyLit` — 계층형이면 `[...productKeys.lists(), 'fetchProducts']` 처럼 범위 + 함수 접두어). 쌓여 있지 않으면 이름으로 목록/상세를 짐작한다(`guessScope`). 비어 있고 자신이 `domainPrefix` 면 도메인 전체(`['product']`).

### 무한 스크롤 (`ApiInput.infinite` = `'page'` | `'cursor'`, GET 만)

- 명세: `buildInfinite` (`entities/api/lib/infinite.ts`) → `Spec.infinite = { mode, param, initial, pageArg, next, how }`. 페이지 · 커서 파라미터(`infiniteParam`)는 **쿼리 파라미터**여야 하고, 필수 커서는 선택으로 바꾼다(경고). L1 은 만들지 않는다.
- 다음 페이지 판단식(`infiniteNext`)을 비우면 `autoInfiniteNext` 가 응답(래퍼 벗긴 뒤)을 보고 고른다: 커서 필드(`nextCursor` · `cursor` · `next` · `nextToken` · `lastId`) → 응답 배열 → `hasNext`/`hasMore` → `last`/`isLast` → `totalPages` → `totalCount`/`total`/`totalElements` + 목록 필드 → 목록 필드만. 못 고르면 경고 + 첫 페이지만.
- 출력(`lib/query/infinite.ts`): L2 · L3 `useXxxInfinite` 훅 (L3 은 키 객체에 `xxxInfinite`), L4+ 키 factory `xxxInfinite(params: Omit<Params, 'page'>)` + `xxxQueries.xxxInfinite` (`infiniteQueryOptions`) + 훅, L5 `prefetchXxxInfinite`.

### 캐시 직접 갱신 (`ApiInput.cacheMode` = `'setData'` | `'optimistic'`, 변경용 · L4+)

- `cacheTarget` = 대상 조회 함수명 (예: `fetchProduct`). 대상 조회가 **같이 쌓여 있어야** 하고, 대상 키에 필요한 값이 변경 요청 값에 같은 이름 · 맞는 타입으로 있어야 한다 (`cachePlan`, `lib/query/mutations.ts`). 안 되면 출력 경고 + 코드에 `TODO` 주석 (무효화만 남음).
- `setData`: `onSuccess` 에서 `setQueryData(대상 키, data)`. 응답 타입이 대상 조회와 다르면 응답 객체의 **꼭 있는 필드 중 대상 응답과 같은 모양인 것이 하나**면 그 필드로 채운다 (`CachePlan.field` — 로그인 응답 `{ accessToken, member }` 의 `member` → `fetchMe`, 모양 비교 `shapeKey` 는 이름 · 예시 · 제약 제외). 없거나 여럿이면 이유 + 대안(낙관적 업데이트 · 무효화)을 경고로.
- `optimistic`: `onMutate`(cancelQueries → 이전 값 저장 → 요청 값을 합쳐 `setQueryData`) · `onError`(되돌림) · `onSettled`(대상 접두어 무효화). 콜백 시그니처는 React Query 5.90 (`onMutate(variables, context)`, `onError(error, variables, onMutateResult, context)`).
- 사용자가 넘긴 `options` 는 생성 옵션 뒤에 펼친다. 같은 콜백을 넘기면 생성 콜백을 덮으니 `mutate(vars, { onSuccess })` 를 쓰도록 안내한다 (패턴 가이드 7장).

### 훅 오류 타입 (`ApiSettings.errorType` · `errorImport`, L3+)

- `Error`(기본) · `DefaultError`(+ 프로젝트에서 `Register { defaultError }`) · `HTTPError`(ky) · 직접 입력(클래스 이름 + import 문). `UseQueryOptions` · `UseMutationOptions` 의 오류 자리에 들어간다.
- `Error` 가 아니면 `queryOptions<R, E, R, ReturnType<typeof keys.fn>>(...)` 처럼 제네릭을 명시한다 (추론하면 `Error` 로 굳어 훅 옵션과 충돌).


## 타입 생성

1. **예시 추론** (`inferType.infer`): 배열 요소를 모두 병합 → 일부 요소에만 있는 키는 `?`, `null` 은 `| null`, 빈 배열은 `unknown[]`, 예시가 `null` 뿐이면 `unknown` + TODO 주석.
2. **Swagger 스키마** (`ApiInput.schema`): `{ example, shape }` 로 저장. **입력칸 예시가 `example` 과 같을 때만** `shape` 를 쓰고(`schemaShape`), 사용자가 예시를 고치면 예시 추론으로 돌아간다. 폼에 "◆ Swagger 스키마로 타입 생성" 표시.
   - `Shape` 확장: 객체 `name`(스키마 이름 → 중첩 타입 이름), 필드 `desc`(→ JSDoc), 원시 `enum`(→ `'A' | 'B'`).
3. **이름** (`buildModel`): 루트 = `typeName` 또는 함수명 기반(`fetchProducts` → `Products`), 중첩 = 키 이름 Pascal(배열은 단수형), `Item`/`Data`/`Info` 같은 흔한 이름은 부모 이름을 붙임, L3+ 는 같은 구조 중복 제거.
4. 필드 없는 객체는 `export type X = Record<string, never>;` (interface 로 쓰면 문법 오류).
5. L5 가드: 객체마다 `isXxx`, 선택 필드는 `undefined` 허용, 유니온에 `unknown` 이 있으면 `true` (TS 좁히기 보호).

## 쌓기 (`generateApiStack`)

- 출력할 때마다 입력이 목록에 쌓이고(같은 `domain.fnName` 은 갱신), **목록 전체를 다시 생성**한다. 캐시 갱신 · 무효화 대상은 목록 전체에서 찾으므로 **쌓는 순서와 상관없다** (verify "함께 쌓을 API" 가 두 순서의 변경 훅이 같은지 검사).
- 순서가 바꾸는 것: 타입 이름 충돌 때 원래 이름을 갖는 쪽(앞), 합친 파일 안의 차례. 출력 패널 칩을 끌어 놓거나 고른 칩의 ◀ ▶ 로 바꾼다 (`StackProps.onMove`, API 테스트 목록과 같은 저장값).
- **함께 쌓을 API** (`lib/related.ts` `stackNeeds`, 플러그인 `stackNeeds` · `findItem`): 쌓인 변경 API 의 `cacheTarget`(필수) · `invalidateKeys`(권장) 중 목록에 없는 조회 함수명. 함수명으로만 찾으므로 예시 · Swagger · 직접 입력 어느 것이든 같다. 쌓인 목록 아래 안내 + "불러오기"(앱 조립 `registry.ts`: 마지막으로 연결한 Swagger 문서에서 Swagger 연결과 같은 변환으로 함수명이 같은 API → 없으면 예시), 예시 목록 · Swagger API 드롭다운에 ⚠ 필요 / ⚠ 권장 으로 맨 위.
- 도메인별로 타입 파일 · queries/mutations 파일을 합친다. api 파일은 하나.
- **타입 이름 충돌**: 먼저 쌓인 API 와 이름은 같은데 모양이 다르면 (모양 비교 `shapeOf` 는 예시 주석을 빼고 비교 — 예시 값만 다른 같은 타입은 하나로) `taken` 으로 다시 만들어 `…2` 를 붙인다. `XxxParams` / `XxxRequest` 도 포함(→ 함수 시그니처와 선언이 항상 같은 이름). 같은 이름 · 같은 모양이면 한 번만 선언, 여러 도메인이면 처음 선언한 도메인에서만 import.
- 훅 이름이 겹치면 경고. Swagger 에서 쌓을 때는 `uniqueFnNames` 가 미리 피한다 (→ swagger-gate.md).

## 경고 (출력 패널)

`spec.warnings` — URL 과 파라미터 불일치, 식별자가 아닌 이름, GET 에 body, static 키인데 파라미터 있음, 예시 JSON 파싱 실패, 래퍼 키 없음, 응답 예시 없음, 조회용 void 등.

## 생성 규칙을 바꿀 때

1. `src/features/api-codegen/**` (코드 조립 · 입력 화면) 또는 `src/entities/api/**` (명세 · 해석 · 타입) 수정
2. `npm run verify` (→ testing.md) — 실패 케이스는 `.verify-out/index.txt` 에서 위치 확인
3. 일부러 망가뜨려 검사가 잡는지 확인하면 더 좋다 (경로 · 쿼리 · 래퍼 · 키 등)
4. 예시(`API_SAMPLES`)나 검증 케이스(`scripts/verify.mjs`)에 새 경우를 추가
