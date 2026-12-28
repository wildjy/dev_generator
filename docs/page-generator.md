# 페이지 조립 생성기 (4단계)

3단계 화면(목록 · 상세 · 등록 · 수정 · 삭제)을 **주소에 놓고 서로 잇는다**. 화면 · 폼 · 훅은 다시 만들지 않는다. Next.js App Router 전용.

```
/products ── 행 누르기 ──▶ /products/[productId]
    │                        ├─ 수정 버튼 ─▶ /products/[productId]/edit ── 저장 ──▶ 상세 (또는 목록)
    │                        └─ 삭제 버튼 ─▶ 확인 창 ──▶ /products
    └──── 등록 버튼 ─────▶ /products/new ── 저장 ──▶ /products
```

코드: `src/features/page-codegen` (생성기 · 메뉴 id `page`). 3단계 입력 모델과 화면 props 계산은 3 · 4단계가 같이 쓰므로 `src/entities/api/lib/screen` 에 있다 (`fromApi` · `call` · `saved` · `samples`).

## 입력

| 칸 | 내용 |
|---|---|
| ① 화면 고르기 | 첫 화면(목록 · 경로 값 없는 요약)을 고르면 이어질 상세(`analyzeScreen` 의 `detail`)와 같은 도메인의 등록(POST · 이름이 create · add …), 상세와 주소가 같은 수정 · 삭제를 찾아 채움 (`pageFromMain`). 바꾸거나 뺄 수 있고, 있는 것만으로도 됨 |
| ② 주소 · 제목 | 첫 화면 주소만 정하면 상세 `/[경로 값]` · 등록 `/new` · 수정 `/[경로 값]/edit` 가 따라옴. 처음 값은 API 주소에서(`baseOf`), 제목은 API 설명에서 |
| ③ 연결 | 행을 누르면 상세 페이지 / 레이어 팝업(`detailAs`), 등록한 뒤 목록으로 / 그대로, 수정한 뒤 상세로 / 목록으로(`afterEdit`), 3단계 화면 코드 함께 출력(`withScreens`) |
| ④ 목록 기능 | 검색 조건 + `ListControls`(3단계와 같은 부품): 탭 · 정렬 · 일괄 처리 · 페이지 번호 / 더 보기 / 없음. 쌓인 API 면 3단계 입력에도 저장(`saveScreen`), 예시는 이 페이지에만 |
| ⑤ 꾸밈 블록 | 페이지마다 3단계 화면의 위 · 아래에 넣고 · 옮기고 · 뺌 (`blocks`), 제목 옆 툴팁(`tips`) |

- 고르기 상자는 `candidates`(`lib/plan.ts`): 짝이 맞는 것은 "추천" 과 이유로 맨 위, 놓을 수 없는 것은 이유와 함께 꺼서 맨 뒤. 고를 것이 없으면 상자째 끈다.
- 설정 하나로 풀리는 것은 그 자리의 버튼으로 켠다: "처음부터 열기" · "검색 조건"(`slotFix`), 행 → 상세(`linkTo`).

- 화면은 3단계에 저장된 입력(`component:input` · `component:drafts`)을 따라간다 (`screenInputOf`). 없으면 3단계에서 가져올 때와 같은 기본 모양.
- 단계 줄로 들고 온 API 가 상세 · 등록이면 짝이 되는 목록부터 묶음을 만든다 (`pageFromAny`).
- 놓을 수 없는 화면은 이유를 보인다 (`lib/plan.ts` `slotReason`): 경로 값이 두 개, 경로 값이 없는 수정 · 삭제, 입력칸이 있는 삭제(사유 등), 검색을 끈 필수 조건, `enabledBy`, "처음부터 열기" 가 꺼진 등록 화면. 목록의 행이 다른 상세로 이어지면 출력이 막힌다 (`linkState`).

## 수정 · 삭제

- 화면은 3단계 것을 그대로 놓는다: 수정 = 지금 값을 채운 입력 화면(`source`), 삭제 = 버튼 → 확인 창. 4단계는 주소의 값을 넘기고 끝난 뒤 갈 곳(`onSuccess`)만 정한다.
- **놓이는 곳**: 수정 버튼은 상세 제목 줄(팝업이면 팝업 아래), 삭제 버튼도 같은 곳. 상세가 없으면 목록의 행 → 수정 페이지로 바로 가고 삭제는 수정 페이지에. 삭제는 페이지가 따로 없다.
- **버튼 조건이 있으면**(3단계 `rules`): 버튼이 제목 줄 · 팝업 아래 대신 상세 내용 위에 놓인다(상태는 상세를 불러온 뒤에 알 수 있어서). `renderActions` 로 받은 이유가 있으면 끄고 글을 보이거나 숨긴다. 오류 안내의 "목록으로" 는 첫 화면이 있을 때만 (`onBack` — 팝업이면 닫기). 수정 페이지 주소로 바로 들어오는 것은 막지 못한다.
- **끝난 뒤**: 수정 → 상세(없으면 목록). 삭제 → 목록으로 `router.replace` (뒤로 가도 지운 상세가 나오지 않게), 첫 화면이 없으면 `router.back()`, 팝업이면 닫고 목록을 다시 조회(L1 · L2 는 페이지가 `invalidateQueries`, L3 부터는 1단계 무효화).
- **같은 항목인지 확인**(`pairReason`): 상세와 경로 앞부분이 같거나, 경로 값 이름이 같거나, 같은 도메인이면서 이름이 `id` 류일 때만. 아니면 엉뚱한 항목이 지워질 수 있어 출력을 막는다.
- 주소 값 이름은 상세의 것 하나로 (`[productId]` — Next.js 는 같은 자리에 다른 이름을 두지 못한다). 화면마다 이름 · 타입이 달라도(`id` 글자 ↔ `productId` 숫자) 바꿔 넘긴다.
- 무효화 경고(L3+): 수정에 목록 · 상세 조회가 빠졌을 때, 삭제에 목록이 빠졌을 때, 삭제가 지운 상세를 다시 조회할 때(404 재시도로 이동이 늦어짐).

## 꾸밈 블록 · 레이어 팝업

| 블록 | sharedUI | 적는 것 |
|---|---|---|
| 제목 | `Title` · `SubTitle` | 큰 글 · 작은 글 |
| 안내 상자 | `Notice` | 줄마다 한 항목 · 색 |
| 아코디언 | `Accordion` / `AccordionOne`(하나만 열기) | 항목(제목 · 내용) |
| 접는 상자 | `ToggleBox` | 제목 · 내용 · 처음부터 열기 |
| 슬라이더 | `SwiperSlider` | 슬라이드(제목 · 내용 · 이미지 · 이동 주소) · 자동 넘김. `swiper` 패키지 필요 |
| 툴팁 | `ToolTip` · `ToolTipTexts` | 제목 옆 물음표 |

- **UI 키트가 Tailwind 여도 블록 · 팝업은 sharedUI 를 가져온다** (기본 태그로 대신하지 않는다). 생성은 `lib/blocks.ts`, 종류 표는 `model/blocks.ts`. 부품을 더하면 `SHARED_UI_PARTS` 와 `sharedModules.ts` 에도 더한다.
- 목록 내용은 상수로 — L1 · L2 는 페이지 파일 안, L3 부터 `{페이지}.content.ts`.
- 팝업 상세 지연 로딩(`lazyDetail`): 상세를 `next/dynamic` 으로 가져와 팝업을 처음 열 때 코드를 받는다. 상세를 따로 페이지로 두면 Next.js 가 이미 나눠 주므로 쓰지 않는다.
- 레이어 팝업: 고른 행의 값이 있을 때만 상세 화면을 그린다. 상세 라우트 · 경로 상수 · `parse…` 는 만들지 않는다. 주소가 없어 새로 고침하면 닫히고 공유할 수 없다. 상세의 블록 · 툴팁은 팝업 안에 들어간다. 높이는 화면의 80%(최대 560px)까지, 제목 · 닫기는 위에 고정하고 본문만 스크롤.
- 화면 코드 함께 출력은 feature 끼리 가져올 수 없어 `widgets/screen-preview` 의 `withScreenFiles` 를 `app/registry.ts` 에서 끼운다.

## 레벨

| 레벨 | 만들어지는 것 |
|---|---|
| L1 기본 | 라우트 파일 하나에 모두 (`'use client'` · `useParams` · `useRouter`) |
| L2 분리 | 얇은 라우트 파일 + 페이지 컴포넌트(제목 · 등록 · 목록으로) |
| L3 팀 표준 | + 경로 상수 `{주소}.routes.ts` (주소 글자를 한 곳에) · `metadata` 제목 |
| L4 타입 안전 | + 주소 값 해석 함수 `parse{값}` (글자 → 숫자 / % 표기 풀기, 잘못되면 `null` → 요청 없이 안내) |
| L5 고급 | + `error.tsx`(그리다 난 오류) · 주소 값 점검 `{주소}.routes.check.ts` |

레벨 · UI 키트는 3단계와 같아야 한다 (화면이 받는 props 모양이 레벨마다 다름). 3단계 레벨이 다르면 출력에 경고.

## 파일 위치

| 구조 | 라우트 파일 | 페이지 컴포넌트 | 경로 상수 |
|---|---|---|---|
| FSD | `app/products/page.tsx` | `src/pages/product-list/ui/ProductListPage.tsx` + `index.ts` | `src/shared/config/` |
| 도메인 폴더형 | `src/app/products/page.tsx` | `src/features/product/components/` | `src/config/` |
| 레이어형 | `src/app/products/page.tsx` | `src/components/product/` | `src/constants/` |
| 평면 | `app/products/page.tsx` | `ui/` | `config/` |

- 규칙은 `shared/config/structure.ts` 의 `page` · `pageSlice`.
- FSD 는 루트에 `pages/README.md` 를 함께 만든다. 이 폴더가 있어야 Next.js 가 `src/pages` 를 예전 방식 라우터로 읽지 않는다.
- 루트에 `pages/` 가 있으면 Next.js 가 `useParams` · `useSearchParams` · `usePathname` 의 타입에 `null` 을 더한다. 4단계와 2단계의 URL 검색 상태 코드는 두 경우 모두 통과하게 만든다.

## 만들지 않는 것

로딩 · 오류 · 빈 화면(3단계 화면이 그림), 전체 레이아웃 · 로그인 확인, `QueryClientProvider` · Redux `Provider`(앱에 하나뿐인 파일), 서버에서 미리 받기, 저장하지 않고 나갈 때 묻는 창.

## 미리 보기

`widgets/screen-preview` 의 `PagePreview` · `buildPagePreview`. 1 · 2 · 3단계 코드를 같은 레벨로 함께 만들어 라우트 파일을 주소에 맞춰 그린다. 흉내 라우터(`model/navigation.ts`)는 경로 이동 · 주소 값 · 뒤로 가기를 한다. 목 서버는 응답 예시만 돌려주므로 상세는 어느 행이든 같은 내용이고 등록 · 수정한 값은 다시 불러오면 보이지 않는다. 삭제한 항목은 목록에서 빠진다. API 테스트에서 저장한 요청 값은 화면마다 입력칸 · 처음 주소에 채운다 (`model/fillPage.ts`, 켜고 끄기 · 출력 코드는 그대로).

## 검증 — `npm run verify:page`

- 묶음 51개(예시 6 · 경우의 수 45) × 레벨 5 × 키트 × 구조 4 → 1,275개 조합을 1 · 2 · 3단계 코드와 함께 tsc. 계층 규칙 · 이어짐 · 추천 · 블록 · 팝업 · 주소 판단 등 34,444개 검사, L5 점검 파일 76개 실행.
- 실제 Next.js 확인(2026-12-28, 16.5.3, 저장소 밖 임시 프로젝트): FSD L5 · 도메인 폴더형 L4 를 `next build` 하고 브라우저로 목록 → 상세 → 등록 → 목록, 잘못된 주소, 뒤로 가기. 블록 조립 예시(슬라이더 · 아코디언 · 팝업 상세 · 탭)도 같은 두 구조로 빌드 · 조작. 수정 · 삭제는 네 가지(FSD L5 · L4, 도메인 L2 팝업, 레이어형 L1 상세 없음)로, 값이 실제로 바뀌는 API 서버를 붙여 저장 · 다시 열기 · 삭제 · 뒤로 가기 · 잘못된 주소까지 확인. 기간 조건 GET · JSON 본문 조회도 빌드 · 조작. 저장소 의존성에 `next` 가 없어 자동 검사에는 들어 있지 않다.

## 한계

- 꾸밈 블록은 직접 적은 내용만 그린다. API 응답과 잇기, 내용 탭 · 바텀시트 · 그래프는 아직 없다.
- sharedUI 아코디언 · 접는 상자의 머리는 `div` 라 키보드로 열 수 없다 (공통 컴포넌트의 지금 모양).
- 2단계는 폼마다 `app/store.ts` 를 따로 만든다. 검색 조건과 등록 · 수정 폼이 모두 createSlice 면 사용자가 한 store 에 합쳐야 한다 (경고로 알림).
- "목록으로" 버튼은 조건 없는 목록으로 간다. 조건을 지키려면 뒤로 가기 (화면 상태 "useQuery" 의 URL 조건).
- 경로 파라미터 이름이 `params` 면 1단계 L4+ 코드가 이름이 겹쳐 타입 오류가 난다 (4단계 이전부터).
