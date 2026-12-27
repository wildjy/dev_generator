# 3단계 UI 컴포넌트 — 전체 설명 (3-A · 3-B · 3-C)

1단계에 쌓은 API 를 **규칙으로 분석**해 화면 컴포넌트를 만드는 단계다. 조회 API 는 목록(+ 위 검색 조건) · 상세, 변경 API 는 입력 화면이 된다. AI 없이 이름 · 구조 · Swagger 정보만 보고 판단하며, 판단 근거를 화면에 그대로 보여 준다.
세부 규칙 표는 [component-generator.md](component-generator.md), 2단계 연결은 [form-generator.md](form-generator.md) 에 있다. 이 문서는 수정 계획을 세우기 위한 **한눈에 보는 설명**이다.

---

## 1. 한 줄 요약

| 단계 | 한 것 | 커밋 |
|---|---|---|
| 3-A | 응답 분석기 `analyzeScreen` + 목록 · 상세 화면 생성기 (L1~L5, sharedUI / Tailwind, 표 / 카드) | `da42221` |
| 3-B | 변경 API → 입력 화면, 조회 목록 → 위에 검색 조건 (2단계 폼 훅을 sharedUI 로) | `625b7f6` |
| 3-C | 생성 화면 **미리 보기**(목 서버로 실제 렌더), **L5 경계값 점검 파일**, 미리 보기 실행기 공통화 | 이 문서와 같은 시기 |

메뉴: **STEP 3 UI 컴포넌트 — 목록 · 상세 · 입력 화면**. 화면은 ① API 가져오기 → ② 분석 결과 · 이름 → ③ 화면 설계표, 오른쪽 출력 패널에서 레벨 · 출력 방식 · 코드 / 미리 보기를 고른다.

---

## 2. 전체 흐름

```
1단계 쌓기 목록 (api-query:stack)
   │  ① API 가져오기 — 조회 · 변경 모두 고를 수 있음
   ▼
analyzeScreen(api, stack)            ← entities/api/lib/uiPlan.ts
   │  화면 종류 · 전체 개수 · 페이지 · 행 key · 이어지는 상세 · 필드 역할 · 기본 설계표 · 검색 후보 · 근거(why)
   ▼
componentFromApi(api, stack, 2단계 저장 입력)   ← features/component-codegen/model/defaults.ts
   │  이름 · 설계표 · 상세 연결 · 입력칸(form) · 검색 조건 켬 · 폼 방식 · 화면 상태
   ▼
② 분석 결과 · 이름 / ③ 화면 설계표 (사람이 다듬음)
   ▼
generateComponent(input, settings, level, variants, structure)   ← lib/generate.ts
   │  목록 · 상세: 화면 + (L3 표시 규칙 | L4+ 뷰모델) + (L5 경계값 점검) + 공개 API + 표기 함수
   │  입력 화면: formScreen → {이름}Form.tsx (2단계 훅을 가져옴)
   │  목록 + 검색: {목록}WithSearch.tsx 추가
   ▼
출력 패널 — 코드 / 미리 보기(ComponentPreview — 1 · 2단계 코드와 함께 브라우저에서 실행, 목 서버)
```

---

## 3. 분석기 (`analyzeScreen`) — "API 를 보고 어떤 화면인지" 정하는 규칙

### 3-1. 화면 종류

| 조건 | 결과 |
|---|---|
| 변경 API (useMutation) | **입력 화면** (입력칸은 2단계 상태 · 폼 입력) |
| 응답이 객체 배열, 또는 `items` · `content` · `list` 같은 필드가 객체 배열 | **목록** |
| 응답이 객체 | **상세** |
| 키가 자유로운 객체(`Record`, 재고 수 · 상태별 개수) | 키 · 값 목록 — 행 = `Object.entries(data)` 의 `{ key, value }`, 열 "항목 \| 값" (`entries`) |
| 글자 · 빈 응답 · 값 배열 · 응답 구조 모름 | 그리지 않음 (이유를 보여 줌). 감싸개(`{ success, data }`)를 풀지 않은 응답은 근거에 푸는 법 안내 |

### 3-2. 목록에서 더 찾는 것

- **전체 개수**: `totalCount` · `total` · `totalElements` … → "총 n건".
- **페이지 번호**: 페이지 파라미터(`page` · `pageNo` …) + (`totalPages` 필드 또는 개수 + 크기 파라미터). 첫 번호는 무한 스크롤 설정, 없으면 설명의 "0부터", 기본 1.
- **행 key**: `id` → `xxxId` → 순번.
- **이어지는 상세**: 같은 도메인에 쌓인 GET + 경로 파라미터 하나 + 객체 응답. 행에 같은 이름 필드가 있거나(`productId`), 행 key 가 `id` 이고 파라미터가 도메인 + Id 이면 → 행을 누르면 `onSelect(값)`.
- **검색 조건 후보**: 쿼리 파라미터 중 페이지 · 크기 · 정렬 · 커서(`isPagingParam`)를 뺀 것. 실제 입력칸은 2단계 검색 조건 폼이 정한다.
- **원본 구조(`source`)**: 목록은 행, 상세는 응답 객체 — L5 경계값 점검의 예시 값을 만든다 (3-C).

### 3-3. 필드 역할 15가지 (`roleOf`, 이름 규칙 `ROLE_RULES` · Swagger enum / format 우선)

하위 목록 · 묶음 / 예 · 아니오 / 상태 · 코드(배지) / 날짜 / 메일 / 링크 / 이미지 / 전화 / 식별자 / 긴 글 / 금액 / 숫자 / 제목 / 글자 등.
- 열 순서: 식별자 → 이미지 → 제목 → 상태 → 글자 → 금액 → 숫자 → 예/아니오 → 날짜 → 링크, 7열(`MAX_COLUMNS`)까지 보임.
- 배지 색: `TONE_RULES` (예: `PENDING` 주황 · `PAID` 파랑 · `CANCELLED` 빨강, 모르면 회색).
- 라벨: 필드 설명(괄호 앞), 없으면 필드 이름.
- Swagger 로 가져온 API 는 enum · format · 설명이 있어 정확하고, 예시 JSON 만 있으면 이름 규칙에만 기댄다.

---

## 4. 레벨별 산출물 (목록 · 상세)

| 레벨 | 파일 | 특징 |
|---|---|---|
| L1 기본 | 화면 한 파일 | 1단계 API 함수를 `useQuery` 로 직접, 값 그대로 (빈 값 `-`, Y/N) |
| L2 분리 | 화면 | 1단계 조회 훅 + 열 정의 `columns`, 로딩 · 오류(다시 시도) · 빈 화면 · 총 n건 · 페이지 번호 |
| L3 팀 표준 | + `{이름}.display.ts` | 선택지 → 라벨 · 색 맵(모르면 값 그대로 · 회색), `formatNumber`(0 은 0) · `formatDate`, 역할 주석 |
| L4 타입 안전 | + `{이름}.view.ts` | 뷰모델 — 데이터 · 행 타입, 순수 함수 `to…View`, 맵은 `satisfies Record<응답 선택지, …>` (선택지가 늘면 컴파일 오류) |
| L5 고급 | + `{이름}.view.check.ts` | 열 정렬, 모바일(md 미만) 카드 전환, 상세 PC 두 칸 + **경계값 점검 파일(3-C)** |

- 출력 방식: **UI 키트** sharedUI / Tailwind × **모양** 표 / 카드 (목록 · 상세, 입력 화면은 안내만).
- 공개 API(`index.ts`) · 표기 함수(`format.ts`) 위치는 폴더 구조(FSD · 도메인 폴더형 · 레이어형 · 평면)를 따른다. FSD 화면은 `src/widgets/{화면}/`.
- 데이터 타입은 1단계 API 함수 반환형에서 꺼낸다 (`Awaited<ReturnType<typeof …>>`) — 응답 타입이 바뀌면 화면 타입도 같이 바뀐다.

---

## 5. 입력 · 검색 화면 (3-B)

| 화면 | 파일 | 내용 |
|---|---|---|
| 입력 화면 | `{이름}Form.tsx` (예: `CreateProductForm`) | 2단계 `use…Form` 의 값 · 오류 · 제출, L2+ 는 `use…Screen` 의 열기 · 닫기 · 저장 횟수 |
| 목록 위 검색 조건 | `{목록}WithSearch.tsx` | 검색 폼 → 적용된 조건 → 2단계 `to…Args` → 목록 props. 페이지 · 크기 · 정렬 · 커서 칸은 그리지 않음 |

- **공통으로 내림**: 2단계 폼의 바탕(입력 모델 · `formFromApi` · 문맥 · 화면 코드 · `validateForm` · 폼 방식 / 화면 상태 선택지)을 `entities/api/lib/form` 으로 옮겨 2 · 3단계가 같이 쓴다. 2단계 출력은 이전과 1,800가지 모두 같음을 확인했다.
- **입력칸 출처**: 2단계에 저장된 같은 API 입력(라벨 · 입력칸 종류 · 규칙을 다듬은 값), 없으면 `formFromApi`. 3단계에서는 고치지 않고 "2단계에서 다듬기" → "2단계 입력 다시 읽기".
- **2단계와 맞출 값**: 레벨 · 폼 방식(useState / react-hook-form + zod) · 화면 상태(createSlice · zustand · context · RTK + React Query · React Query 만).
- **sharedUI 부품**: `Field` 안에 `TextInput` · `TextArea` · `Select` · `Radio` · `CheckBox`, 버튼 `Button`.

---

## 6. 미리 보기 (3-C)

출력 패널 "보기 — 미리 보기" 에서 생성 화면을 **진짜로 실행해 그린다**.

- **무엇을 함께 불러오나**: 같은 레벨의 1단계 코드 + (입력 · 검색 화면이면) 같은 레벨 · 폼 방식 · 화면 상태의 2단계 코드 + 3단계 화면. 브라우저 안 모듈 로더(`makeLoader`)로 불러온다.
- **요청**: 목 서버(API 의 응답 예시). 시나리오 — 정상 · 느린 응답 1.5초(로딩 보기) · 500 · 네트워크 오류(다시 시도 보기), 입력 화면은 서버 검증 오류 400(첫 입력칸 아래 오류)도.
- **props**: 조회 조건 · enabled 조건을 "실행 테스트" 저장값에서, 없으면 필수 값만 예시로 채운다. 화면 위에 넘긴 값을 보여 준다. 행 누르기는 알림으로 보여 준다.
- **공통화**: 상태 · 폼 미리 보기와 같은 위젯 `widgets/screen-preview` (이전 `form-preview`)로 합쳤다.
  - `model/runtime.ts` `buildRuntime` — 1단계 코드 + 외부 모듈 + 목 서버 + Redux store 준비 (두 미리 보기가 같이 씀).
  - `ui/parts.tsx` — 오류 경계 · 요청 기록.
  - sharedUI 실행 모듈 표 `sharedUiExternals` (`features/api-test/lib/sharedModules.ts`) — API 테스트 실사용 화면과 같이 씀, 입력 부품까지 늘림.
- **확인**: 폴더 구조 4 × 예시 4(주문 목록 + 검색 · 상품 목록 + 검색 · 상품 상세 · 상품 등록) × L1~L5 × 키트 2 × 모양 2 = 240가지를 브라우저에서 열어 검색 · 입력 열기를 누른 뒤 기대 글자 확인 — 실패 0, 콘솔 오류 0, 가로 넘침 0.

---

## 7. L5 경계값 점검 파일 (3-C)

L5 목록 · 상세는 뷰모델 옆에 `{이름}.view.check.ts` 를 만든다. **테스트 도구 없이 도는 함수**라 어느 프로젝트에도 그대로 둘 수 있다.

```ts
// 예: 주문 목록(Swagger) FSD L5 → src/widgets/order-list/model/orderList.view.check.ts (요약)
const base: OrderListRow = { orderId: 'O-20261214-0001', status: 'PAID', … };   // 응답 구조의 예시 값
export const orderListViewCases = [
  { name: '예시 값', src: base },
  { name: '주문번호 빈 글자', src: edit(['orderId'], '') },
  { name: '주문 상태 모르는 코드', src: edit(['status'], 'UNKNOWN_CODE') },
  { name: '결제 금액 0', src: edit(['totalPrice'], 0) },
  { name: '주문 일시 날짜 아님', src: edit(['orderedAt'], 'not-a-date') },
  …  // 비어 있을 수 있는 필드는 null 경우도
];
export function checkOrderListRowView(): string[]   // 깨진 값(undefined · NaN · [object Object] · Invalid Date · 빈 배지 라벨)을 모음
// vitest · jest: expect(checkOrderListRowView()).toEqual([])
```

- 경우: 보이는 열마다 null(비어 있을 수 있을 때) · 0(숫자) · false(참거짓) · 모르는 코드(상태 선택지) · 날짜 아님 · 빈 글자.
- `npm run verify` 가 FSD 의 L5 조합 100개에서 이 함수를 실제로 돌려 빈 배열인지 본다.
- **처음 돌리자마자 찾은 버그**: 구조를 모르는 필드(Swagger 상품 상세의 `meta`)가 `String(값)` 으로 "[object Object]" 가 되던 것 → 객체면 JSON 글자로 고침 (`plainExpr`).

---

## 8. 파일 지도

| 위치 | 역할 |
|---|---|
| `entities/api/lib/uiPlan.ts` | 분석기 `analyzeScreen` · `roleOf` · `mergeColumns` · `isPagingParam` |
| `entities/api/lib/viewKit.ts` | 생성 화면 부품(로딩 · 오류 · 배지 · 페이지 · 입력 부품), sharedUI / Tailwind |
| `entities/api/lib/form/*` · `model/form.*.ts` | 2 · 3단계 공통 폼 바탕 |
| `entities/api/lib/example.ts` | 구조 → 예시 값 `exampleFromShape` |
| `features/component-codegen/model/*` | 입력 타입 · 기본값 · 예시 · 생성기 등록 |
| `features/component-codegen/lib/generate.ts` | 목록 · 상세 · 검색 · 입력 화면 생성, 뷰모델 · 경계값 점검, 미리 보기 props |
| `features/component-codegen/lib/cells.ts` | 열 하나를 그리는 식 · 뷰모델 필드 |
| `features/component-codegen/lib/formScreen.ts` | 2단계 폼 훅을 쓰는 입력 · 검색 화면 |
| `features/component-codegen/ui/*` | ① ② ③ 입력 화면 (`ComponentInputForm` · `FormSource` · 설계표) |
| `widgets/screen-preview/*` | 상태 · 폼 / UI 컴포넌트 미리 보기 |
| `scripts/verify-component.mjs` | 2,285개 조합 tsc · 분석 기대값 · 뷰모델 실행 · L5 점검 실행 · 화면 글자 검사 |

---

## 9. 검사 현황

- `npm run verify:component` (전체 `npm run verify` 에 포함): 입력 55개 × 레벨 · 키트 · 모양(· 폼 방식 · 화면 상태) × 폴더 구조 4 = **2,285개 조합 tsc**, FSD 계층 규칙, 분석 기대값, L4 뷰모델 실행 11, **L5 경계값 점검 228**, 입력 · 검색 화면 글자, 탭 · 정렬 · 더 보기.
- 브라우저: 미리 보기 240가지(위 6절), 라이트 · 다크, 1440 · 390.

---

## 10. 한계 · 수정 계획 후보

| 구분 | 내용 | 손볼 방향 (후보) |
|---|---|---|
| 분석 | 예시 JSON 만 있는 API 는 이름 규칙에만 기댐 (상태 선택지 모름 → 회색 배지) | 응답 예시 여러 건에서 값 모으기, 이름 규칙 팀별 확장 |
| 분석 | 이어지는 상세는 같은 도메인 · 경로 파라미터 하나만 | 다른 도메인 · 쿼리 id 상세 잇기 |
| 목록 | 서버 정렬은 파라미터 하나만 (`sortBy` + `order` 둘로 나뉜 것은 한쪽만) | 두 값을 함께 고르는 정렬 |
| 목록 | 행 누르기는 `onClick` 만 (키보드 이동 없음) | 행을 링크 / 버튼으로 |
| 목록 | 탭별 건수 없음, 고른 탭 · 정렬이 주소에 남지 않음 | 체크박스 선택 · 일괄 처리와 함께 검토 |
| 표시 규칙 | 같은 도메인의 목록 · 상세가 라벨 맵을 따로 가짐 | 도메인 공통 `{도메인}.display.ts` 로 합치기 (3-C 에서 남김) |
| 입력 · 검색 | 2단계 코드가 있어야 돌고, 3단계는 2단계 파일을 만들지 않음 | 3단계 출력에 2단계 파일 함께 내보내기 선택 |
| 입력 · 검색 | 수정 화면(상세 값을 불러와 채우기) 없음 — 등록형만 | 상세 API + 변경 API 짝 → 수정 화면 |
| 표 | 두 키트 모두 Tailwind `<table>` (sharedUI `Table` 은 구조가 달라 안 씀) | sharedUI 표 부품 맞추기 |
| 미리 보기 | "데이터 개수" 로 늘린 행은 예시 행을 돌려쓴 것 (제목 · 금액 · 날짜 · 상태만 달라짐) | 다양한 값이 필요하면 실행 테스트 응답을 예시로 저장 |
| 점검 파일 | 경우는 열 하나씩만 바꿈 (조합 경우 없음), 상세의 하위 목록 안쪽은 안 바꿈 | 빈 배열 · 중첩 null 경우 추가 |
| 설명서 | 앱 안 설명서에 3단계 장 없음 (대기 중) | 요청 시 한 번에 반영 |
