# 모듈 조립 생성기

메뉴 › 사이트 만들기 › **모듈 조립** (`src/features/module-codegen`). 페이지 여러 개와 공통 틀을 한 번에 만든다. 전체 설계는 [module-plan.md](module-plan.md), 여기는 만들어진 것만 적는다.

## 입력

입력 하나 = 사이트 하나 (`ModuleInput { frame, pages, apis }`, `model/types.ts`).

| 자리 | 내용 |
|---|---|
| `pages` | 주소 · 제목 · 영역(격자) · 로그인 필요 · 이 페이지에서 끌 틀(`hide`) |
| `frame` | 사이트 이름 · 메뉴(두 단계) · 헤더 · 푸터 · 옆 메뉴 · 하단 메뉴(모바일 · PC) · 이동 경로 · 맨 위로 · 띠 공지 · React Query 준비 |
| `apis` | 모듈이 가리키는 API (키 = `apiItemKey`) — 한 번만 둔다 |

페이지를 지우면 그 페이지로 가던 메뉴 · 링크 · 버튼도 함께 정리한다 (`model/edit.ts` `removePage`).

## 만드는 파일

| 파일 | 내용 |
|---|---|
| `app/(site)/layout.tsx` | 공통 틀을 묶는 곳 — 프로젝트의 `app/layout.tsx` 는 건드리지 않는다. 주소에는 `(site)` 가 나타나지 않는다 |
| `app/(site)/…/page.tsx` | 페이지 라우트. L2 부터 얇은 파일 + 페이지 컴포넌트 |
| `site.menu.ts` | 메뉴 · 페이지 자료와 판단 함수(`pageOf` · `isHidden` · `isUnder` · `trailOf`) — 헤더 · 햄버거 · 옆 메뉴 · 이동 경로 · 푸터가 같이 읽는다 |
| `site.routes.ts` (L3+) | 주소 상수 `SITE_ROUTES`, L4+ 는 주소 값 해석 `parseNumber` · `parseText` |
| `site.routes.check.ts` · `(site)/error.tsx` (L5) | 주소 점검 · 그리다 난 오류 |
| `site-frame` 슬라이스 | `SiteHeader`(햄버거 포함) · `SiteFooter` · `SiteLnb` · `SiteBottomMenu` · `SiteCrumb` · `SiteTopButton` · `SiteStrip` · `SiteLoginGate` · `SiteProviders` — 켠 것만 |
| `useHideOnScroll.ts` | 스크롤 숨김 (헤더 · 하단 메뉴 공통) |

## 레이아웃 격자

가로 12칸 × 세로 줄(최소 4rem). 페이지에 **영역**을 마우스로 그리고, 영역 안에 모듈 · 꾸밈 블록을 끌어다 놓는다. 영역 안쪽 격자의 칸 수는 영역 너비와 같다.

- 계산은 `lib/grid.ts`(겹침 · 되돌리기) · `lib/canvas.ts`(끌기 → 바뀐 페이지). 화면(`ui/Canvas.tsx`)은 결과만 그린다 — 검사는 화면 없이 돈다.
- 그리기 · 옮기기 · 양방향 크기 조절 · 복사 · 지우기 · 되돌리기 / 다시 하기. 겹치는 자리에는 놓이지 않고 이유가 뜬다. 끄는 중 Esc 는 취소. 키보드로도 옮기고 크기를 바꾼다.
- 되돌리기: 격자 조작은 하나씩, 글 입력은 0.7초 안의 것을 한 번으로 묶는다.
- 반응형: 모바일(768px 미만)은 한 줄로 쌓고 순서 · 숨김을 따로 정한다. 3칸 이하 좁은 영역에 모듈이 있으면 태블릿에서도 쌓고 1024px 부터 격자.
- 자리 클래스(`md:col-start-*` 등)는 조합이 많아 `tailwind.config.ts` 의 safelist 로 앱 CSS 에 넣는다 (미리 보기용).
- 꾸밈 블록 두 종류를 더했다: `media`(글과 이미지) · `empty`(빈 상자). 4단계 페이지에서도 쓸 수 있다.

## 공통 틀의 동작

- **스크롤 숨김**: 맨 위 80px 안과 맨 끝에서는 늘 보임, 8px 보다 적게 움직인 것은 무시, 키보드 초점이 안에 있으면 숨기지 않음. 숨은 동안은 `invisible` 이라 초점이 들어가지 않는다.
- **햄버거 메뉴**: `<dialog>` + `showModal` — Esc · 초점 가둠은 브라우저가 한다. 뒤 화면 스크롤 잠금, 바깥 누르기 · 페이지 이동으로 닫힘. 초점은 먼저 `close()` 한 뒤에 돌려준다 (열린 동안 뒤 화면은 초점을 받지 못함).
- **하단 메뉴**: 모바일은 너비 전체, 768px 이상은 가운데 아래에 뜬 막대. 높이만큼 빈자리를 두어 마지막 내용이 가리지 않는다. 모바일에서 입력칸을 쓰는 동안 치운다.
- **옆 메뉴**: 1024px 이상은 세로, 그 아래는 가로로 넘기는 탭. 메뉴 글자가 많으면 헤더도 1024px 부터 펼친다.
- **로그인 필요**: 표시만 한다. `SiteLoginGate` 의 `useLoggedIn` 을 프로젝트의 로그인 상태로 바꿔야 한다.

## 미리 보기

`widgets/screen-preview` 의 `ModulePreview` 가 이 앱을 iframe 에 한 번 더 열고(`#/__module-preview`) 그 안에 그린다. 스크롤 · 화면 너비 · 고정 위치가 진짜로 동작한다. 너비 1280 · 768 · 390 을 고르며, 패널보다 넓으면 줄여 보인다.
받은 코드를 실행하므로 **이 앱이 연 창에서 온 메시지만** 받는다 (`model/frameMessage.ts` `isTrusted`). 주소를 직접 열면 평소 앱이 뜬다.

## 검증

- `npm run verify:module` — 격자 계산 · 입력 검사 · 사이트 × 레벨 5 × 키트 2 × 구조 4 를 tsc · 쓰지 않는 import · FSD 계층 · 주소 점검 실행.
- `npm run check:module` (빌드 뒤) — 헤드리스 Chrome 으로 너비별 넘침 · 스크롤 숨김 · 햄버거 메뉴 · 누르는 곳 44px · 콘솔 오류. `--shots 폴더` 로 화면을 남긴다.
