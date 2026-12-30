---
name: dev-generator
description: 개발 자동화 프레임(dev-generator) 저장소에서 기능을 고치거나 추가할 때 쓰는 작업 가이드. 명령어, 구조, 생성 규칙 수정 절차, 검증, 공개 저장소 규칙, 작업 후 문서 갱신까지. 이 저장소의 코드(src/, scripts/)를 건드리는 모든 작업 전에 읽는다.
---

# dev-generator 작업 가이드

폐쇄망용 규칙 기반 코드 생성기. API → 타입 · 함수 · React Query 훅(L1~L5), Swagger 연결(게이트), 생성 코드 실행 테스트.
상세 문서는 `docs/` — 작업 영역의 문서를 먼저 읽는다.

| 영역 | 문서 |
|---|---|
| 전체 구조 · 메뉴 · 저장 키 · 빌드 · 다크모드 | `docs/architecture.md` |
| FSD 계층 규칙 · 폴더 | `docs/architecture.md` (폴더 절) |
| API 생성 규칙 (`src/features/api-codegen`, `src/entities/api`) | `docs/api-generator.md` |
| 상태 · 폼 생성 규칙 (`src/features/form-codegen`) | `docs/form-generator.md` |
| UI 컴포넌트 생성 규칙 (`src/features/component-codegen`, 분석기 `src/entities/api/lib/uiPlan.ts`) | `docs/component-generator.md` |
| 모듈 조립 생성 규칙 (`src/features/module-codegen`) | `docs/module-generator.md` |
| 페이지 조립 생성 규칙 (`src/features/page-codegen`, 화면 props 계산 `src/entities/api/lib/screen`) | `docs/page-generator.md` |
| 목 데이터 · 테스트 생성 규칙 (`src/features/mock-codegen`) | `docs/mock-test-generator.md` |
| Swagger 변환 · 게이트 (`src/features/swagger-import`, `src/pages/swagger`, `scripts/gate.mjs`) | `docs/swagger-gate.md` |
| 검증 · API 테스트 (`scripts/verify*.mjs`, `src/features/api-test`, `src/pages/api-test`) | `docs/testing.md` |
| 정해진 방향 · 제약 | `docs/decisions.md` |

## 명령

```bash
npm run build      # tsc -b + vite build → dist/index.html (dist 는 커밋한다)
npm run verify     # FSD 규칙 → 주소 해석 → 생성 → tsc → 목 서버 실행 검사 → 사용 설명서 대조(⚠ 경고만)
npm run verify:guide  # 사용 설명서 ↔ 화면 · 코드 대조 (실패로) — 설명서를 고친 뒤 · 화면 이름 · 예시 · 숫자를 바꾼 뒤
npm run check:fsd  # FSD 의존 규칙만 검사
npm run verify -- --openapi <문서.json> [--unwrap data] [--singles]   # 실제 Swagger 전체 검사
npm run gate       # 빌드 후 게이트 (http://127.0.0.1:5180) — pregate 가 build 를 먼저 실행
npm run dev        # 빌드 후 vite 개발 서버 (127.0.0.1:5181 고정, gate(5180) 와 동시 실행 가능) — 게이트 중계도 붙어 있어 프레임 개발은 이걸로 (바로 반영 + 실제 서버). 실사용은 gate
npm run storybook  # shared/ui 컴포넌트 스토리 (127.0.0.1:5182) — 스토리는 컴포넌트 폴더의 storybook/X.stories.tsx, 컴포넌트를 더하거나 속성을 바꾸면 같이 고친다
npm run icons      # public/icons 아이콘 다시 그리기
npm run guide:shots  # 사용 설명서 이미지 다시 찍기 — 사용자가 설명서 갱신을 요청할 때만 (평소엔 changelog 에 "설명서 반영 대기" 기록) — public/guide
npm run docs:practice  # 실습 장(src/pages/practice/code)의 API 코드 다시 만들기 (생성 규칙을 바꿨을 때, verify 가 확인)
npm run check:practice # 실습 7단계 브라우저 점검 (build 뒤, 약 35초)
npm run check:panes    # 좌우 두 칸 스크롤 브라우저 점검 (build 뒤, 약 30초)
npm run docs:patterns  # API 코드 패턴 가이드 → docs/api-patterns.md (생성 규칙 · 가이드 내용을 바꿨을 때, verify 가 확인)
```

환경: Windows + Git Bash. `python` 없음 — 파일 일괄 수정은 Node 스크립트(임시 폴더)나 Edit 도구로.

## 요청 검토 (모든 작업의 첫 단계)

사용자가 요청해도 그대로 따르기 전에, 이 도구에 필요하고 알맞은지 **코드 · 실제 동작으로 확인**한다 (짐작으로 반대하지 않는다).

| 살펴볼 것 | 불필요 · 부적합의 예 |
|---|---|
| 이미 있는가 | 같은 기능 · 안내가 다른 화면 · 공통 요소 · 생성 코드에 있음 |
| 이 도구가 할 일인가 | 프로젝트 쪽(공통 `apiClient` 등)이 이미 처리함, 서버만 아는 규칙 |
| 규칙으로 만들 수 있는가 | 업무마다 달라 짐작해야 함, 한 API 에만 맞음 (업무 전용 코드) |
| 생성 코드 · 다른 단계에 해가 없는가 | 테스트 값이 출력 코드에 섞임, 단계 · 레벨 · 폴더 구조마다 모양이 달라짐 |
| 정해진 방향과 맞는가 | `docs/decisions.md` 의 결정 · "하지 않기로 한 것", 공개 저장소 · 폐쇄망 제약 |
| 들인 만큼 쓰이는가 | 드문 경우 하나 때문에 생성 규칙을 크게 바꿈 |

진행 방법:

1. **알맞음** → 되묻지 않고 바로 진행.
2. **일부만 알맞음** → 할 것 · 뺄 것 · 이유를 짧게 알리고, 알맞은 부분은 바로 진행. 뺀 것은 결과 보고에 다시 적는다.
3. **불필요 · 부적합** → 이유와 **진행 조건**(줄인 범위 · 대안 · 먼저 확인할 것)을 추천안과 함께 제시한다. 조건이 요청의 뜻을 바꾸지 않고 되돌리기 쉬우면 그 조건으로 진행하고, 뜻이 바뀌거나 큰 작업 · 되돌리기 어려운 작업이면 답을 받고 진행.
4. 사용자가 이유를 듣고도 원하면 그대로 한다. 단 공개 저장소 · 보안 규칙은 예외 없음.
5. 앞서 한 제안이 과했거나 틀렸으면 먼저 바로잡는다. 하지 않기로 한 것은 `docs/decisions.md` 나 changelog 에 이유와 함께 남긴다.

## 반드시 지킬 것

1. **공개 저장소** — 사내 주소 · 회사명 · 업무 전용 코드 · 사내 도메인 예시를 코드 · 주석 · 문서 · 테스트 픽스처에 넣지 않는다. 예시는 상품 · 주문, 주소는 `example.com`. 커밋 전에 diff 와 `dist/index.html` 을 검색해 확인한다.
2. **push 는 사용자 승인 후에만**, `main` 만. 로컬 백업 브랜치는 절대 push 하지 않는다.
3. **UI 는 `@/shared/ui`** 로 만든다 — 범용은 `src/shared/ui/sharedUI/`, 이 도구 전용(API 표시 · 화면 틀 · 크기 맞춤 래퍼 · 색 규칙 `tone.ts`)은 `src/shared/ui/kit/`. sharedUI 는 kit 을 가져오지 않는다. 표는 `plain-table` 클래스. 화면 이동만 하는 버튼은 `Button onClick` 대신 sharedUI `ButtonLink` `tag="a"`(보조 버튼 모양은 `ToolLink`) + `menuHref`. 스크롤 영역(`overflow-auto` · `overflow-y-auto` 등)에는 `scrollbar-thin` 을 함께 붙인다.
4. **공통 요소 먼저 · 중복 금지**: 새 UI · 레이아웃 · 훅 · 쿼리 · 상수를 만들기 전에 `@/shared/ui`(sharedUI · kit) · `@/shared/lib` · `@/shared/config` · `@/shared/api` · 슬라이스 공개 API 를 먼저 찾아 같은 기능 · 형태면 그대로 쓴다. 없으면 공통 자리(FSD 상 가장 낮은 알맞은 계층)에 만들어 여러 곳이 같이 쓰게 한다. 목록: `docs/architecture.md` 의 "공통 요소" 절.
   - 공통 UI 의 크기 · 색 · 상태는 `cva` 변형(`iconButtonVariants` · `pillVariants` · `sectionVariants` · `noticeVariants` · `segmentTabVariants` · `inputVariants`)으로 — 새 모양은 변형을 더한다. 아이콘은 `sharedUI/Icon/Icon.tsx` 의 `ICON` 에 path 를 더해 `Icon` · `IconButton` 으로.
   - 모바일 = md(768px) 미만: 너비로 나누는 클래스는 `md:`, JS 는 `MOBILE_QUERY`. `sm:` 은 sharedUI 크기 되돌리기에만.
5. **FSD 구조**: app › pages › widgets › features › entities › shared. 아래 계층만 import, 같은 계층 다른 슬라이스 금지, 다른 슬라이스는 공개 API(`@/entities/api`)로만, 자기 슬라이스 안은 상대경로. 새 파일은 알맞은 슬라이스의 `ui/` · `model/` · `lib/` 에 두고 필요한 것만 `index.ts` 로 내보낸다.
6. **다크모드**: 새 색은 Tailwind 클래스(임의 색 `text-[#…]` 포함)로 쓰면 PostCSS 가 `.dark` 버전을 만든다. 인라인 style 색은 자동 변환되지 않는다. 화면을 바꾸면 라이트 · 다크 둘 다 확인하고, **사용 설명서**(`src/pages/guide/model/content.ts`) 설명과 이미지(`npm run guide:shots`)도 맞춘다.
7. **생성 규칙을 바꾸면 `npm run verify`**. 새 경우는 예시(`API_SAMPLES`)나 `scripts/verify.mjs` 케이스로 추가하고, 고치기 전 코드에서 새 검사가 실패하는지도 확인한다.
8. 화면 · 문서 · 커밋 메시지는 **한국어**. 커밋 메시지는 제목 + `-` 항목.
9. 사내 Swagger 로 검사할 때는 문서를 임시 폴더에 받고 `--openapi` 로만 쓴다 (사내 문서 없이 해 볼 땐 공개 예시 DummyJSON · FakeRESTApi · Petstore v2 — `pages/swagger/model/publicSwaggers.ts`). 실제 계정 로그인(fake-login 등)은 사용자가 직접 한다.

## 자주 하는 작업

- **팀용 패턴 가이드**: `src/pages/api-patterns/model/content.ts` (예제는 `examples.ts` 의 `gen()` 으로 생성기 결과) → `npm run docs:patterns`.
- **실습 장**: `src/pages/practice/code/` 의 파일이 곧 화면이자 보여 주는 코드 (`?raw`). api · model · queries 는 생성 결과라 손대지 않는다 → `npm run docs:practice`.
- **생성 코드 모양 변경**: `src/features/api-codegen/lib/` 의 `api/` · `query/` · `genTypes.ts` · `src/entities/api/lib/printType.ts` → verify → `.verify-out/index.txt` 로 실패 케이스 위치 확인 (`--print` 로 코드 보기).
- **입력 화면 변경**: `src/features/api-codegen/ui/sections/` (단계 ①~⑦), 상태 · 동작은 `model/useApiForm.ts`, "URL 분석" 규칙은 `model/analyze.ts`.
- **Swagger 변환 규칙**: `src/features/swagger-import/lib/` (`readDoc` · `schema` · `convert`) → `scripts/fixtures/openapi-sample.json` 에 경우 추가 → verify.
- **API 테스트 실행기**: `src/features/api-test/` (`model/runTest` · `model/env` · `lib/loader` · `lib/classify` · `lib/checkType`), 실사용 화면 코드 `lib/usage/` · 미리보기 `model/usagePreview`, 화면 `src/pages/api-test/` (`model/useApiTester` · `ui/ApiTestPage`).
- **새 메뉴 페이지**: `src/pages/<이름>/` (ui + index.ts) → `src/shared/config/menu.ts` (`page`) + `src/app/App.tsx` 분기. 페이지 간 이동만 하는 버튼은 **링크**: sharedUI `ButtonLink` `tag="a"` (보조 버튼 모양은 `ToolLink`) + `href={menuHref('<메뉴 id>')}` — `Button onClick` 으로 이동하지 않는다. 저장 · 변환 등 다른 일을 하고 이동할 때만 버튼 + `dev-generator:navigate` 이벤트.
- **새 생성 단계**: `add-generator` 스킬.

## 브라우저로 확인

헤드리스 Chrome(CDP) 일회성 스크립트를 임시 폴더에 만들어 `dist/index.html`(file://) 또는 게이트 주소를 연다. React 입력은 네이티브 setter + `input` 이벤트, 클릭은 실제 마우스 이벤트(`Input.dispatchMouseEvent`)로 — JS `click()` 은 가려진 버튼 문제를 숨긴다. 콘솔 오류 0 확인. 자세한 내용 `docs/testing.md`.

## 마무리

1. `npm run build` · `npm run verify` 통과 (FSD 규칙 포함)
2. 공개 저장소 점검 (사내 문자열 검색)
3. **`update-docs` 스킬로 문서 갱신** (changelog · 해당 문서 · 문서 기준 커밋)
4. 커밋 (로컬) → 사용자에게 결과 보고 + push 여부 질문
