# 페이지 조립 생성기 (4단계)

3단계 화면(목록 · 상세 · 등록)을 **주소에 놓고 서로 잇는다**. 화면 · 폼 · 훅은 다시 만들지 않는다. Next.js App Router 전용.

```
/products ── 행 누르기 ──▶ /products/[productId]
    └──── 등록 버튼 ─────▶ /products/new ── 저장 ──▶ /products
```

코드: `src/features/page-codegen` (생성기 · 메뉴 id `page`). 3단계 입력 모델과 화면 props 계산은 3 · 4단계가 같이 쓰므로 `src/entities/api/lib/screen` 에 있다 (`fromApi` · `call` · `saved` · `samples`).

## 입력

| 칸 | 내용 |
|---|---|
| ① 화면 고르기 | 첫 화면(목록 · 경로 값 없는 요약)을 고르면 이어질 상세(`analyzeScreen` 의 `detail`)와 같은 도메인의 등록(POST · 이름이 create · add …)을 찾아 채움 (`pageFromMain`). 바꾸거나 뺄 수 있고, 있는 것만으로도 됨 |
| ② 주소 · 제목 | 첫 화면 주소만 정하면 상세 `/[경로 값]` · 등록 `/new` 가 따라옴. 처음 값은 API 주소에서(`baseOf`), 제목은 API 설명에서 |
| ③ 연결 | 행 → 상세가 이어지는지 안내, 등록한 뒤 목록으로 / 그대로 |

- 화면은 3단계에 저장된 입력(`component:input` · `component:drafts`)을 따라간다 (`screenInputOf`). 없으면 3단계에서 가져올 때와 같은 기본 모양.
- 단계 줄로 들고 온 API 가 상세 · 등록이면 짝이 되는 목록부터 묶음을 만든다 (`pageFromAny`).
- 놓을 수 없는 화면은 이유를 보인다 (`lib/plan.ts` `slotReason`): 수정 · 삭제(어느 항목인지 필요), 경로 값이 두 개, 검색을 끈 필수 조건, `enabledBy`, "처음부터 열기" 가 꺼진 등록 화면. 목록의 행이 다른 상세로 이어지면 출력이 막힌다 (`linkState`).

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

로딩 · 오류 · 빈 화면(3단계 화면이 그림), 전체 레이아웃 · 로그인 확인, `QueryClientProvider` · Redux `Provider`(앱에 하나뿐인 파일), 서버에서 미리 받기, 수정 페이지 · 삭제.

## 미리 보기

`widgets/screen-preview` 의 `PagePreview` · `buildPagePreview`. 1 · 2 · 3단계 코드를 같은 레벨로 함께 만들어 라우트 파일을 주소에 맞춰 그린다. 흉내 라우터(`model/navigation.ts`)는 경로 이동 · 주소 값 · 뒤로 가기를 한다. 목 서버는 응답 예시만 돌려주므로 상세는 어느 행이든 같은 내용이고 등록한 항목이 목록에 더해지지 않는다.

## 검증 — `npm run verify:page`

- 묶음 18개(예시 4 · 경우의 수 14) × 레벨 5 × 키트 × 구조 4 → 450개 조합을 1 · 2 · 3단계 코드와 함께 tsc. 계층 규칙 · 이어짐 · 놓을 수 없는 이유 · 주소 판단 등 7,517개 검사, L5 점검 파일 28개 실행.
- 실제 Next.js 확인(2026-12-28, 16.5.3, 저장소 밖 임시 프로젝트): FSD L5 · 도메인 폴더형 L4 를 `next build` 하고 브라우저로 목록 → 상세 → 등록 → 목록, 잘못된 주소, 뒤로 가기. 저장소 의존성에 `next` 가 없어 자동 검사에는 들어 있지 않다.

## 한계

- 2단계는 폼마다 `app/store.ts` 를 따로 만든다. 검색 조건과 등록 폼이 모두 createSlice 면 사용자가 한 store 에 합쳐야 한다 (경고로 알림).
- "목록으로" 버튼은 조건 없는 목록으로 간다. 조건을 지키려면 뒤로 가기 (화면 상태 "useQuery" 의 URL 조건).
- 경로 파라미터 이름이 `params` 면 1단계 L4+ 코드가 이름이 겹쳐 타입 오류가 난다 (4단계 이전부터).
