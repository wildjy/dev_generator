# UI 컴포넌트 생성기 (3단계)

1단계에 쌓은 API 를 규칙으로 분석해 화면 컴포넌트를 만든다 — 조회 API 는 목록(+ 위 검색 조건) · 상세 · 이미지 · 파일 화면(`blob` 응답 — `FileView`, 설계표 · 모양 없음), 변경 API 는 입력 화면. UI 키트는 sharedUI 또는 Tailwind 를 쓴다.
코드는 `src/features/component-codegen` (생성기)에, 분석기는 `src/entities/api/lib/uiPlan.ts` 에 있다. 분석기는 3-B 입력 · 검색 화면도 같이 쓴다.

> 범위: **3-A 목록 · 상세**, **3-B 입력 화면 · 목록 위 검색 조건**(아래 "입력 · 검색 화면"), **3-C 미리 보기 · L5 경계값 점검**(아래 "미리 보기"). 단계 전체 설명은 [ui-component-stage3.md](ui-component-stage3.md).

## 흐름

| 단계 | 화면 | 하는 일 |
|---|---|---|
| ① API 가져오기 | 쌓인 API 고르기 (조회 · 변경) | `componentFromApi(api, stack, 2단계 저장 입력)` → 이름 · 설계표 · 이어지는 상세 · 입력칸 · 검색 조건 켬 |
| ② 분석 결과 · 이름 | 판단 근거 목록 | 이름 · 설명, 한 페이지 개수(크기 파라미터가 있을 때), 행을 누르면 상세로(`onSelect`), 입력칸(2단계) 요약 · 목록 위 검색 조건 켜기 · 폼 방식 · 화면 상태 |
| ③ 화면 설계표 | 열마다 한 줄 | 보임 · 라벨 · 역할 · 순서, 상태 열은 선택지마다 라벨 · 배지 색. "분석대로 되돌리기". 목록은 "2단계 결과 화면처럼 모두 보이기"(`fullRows`). 입력 화면은 설계표 없음 |

1단계 쌓기 목록에서 같은 API 가 바뀌면(응답 예시 수정 등) 입력의 API 사본도 새것으로 맞춘다. 이때 설계표는 `mergeColumns` 로 맞춘다. 사라진 필드는 빼고, 새 필드는 숨김 상태로 뒤에 붙인다.

## 분석 규칙 (`analyzeScreen`)

| 판단 | 규칙 |
|---|---|
| 화면 종류 | 변경 API 면 **입력**. 조회는 `listOf`(배열 응답 · `items` · `content` 같은 목록 필드)면 **목록**, 객체 응답이면 **상세**. 목록 필드가 있어도 자기 식별자(`id`, 또는 `xxxId` · `xxxNo` + 다른 내용)나 내용 필드가 둘 이상이면 상세(주문 상세의 `items`), 페이지 정보가 있으면 늘 목록. 글자 · 빈 응답 · 값 목록이면 그리지 않는다(이유 표시) |
| 전체 개수 | `totalCount` · `total` · `totalElements` … → "총 n건" |
| 페이지 번호 | 페이지 파라미터(`page` · `pageNo` …, 무한 스크롤 설정의 파라미터 우선)가 있고, 응답에 `totalPages` 같은 필드가 있거나 전체 개수가 있을 때. 한 페이지 개수는 요청의 크기 파라미터(`size` · `limit` …) → 응답의 `pageSize` 등(`respSizeKey`) → 사용자가 적은 개수(`manualSize`, 계산에만 쓰고 보내지 않음) 순서. 페이지 정보가 `pagination` · `pageInfo` · `page` … 안에 있어도 찾는다(`pageMetaOf`). **전체 개수가 없으면** 한 쪽씩 넘긴다(`openEnd`): 응답의 `hasNext` · `last` → 받은 행이 한 페이지를 채웠는지 → 행이 있는지 순서로 다음을 판단해 있을 때만 다음 번호를 연다. `orderCount` 같은 업무 이름은 전체인지 이 페이지의 행 수인지 알 수 없어 전체 개수로 쓰지 않는다. 첫 번호는 `infiniteStart`, 없으면 설명에 "0부터"가 있으면 0, 아니면 1 |
| 행 key | `id`, 없으면 `xxxId` (`idOf`), 그것도 없으면 순번 |
| 이어지는 상세 | 같은 도메인에 쌓인 GET API 중 경로 파라미터가 하나이고 객체를 응답하는 것. 목록 행에 같은 이름의 필드가 있어야 한다. 행 key 가 `id` 이면 파라미터 이름이 도메인 + `Id` 일 때도 잇는다 |
| 검색 조건 후보 | 쿼리 파라미터 중 페이지 · 크기 · 정렬 · 커서(`isPagingParam`)를 뺀 것. 검색어 이름 → `search`, 선택지 → `select`, 참 · 거짓 → `toggle`, 기간 이름 → `date`. 실제 입력칸은 2단계 검색 조건 폼이 정한다 |

### 필드 역할 (`roleOf`, 위에서부터 먼저 맞는 것)

| 역할 | 근거 | 목록 기본 |
|---|---|---|
| 하위 목록 · 묶음 | 객체 배열 · 중첩 객체 | 숨김 (중첩 객체는 안의 이름 같은 필드 하나만 `category.name` 으로 보임) |
| 예 / 아니오 | boolean | 보임 |
| 상태 · 코드 | enum 이 있음, 또는 `status` · `type` · `xxxCode` 같은 이름 | 보임 · 배지 |
| 날짜 · 메일 · 링크 · 이미지 | `format`(date · date-time · email · uri), 또는 `xxxAt` · `email` · `xxxUrl` · `thumbnail` 같은 이름 | 보임 |
| 식별자 | `id` · `xxxId` · `xxxNo` | 숫자 · `id` 는 숨김, 주문번호 같은 글자는 보임 |
| 긴 글 | `maxLength` 200 초과, `description` · `content` · `memo` … | 숨김 (상세에만) |
| 금액 / 숫자 | `price` · `amount` · `total` … / 그 밖의 숫자 | 보임 · 오른쪽 정렬 |
| 제목 | `name` · `title` · `xxxName` (첫 번째 하나) | 보임 · 굵게 |

- 이름 규칙은 `ROLE_RULES` 에, 선택지 값 → 배지 색 규칙은 `TONE_RULES` 에 모여 있다. 예를 들어 `PENDING` 은 주황, `PAID` 는 파랑, `CANCELLED` 는 빨강이고, 그 밖의 값은 회색이다.
- **모두 보이기** (`fullRows`, 새로 가져온 목록은 켜짐 · 예전 저장값과 내장 예시는 꺼짐): 2단계 결과 화면과 같은 값 · 순서 — 행 바로 아래 값 전부, 단순 값 → 객체 · 하위 목록(`ScreenAnalysis.fullColumns`). 객체 · 하위 목록이 켜져 있으면 공통 `nestedBlock` 으로 안쪽 값까지 그리고, 표 탭을 골라도 카드로 만든다(`cardsOnly`). 늘 `null` 인 값은 `-`, 참 · 거짓은 안팎 모두 `Y / N`. 켜진 객체의 펼친 조각은 설계표에서 뺀다. 끄면 아래 규칙으로 줄인 열.
- 줄인 목록 열 순서: 식별자 → 이미지 → 제목 → 상태 → 글자 → 금액 → 숫자 → 예/아니오 → 날짜 → 링크. 열은 `MAX_COLUMNS`(7)개까지 보이고, 넘는 열은 숨긴다. 상세는 응답 순서대로 전부 보인다.
- 라벨은 필드 설명(괄호 부분은 뺌)을 쓰고, 없으면 필드 이름을 쓴다.
- Swagger 에서 가져온 API(응답 스키마)는 enum · format · 설명이 있어 정확하다. 예시 JSON 만 있으면 이름 규칙에만 기댄다. 이때 상태 열은 선택지를 몰라 값을 그대로 회색 배지에 넣는다.

## 목록 위 탭 · 정렬 · 더 보기

② 의 "목록 위에 탭" · "정렬 선택 상자" · "목록 아래"(페이지 번호 · 더 보기 · 없음) (`entities/api/ui/ListControls.tsx` — 4단계도 같이 씀). 설계는 입력의 `tabs` · `sort`(`{ param, options }`) · `more` · `noPages`(페이지 번호 없이 첫 페이지만 — 출력에 안내) · `clientPages`(전부 돌려주는 API(`whole`)를 화면에서 `pageSize` 개씩 나눔 — 페이지 · 개수 · 커서를 받는 API 에는 쓰지 않는다). 방향을 따로 받으면(`sortBy` · `order`) `sort.options[].dir` 로 함께 보내고, `skip` · `offset` + 크기 + 전체 개수는 페이지 번호로 바꾼다(`ScreenAnalysis.offset`).

| 항목 | 규칙 |
|---|---|
| 탭 | 경로 · 쿼리 · 본문(행 · JSON 예시의 단순 값) 파라미터 (참 · 거짓 · 페이지 · 정렬 이름 제외). 선택 파라미터면 맨 앞에 "전체"(조건 없음), 필수면 없음. 배열 파라미터는 고른 값 하나를 배열로. **기본 끔** — 선택지가 있는 상태 값을 먼저 추천 |
| 정렬 | `sort` · `sortBy` · `orderBy` · `order` … 파라미터로 서버에 보낸다. 첫 선택지가 처음 값. 문서에 선택지가 2개 이상이면 기본 켬. 켜면 L5 의 열 정렬은 만들지 않는다 |
| 더 보기 | 1단계 무한 스크롤 훅(`use…Infinite`, L2+)이 있을 때. 페이지 번호를 못 만드는 목록(커서 등) · 한 페이지 개수를 모르는 목록은 기본 켬. L1 은 무한 훅이 없어 일반 조회(첫 페이지) |
| 자동 더 보기 | 더 보기에서 켜는 선택(`autoMore`). 목록 끝의 빈 칸을 `IntersectionObserver` 로 보고 `fetchNextPage()` (`viewKit` 의 `autoMoreDecl`). `isFetching` · `isError` 면 멈추고, 버튼은 늘 함께 |

- **구조**: 탭 · 정렬이 있으면 바깥 `{목록}`(고른 값) + 안쪽 `{목록}Result`(조회 · 표시). 불러오는 중 · 오류에도 탭이 남는다.
- **페이지 초기화**: 탭 · 정렬 · 밖에서 받은 조건 중 무엇이 바뀌어도 첫 페이지로.
- **검색 조건과 함께**: 탭 · 정렬로 고르는 값은 검색 입력칸에서 뺀다. 탭이나 정렬이 있고 꼭 넣을 조건이 없으면 검색 전에도 목록을 보인다.
- 숨기는 필수 칸(페이지 · 크기 · 정렬)은 2단계 기본값을 채워 둔다 (`pagingDefault`). 비어 있으면 검색이 안내 없이 막히므로 3단계 검증이 알린다.

## 요약 카드 (상세 화면의 `summary`)

- 역할이 금액 · 숫자이고 값이 number 인 항목(`isStat`)을 큰 숫자 카드 격자로, 나머지는 고른 모양 그대로 아래에. 숫자뿐이면 카드만.
- 추천(처음부터 켬): 경로 파라미터 없음 + 보이는 숫자 3개 이상(`STAT_MIN`) · 과반. 이미 저장된 입력은 바뀌지 않는다.

## 조건 규칙 (`entities/api/lib/conditions.ts` · `ui/ConditionEditors.tsx`)

`ComponentInput.rules` · `notice` · `errors`. 다른 API 를 가져오면 비운다. 필드는 보이는 단순 값(중첩 포함)만, 선택지를 알면 칩으로 모르면 쉼표로 적는다.

- **버튼 조건**(`rules.edit` · `remove` · `bulk`): `xxxBlocked(value)` 가 막힌 이유 또는 null. 고르지 않은 값 · 빈 값 · 새 값은 막지 않는다. 상세는 `renderActions(blocked)` 로 넘기고, 목록은 "모두 선택" 에서도 뺀다. 화면의 버튼만 막으므로 서버도 거절해야 한다.
- **상태별 안내**(`notice`): `statusNotice(value)` → `{ tone, text }`. 비운 값은 안내 없음.
- **오류 번호별 안내**(`errors`): `errorGuide(error)` → `{ message, act: 'retry' | 'back' | 'none' }`. 목록 · 상세 · 파일 · 수정 화면의 지금 값 조회가 같이 쓴다. "목록으로" 는 상세 · 파일에만 있고 `onBack` 을 받아야 보인다.
- **번호를 읽는 순서**: `error.response.status`(ky) → `error.status`(L1 함수 · 직접 만든 오류). HTTP 200 에 본문 `code` 만 422 인 서버는 apiClient 가 오류로 바꿔 던져야 한다. 서버 메시지는 apiClient 가 `error.message` 에 넣어 줘야 보인다(L1 은 "요청 실패: 422").
- React Query 기본 재시도(3번) 뒤에 보인다 — 바로 보이려면 1단계 조회 옵션의 재시도를 끈다.
- 선택지를 아는 필드에 없는 값을 조건 · 안내에 적으면 출력을 막는다 (영영 맞지 않는 조건).
- 코드 자리: L1 · L2 는 화면 파일, L3+ 는 `.display.ts` · `.view.ts`. 파일 · 수정 화면은 늘 화면 파일.

## 레벨

| 레벨 | 만들어지는 파일 · 코드 |
|---|---|
| L1 기본 | 컴포넌트 한 파일. 1단계 API 함수를 `useQuery` 로 바로 부르고, 열을 그대로 펼친다 (값이 비면 `-`, 참 · 거짓은 Y / N) |
| L2 분리 | 1단계 조회 훅 + 열 정의 `columns` (`key` · `label` · `align` · `strong` · `render`). 로딩 · 오류(다시 시도) · 요청 전 · 빈 화면, "총 n건", 페이지 번호 |
| L3 팀 표준 | 표시 규칙 파일 `{이름}.display.ts`: 선택지 → 라벨 · 배지 색 맵, 모르는 값은 값 그대로 · 회색. 금액 · 숫자는 `formatNumber`(0 은 0 그대로), 날짜는 `formatDate`. 이미지 · 링크 · 메일 · 전화, 열마다 역할 주석 |
| L4 타입 안전 | 뷰모델 `{이름}.view.ts`: 데이터 · 행 타입, 순수 함수 `toXxxRowView`(상세는 `toXxxView`). 맵은 `satisfies Record<응답 선택지, …>` 라서 선택지가 늘면 컴파일 오류가 난다 |
| L5 고급 | 열 정렬(오름 → 내림 → 끄기, 빈 값은 늘 뒤), 표는 md 미만에서 카드로 바뀐다. 상세는 PC 에서 두 칸이고 묶음 · 하위 목록 · 긴 글은 한 줄을 다 쓴다 |

- 출력 방식 탭: **UI 키트** = sharedUI(`Spinner` · `NoData` · `Button` · `StatusBadge` · `Pagination`, 경로는 ⚙ "sharedUI 경로") / Tailwind(배지 색은 `TONE_CLASS`). **모양** = 표 / 카드 (목록 · 상세 — 상세 표는 항목 | 값 두 칸 표, 카드는 테두리 상자 안 항목 : 값. 입력 화면에는 탭 대신 안내).
- 표는 두 키트 모두 Tailwind `<table>` 로 만든다. sharedUI `Table` 은 데이터 배열을 받는 구조라 열 정의와 맞지 않는다.
- 데이터 타입은 1단계 API 함수의 반환형(`Awaited<ReturnType<typeof fetchOrders>>`, L3+ 는 `orderApi.fetchOrders`)에서 꺼낸다. 훅의 반환형을 쓰지 않는 이유: L4+ 훅은 `select` 용 제네릭이라 `ReturnType` 이 `unknown` 이 된다.
- 조회 조건은 props 로 받는다 (`Parameters<typeof 훅>[i]`, L4+ 는 `params`). 페이지 · 크기는 화면이 정하므로 props 에서 뺀다(L4+ 는 `Omit`).
- 공통 부품(로딩 · 오류 · 배지 · 페이지 넘김)은 `entities/api/lib/viewKit.ts` 를 API 테스트 실사용 화면과 같이 쓴다.

## 입력 · 검색 화면 (3-B)

2단계 상태 · 폼이 만든 **폼 훅 · 화면 상태 훅**을 가져와 그린다. 화면 구조는 2단계 화면 예시와 같고(`entities/api/lib/form/view.ts` `formViewParts` — 2단계와 같은 코드), 부품만 sharedUI 로 바꾼다 (`lib/formScreen.ts`).

| 화면 | 파일 | 내용 |
|---|---|---|
| 입력 화면 (변경 API) | `{이름}Form.tsx` (예: `CreateProductForm`) | `use{2단계}Form` 의 값 · 오류 · 제출, L2+ 는 `use{2단계}Screen` 의 열기 · 닫기 · 저장 횟수 |
| 목록 위 검색 조건 | `{목록}WithSearch.tsx` (목록 화면과 같은 폴더) | 검색 조건 폼 → 적용된 조건을 `{목록}Of` 가 2단계 `to{2단계}Args` 로 1단계 인자 모양으로 바꿔 `{목록}` props 로 넘긴다. 페이지 · 크기 · 정렬 · 커서 입력칸은 그리지 않는다 (값은 2단계 기본값, 페이지는 목록이 정함). 행 누르기 `onSelect` 를 받아 목록까지 넘긴다 |

- **단계 이동**: 맨 위 단계 줄 · 이전 단계 버튼이 가져온 API 를 들고 간다. 2단계가 다른 API 를 하고 있으면 2단계에 보관된 이 API 의 입력(`state-form:drafts`)을 쓴다.
- **입력칸 출처**: 2단계에 저장된 입력(`state-form:input`)이 같은 API · 같은 종류면 그것(라벨 · 입력칸 종류 · 규칙을 다듬은 값), 아니면 `formFromApi` 로 새로 (`model/defaults.ts` `formFor`). 3단계에서는 입력칸을 고치지 않는다 — "2단계에서 다듬기" 로 가서 고치고 "2단계 입력 다시 읽기".
- **처음부터 열기** (`openForm`, ② 의 토글): 켜면 열기 버튼 · 저장 횟수 없이 바로 폼을 보이고 저장한 뒤 할 일을 `onSuccess` props 로 받는다 (4단계 등록 페이지). 새로 가져오면 켜짐, 예전에 저장한 입력은 꺼짐. 켜면 화면 상태 방식은 쓰이지 않는다.
- **목록 위 검색 조건**: 검색하기 전에도 조건 없이 조회한다. 꼭 넣어야 하는 조건이 있는 API 만 "조건을 넣고 검색하세요".
- **경로 값**(상품 ID 등): 입력칸 대신 화면 props. 규칙은 2단계와 같다 (form-generator.md).
- **체크박스 · 일괄 처리**(`ComponentInput.bulk`, `entities/api/lib/bulk.ts` · `lib/bulkBar.ts`): `bulkActions` 가 쌓인 변경 API 에서 행 ID(`idKey`)를 받는 값을 찾는다 — 배열(`ids` · `productIds`)이면 한 번에, 경로 값이면 행마다. 흔한 이름 `id` 는 도메인과 주소가 같은 자원일 때만. 나머지 필수 값은 선택지가 있는 것 하나까지(선택 상자), 그 밖에는 화면이 넣을 값을 몰라 뺀다. 인자는 `bulkArgs` 가 레벨별 모양으로. 확인 창은 입력 화면과 같은 `confirmPopup`.
- **수정 화면의 지금 값**(`entities/api/lib/form/source.ts`): `ComponentInput.source` 의 상세 조회를 불러 입력칸을 채운다. `linkedSource` 는 쌓인 GET 조회 중 주소가 같거나 앞부분이 같고(`PATCH /products/{id}/price` ← `GET /products/{id}`) 경로 값 개수가 같으며 객체를 주는 것을 고른다. 목록 응답 · 필수 쿼리 · `enabledBy` · 겹치는 필드 없음은 제외. 경로 값은 이름이 달라도 자리로 맞춘다. 응답에 없는 입력칸은 경고. 폼은 **조회가 끝난 뒤에** 연다(`opened`) — 캐시에 남은 옛값으로 열면 그 값이 그대로 다시 저장된다. 한 번 연 뒤에는 뒤에서 다시 조회해도 쓰던 입력을 지킨다.
- **확인 창**(`view.ts` `needsConfirm`): 입력칸 없는 화면 중 DELETE · 취소류 이름. 초점은 취소 버튼, 보내는 중에는 닫히지 않는다. sharedUI `Button` 은 `disabled` 가 색만 바꾸므로 중복 전송은 폼 훅의 `isPending` 이 막는다.
- **로그인**(`isLoginApi` — `login` · `signIn` 으로 시작하는 변경 API): 열기 버튼 · 화면 상태 없이 바로 폼, 성공 뒤 할 일은 `onSuccess` props.
- **2단계와 맞출 값**: 레벨 · 폼 방식(`flavor`) · 화면 상태(`store`). 가져올 때 2단계에 저장된 출력 방식을 읽어 채우고, ② 에서 바꿀 수 있다. L1 은 2단계 한 파일(`{2단계}View.tsx`)에서 훅 · 모델을 가져온다.
- **sharedUI 부품**: `Field`(제목 + 칸 + 오류) 안에 `TextInput` · `TextArea` · `Select`(기본 내보내기) · `Radio` · `CheckBox`, 버튼은 `Button`. react-hook-form 은 `register` 를 부품에 그대로 펼친다 (React 19 — ref 가 input 까지 감).
- **검증**: 2단계 `validateForm` 을 그대로 — 2단계가 만들 수 없는 폼(본문 배열 · 보낼 값 없음 · 쿼리 · 본문 이름 겹침)은 3단계도 막는다.
- FSD: 화면 슬라이스(`widgets`)가 2단계 폼 슬라이스를 공개 API(`@/features/{폼}`)로 가져온다 — 이름들을 한 줄로.

## 미리 보기 (3-C, `widgets/screen-preview`)

출력 패널 "보기 — 미리 보기" 에서 생성 화면을 실제로 그린다. 상태 · 폼 미리 보기와 같은 위젯이다.

- `model/runtime.ts` `buildRuntime`: 같은 레벨의 1단계 코드(`generateApi` · `generateApiStack`) + 넘겨받은 생성 코드를 `makeLoader` 로 불러온다. 외부 모듈은 앱에 든 진짜(react · React Query · rhf · zod · Redux · zustand), `next/navigation` 은 흉내, sharedUI 는 `sharedUiExternals`(`features/api-test/lib/sharedModules.ts` — API 테스트 실사용 화면도 같이 씀), apiClient 는 목 서버. createSlice · Redux Toolkit + React Query 면 store 를 만든다.
- `model/buildComponentPreview.ts`: 입력 · 검색 화면이면 2단계 코드를 같은 레벨 · 폼 방식 · 화면 상태로 함께 만든다(`generateForm`). 그릴 컴포넌트는 `previewComponent`(검색 조건이 있으면 `{목록}WithSearch`), props 는 `previewProps` — 조회 조건 · enabled 조건을 "실행 테스트" 저장값에서, 없으면 필수 값만 예시(숫자 1 · 선택지 첫째 · 'test'). 행 누르기(`onSelect`)는 알림으로.
- 목 서버 시나리오: 정상 · 느린 응답(1.5초) · 500 · 네트워크 오류, 입력 화면은 서버 검증 오류(400 — 첫 입력칸)도. 요청 기록 · 처음부터 · 오류 경계는 `ui/parts.tsx` (상태 · 폼과 같이 씀).
- **검색 조건 거르기** (2 · 3단계 미리 보기, `features/api-test/lib/filterRows.ts`): 조건 이름 · 형식 · 필드 역할로 견줄 필드를 정한다. 맞는 항목이 없으면 빈 목록 · 0건.

  | 조건 | 견주는 법 |
  |---|---|
  | `keyword` · `q` · `search` … | 글자 식별자 · 제목 · 글자 · 긴 글 · 메일 · 전화에 부분 일치 (대소문자 무시) |
  | `from`/`to` · `startDate`/`endDate` · `bgnDe`/`endDe` · `createdFrom` … | 날짜 필드 이후 · 이전 — 입력한 자리까지 견줘 끝나는 날도 포함. 이름이 가리키는 필드(`modified` ↔ `updated` · `created` ↔ `registered` 는 같은 뜻), 없으면 첫 날짜. 시각이 든 값은 시간대까지 견줌 |
  | `minPrice`/`maxPrice` · `priceFrom` · 본문 `priceRange.min` | 금액 · 숫자 이상 · 이하 |
  | `year` · `month` · `createdDate` | 날짜 필드의 그 해 · 그 달 · 그날 |
  | 이름이 같은 필드 (`status` · `statuses` · `categoryId` → `category.id`) | 같은 값, 제목 · 글자 필드는 부분 일치 |

  이을 필드가 없는 조건(예: `inStock`)은 거르지 않고 화면에 이름을 알린다. 화면이 임시로 채운 값(enabled 조건 · 저장값 없는 필수 props)도 거르지 않는다. API 테스트 페이지는 같은 값만 보는 `filterBody` 그대로 (임시 값을 자동으로 보내므로).
- **데이터 개수** (목록만): 예시 그대로 · 0 · 30 · 100 · 직접 입력(최대 1,000). 응답 예시의 행을 돌려써 늘린다 (`features/api-test/lib/growRows.ts`) — 행 key 는 겹치지 않게, 제목 · 금액 · 날짜는 조금씩 다르게, 상태가 한 가지뿐이면 선택지를 돌아가며. 늘리기 → 검색 · 탭 거르기 → 정렬 → 페이지 나누기 순서라 건수 · 페이지 수가 맞는다. 요청에 크기가 없으면 10개씩. 생성 코드 · 응답 예시 · 저장값은 바뀌지 않는다. 본보기 행이 없는 응답 · 키 · 값 목록에는 나오지 않는다.
- Swagger 응답 예시는 배열마다 1건 — 여러 행 · 페이지는 "데이터 개수" 로 늘리거나 "실행 테스트" 응답을 예시로 저장한다.

## L5 경계값 점검 (`{화면}.view.check.ts`)

L5 목록 · 상세는 뷰모델 옆에 점검 파일을 하나 더 만든다. 테스트 도구 없이 도는 함수다.

- 원본 예시: 분석 결과의 `source`(목록은 행, 상세는 응답 객체) → `exampleFromShape` (`entities/api/lib/example.ts` — Swagger 가져오기에서 옮김).
- 경우(`{camel}ViewCases`): 예시 값 + 보이는 열마다 — 비어 있을 수 있으면 null, 숫자 0, 참거짓 false, 상태 선택지가 있으면 모르는 코드, 날짜는 날짜 아닌 글자, 그 밖 글자는 빈 글자.
- `check{View}()`: 모든 경우를 `to…View` 에 넣어 undefined · "undefined" · "NaN" · "[object Object]" · "Invalid Date" · 빈 배지 라벨을 모은다. 빈 배열이면 통과 — vitest · jest 는 `expect(check…()).toEqual([])`.
- 처음 돌렸을 때 찾은 것: 구조를 모르는 필드(Swagger `meta` 등)가 `String(값)` 으로 "[object Object]" 가 됨 → `plainExpr` 이 객체면 JSON 글자로.

## 파일 경로 (`shared/config/structure` 의 `screen`)

| 구조 | 화면 | 표시 규칙 · 뷰모델 | 공개 API | 표기 함수 |
|---|---|---|---|---|
| FSD | `src/widgets/{화면}/ui/` | `src/widgets/{화면}/model/` | `src/widgets/{화면}/index.ts` | `src/shared/lib/format.ts` |
| 도메인 폴더형 | `src/features/{도메인}/components/` | `src/features/{도메인}/utils/` | — | `src/utils/format.ts` |
| 레이어형 | `src/components/{도메인}/` | `src/utils/` | — | `src/utils/format.ts` |
| 평면 | `ui/` | `ui/` | — | 표시 규칙 파일 안 |

`{화면}` 은 이름의 케밥(`ProductList` → `product-list`)이다. FSD 화면은 1단계 `entities/{도메인}` 을 공개 API 로만 가져온다.

## 검사 (`npm run verify:component`, `npm run verify` 에 포함)

- 분석 기대값: 주문 목록(Swagger 선택지) · 상품 목록(예시 JSON) · 상품 상세. 종속 조회는 다른 도메인 상세와 잇지 않는지, 변경 API 는 입력 화면인지, 검색 조건 켬 · 끔(페이지 · 크기뿐이면 끔)도 본다.
- 입력 134개(3단계 예시 16 · 수정 화면 · 확인 창의 경우 14 · 일괄 처리의 경우 13 · 1단계 예시의 API · 2단계 예시의 입력 폼 · 검색 조건 · Swagger 예시 문서의 상품 목록 · 상세 — 입력 화면 35 · 탭 · 정렬 · 더 보기 · 페이지 번호 없음 · 화면에서 나누기 · 방향 따로 받는 정렬 · skip 페이지 · 본문(JSON) 조회 · 크기 없는 요청의 경우) × 레벨 5 × 키트 · 모양(· 폼 방식 · 화면 상태) × 구조 4 → 5,490개 조합. 1단계 코드, 2단계 코드(같은 레벨 · 폼 방식 · 화면 상태)와 함께 tsc 로 검사한다. FSD 는 키트 · 모양 · 폼 방식을 모두(화면 상태는 조합마다 돌려 다섯 가지 모두), 나머지 구조는 레벨마다 하나씩. FSD 계층 규칙도 본다.
- L4 뷰모델 실행 11개: 0 → "0", 천 단위 쉼표, 날짜 + 시각, 모르는 코드 → 값 그대로 · 회색, 빈 날짜 → "-", null 링크 → null.
- L5 경계값 점검 파일 실행: FSD 의 L5 목록 · 상세 240개 조합의 `check…()` 가 빈 배열인지 (경우가 예시 하나뿐이어도 실패).
- 입력 · 검색 화면 글자 6개: 검색에 페이지 · 크기 칸 없음, 결과 자리의 목록 화면, 2단계 공개 API 한 줄, sharedUI 입력 부품, Select 기본 내보내기, L1 은 2단계 한 파일에서.
- 목록: 조건이 바뀌면 첫 페이지로, 검색 목록의 `onSelect`, 탭(숫자 · 배열 · 필수 · 경로) · 정렬 · 더 보기, 숨긴 필수 칸의 기본값, 목 서버의 정렬 · 페이지, 미리 보기 모듈 표.

## 한계

- 전체 개수가 없는 목록은 마지막 페이지가 꽉 차면 빈 페이지가 한 번 더 열린다. 전체 개수가 공통 래퍼(`data`) 바깥에 있으면 없는 것으로 본다.
- 미리 보기의 정렬 · 페이지 넘김은 응답 예시(또는 "데이터 개수" 로 늘린 행) 안에서만 흉내 낸다 (`features/api-test/lib/listMock.ts`). 정렬 값에서 필드를 알 수 없으면(`popular` 등) 순서를 바꾸지 않는다.
- 행을 누르는 기능(`onSelect`)은 행에 `onClick` 만 단다. 키보드 이동은 쓰는 쪽에서 더한다.
- L5 의 열 정렬은 받은 페이지 안에서만 된다. 서버 정렬은 `sortBy` + `order` 처럼 필드와 방향이 나뉜 것도 선택지 하나로 함께 보낸다.
- 탭마다 건수를 보이지 않는다 (건수 API 가 업무마다 다름). 고른 탭 · 정렬은 주소에 남지 않는다.
- 선택지 라벨의 기본값은 코드 값 그대로다. 사람이 읽을 라벨은 설계표에서 직접 적는다.
- 같은 도메인의 목록 · 상세가 표시 규칙(라벨 맵)을 따로 가진다. 화면마다 파일이 하나씩이다.
- 입력 · 검색 화면은 2단계 코드가 있어야 돈다 — 3단계는 2단계 파일을 만들지 않고, 레벨 · 폼 방식 · 화면 상태가 다르면 import 가 맞지 않는다 (② 의 안내).
- 검색 조건에서 뺀 페이지 · 크기 · 정렬 값은 2단계 기본값으로 보낸다.
