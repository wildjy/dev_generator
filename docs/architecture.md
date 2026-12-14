# 구조

## 한눈에

```
브라우저 (dist/index.html 한 파일, file:// 또는 게이트 http://127.0.0.1:5180)
 ├─ app/App ── 헤더(메뉴 · 다크모드) · 페이지 전환
 │   ├─ pages/generator ── 생성기 하나의 작업 화면 (입력 폼 | 출력 패널)
 │   │    └─ app/registry (GENERATORS) ── features/api-codegen 생성기 (지금은 하나)
 │   ├─ pages/swagger ── Swagger 연결 (메뉴 › 연결)
 │   └─ pages/api-test ── API 테스트 (메뉴 › 검증)
 └─ localStorage (키 접두어 dev-generator:)

scripts/
 ├─ check-fsd.mjs ── FSD 의존 규칙 검사 (verify 첫 단계)
 ├─ verify.mjs + verify-runtime.mjs ── 생성 코드 검증 (Node)
 ├─ gate.mjs ── 로컬 중계 서버 (Node, 의존성 없음)
 ├─ dark-mode.cjs ── 다크모드 PostCSS 플러그인
 └─ draw-icons.mjs ── 로컬 아이콘 SVG 생성
```

- **기술 스택**: Vite 7 · React 19 · TypeScript 5.9 · Tailwind 3.4 · `vite-plugin-singlefile`.
- **생성 코드의 대상**: `ky` 1.14.3 · `@tanstack/react-query` 5.90.20 (실행 검사도 이 버전으로 돌린다).
- **UI**: `src/shared/ui/sharedUI` 공통 컴포넌트를 래퍼 `src/shared/ui/kit.tsx` 로 감싸 `@/shared/ui` 로 쓴다 (`ToolButton`, `PrimaryButton`, `ChipGroup`, `SelectBox`, `Input`, `TextArea`, `Field`, `Section`, `Notice`, `Modal`, `StatusBadge`, `MethodPill`, `InBadge`).

## 폴더 (FSD · Feature-Sliced Design)

```
src/                         # FSD — 위 계층만 아래 계층을 가져온다 (app › pages › widgets › features › entities › shared)
├─ app/                      # 진입 · 전역 설정
│  ├─ main.tsx               # React 시작, 전역 CSS
│  ├─ App.tsx                # 헤더(메뉴 · 다크모드) · 메뉴 상태 · 페이지 전환
│  ├─ registry.ts            # GENERATORS — 생성기 플러그인 등록
│  └─ styles/                # globals.css(폰트 · 기본), index.css(전역 · 다크 보정 · .plain-table · .param-grid)
├─ pages/                    # 메뉴 하나 = 페이지 하나
│  ├─ generator/             # GeneratorPage — 생성기 작업 화면 (툴바 · 입력 · 출력 · 쌓기 · 프리셋 · 설정 팝업)
│  ├─ swagger/               # SwaggerPage — Swagger 연결 (메뉴 › 연결) → swagger-gate.md
│  ├─ api-test/              # ApiTestPage — API 테스트 (메뉴 › 검증) → testing.md
│  └─ planned/               # PlannedPage — "준비 중" 단계
├─ widgets/                  # 여러 페이지가 쓰는 큰 화면 조각
│  ├─ output-panel/          # OutputPanel — 레벨 탭 · 파일 탭 · 복사/저장 · 쌓기 목록
│  ├─ app-menu/              # MenuDrawer — 우측 메뉴
│  └─ icon-gallery/          # IconGallery — 로컬 아이콘 목록 팝업
├─ features/                 # 사용자 기능
│  ├─ api-codegen/           # API → 타입 · 함수 · 훅 생성 (ui/ApiForm · model/analyze · model/generator · lib/gen*) → api-generator.md
│  ├─ api-test/              # 생성 코드 브라우저 실행기 (model/runtime)
│  └─ swagger-import/        # OpenAPI → ApiInput 변환 (lib/openapi)
├─ entities/
│  └─ api/                   # API 정의(ApiInput) · 생성용 명세(Spec) · 주소 해석 · 이름 규칙 · 타입 추론/출력
└─ shared/                   # 업무 무관 공통
   ├─ ui/                    # kit.tsx(sharedUI 래퍼 · 색 규칙) · CodeBlock · sharedUI/(공통 UI 원본)
   ├─ api/gate.ts            # 게이트 연결 (hasGate · gateFetch · gateStatus · gateSetCookie)
   ├─ lib/                   # io.ts(클립보드 · 파일 · localStorage) · generator.ts(Generator 규격) · next-link.tsx(shim)
   └─ config/                # menu.ts(메뉴 구성) · icons.ts(아이콘 목록, npm run icons 가 생성)
```

### 의존 규칙 (`npm run check:fsd`, `npm run verify` 첫 단계)

| 규칙 | 예 |
|---|---|
| 아래 계층만 가져온다 | `pages` → `features` (O) / `entities` → `features` (X) |
| 같은 계층의 다른 슬라이스는 가져오지 않는다 | `features/api-test` → `features/api-codegen` (X) — 둘 다 쓰는 일은 `pages` 에서 조립 |
| 다른 슬라이스는 **공개 API**(`index.ts`)로만 | `@/entities/api` (O) / `@/entities/api/lib/naming` (X) |
| 자기 슬라이스 안은 상대경로 | `features/api-codegen/ui/ApiForm.tsx` → `../model/analyze` |
| `shared` 는 세그먼트(ui · api · lib · config) 파일을 바로 가져와도 된다 | `@/shared/lib/io`, `@/shared/ui` |

- 슬라이스 안 세그먼트: `ui/`(화면) · `model/`(상태 · 규칙 · 타입) · `lib/`(순수 함수) · `index.ts`(공개 API).
- `shared/ui/sharedUI` 는 가져온 공통 UI 원본이라 검사에서 뺀다. 직접 쓸 때는 `@/shared/ui/sharedUI/…`.
- `scripts/verify.mjs` 는 화면 없이 생성 규칙만 묶기 위해 슬라이스 index 대신 `features/api-codegen/lib/generate` 등을 직접 가리킨다 (Node 검증용 예외).

## 메뉴와 페이지

`src/shared/config/menu.ts` 의 `MENU` 가 그룹 → 항목 순서를 정한다. 항목 종류:

| 필드 | 의미 | 예 |
|---|---|---|
| `generatorId` | `app/registry.ts` 의 생성기를 `GeneratorPage` 로 연다 | `api-query` |
| `page` | 전용 페이지 | `'swagger'`, `'api-test'` |
| `tool` | 헤더 도구 (팝업) | `'icons'` |
| `status: 'planned'` | "준비 중" 페이지 | 상태 · 폼, UI 컴포넌트, 페이지 조립, 목 데이터 · 테스트 |

현재 그룹: **페이지 생성 단계**(1 API 연동 + 2~5 준비 중) · **연결**(Swagger 연결) · **검증**(API 테스트) · **도구**(아이콘 목록).

페이지 이동: `window.dispatchEvent(new CustomEvent('dev-generator:navigate', { detail: '<메뉴 id>' }))`. 출력 패널의 "실행 테스트 ▶", Swagger 페이지의 "쌓고 API 연동으로 ▶" 가 이 이벤트를 쓴다. 페이지는 `key` 로 매번 새로 마운트되어 localStorage 를 다시 읽는다.

## Generator 플러그인 규격 (`shared/lib/generator.ts`)

```ts
interface Generator<Input, Settings> {
  id; name; description;
  defaultInput(); defaultSettings();
  Form;          // 입력 패널 (value, onChange, settings)
  SettingsForm;  // ⚙ 프로젝트 설정 팝업
  levels: Record<Level, { title; summary }>;
  generate(input, settings, level): { files: OutputFile[]; warnings: string[] };
  validate(input): string[];
  samples: { name; input() }[];      // "예시 불러오기"
  // 선택: 쌓기
  generateMany?(inputs, settings, level);
  itemKey?(input); itemLabel?(input);
}
```

`GeneratorPage`(`pages/generator`) 가 해 주는 것: 입력 · 설정 · 레벨 저장, 프리셋(내 프리셋 · 현재 입력 저장), 가져오기/내보내기, 초기화, Ctrl+Enter 출력, 쌓기 목록(`generateMany` 가 있으면 출력할 때마다 목록에 추가 · 같은 `itemKey` 는 갱신).

## 브라우저 저장 키 (`localStorage`, 접두어 `dev-generator:`)

| 키 | 내용 |
|---|---|
| `menu` | 마지막으로 연 메뉴 id |
| `theme` | `light` / `dark` |
| `api-query:input` / `:settings` / `:level` / `:presets` / `:stack` | API 연동 생성기 상태 (쌓기 목록 = `ApiInput[]`) |
| `swagger:profiles` | Swagger 연결 프로필 목록 |
| `swagger:current` | 선택된 프로필 id |
| `swagger:doc:<프로필 id>` | 불러온 OpenAPI 문서 원본 (새로고침해도 유지) |
| `swagger:base` | (선택) 변환 시 기본으로 깔 입력값 |
| `tester:level` / `:selected` / `:mode` / `:baseUrl` / `:headers` | API 테스트 페이지 상태 |

다른 페이지가 서로의 키를 읽고 쓴다: Swagger 페이지 → `api-query:stack`, `api-query:input`, `api-query:settings`(stripPrefix), `tester:baseUrl`. API 테스트 → `api-query:stack` · `:settings` · `:input` · `:level` 읽기.

## 빌드 · 배포

- `npm run build` = `tsc -b` + `vite build` → `dist/index.html` (JS · CSS 인라인, 약 950KB / gzip 267KB) + `dist/fonts` · `dist/icons`.
- 폐쇄망 PC 에는 `dist` 폴더만 복사해 `index.html` 을 더블클릭(`file://`)해도 동작한다. `dist/` 는 저장소에 커밋한다.
- `@/` 별칭 = `src/`, `next/link` 는 `src/shared/lib/next-link.tsx` 로 대체 (`vite.config.ts`, `tsconfig.json`).
- 번들 크기의 대부분은 API 테스트용 `sucrase`(TS → JS 변환) · `ky` · `query-core`.

## 다크모드

- 헤더 버튼이 `<html class="dark">` 를 토글하고 `theme` 에 저장.
- `scripts/dark-mode.cjs`(PostCSS)가 **모든 색상 규칙에 `.dark` 버전을 자동 생성**한다. sharedUI 를 고치지 않고 전체가 바뀐다.
  - 역할별 팔레트: page `#0d1117` · surface `#161b22` · inset `#1c2129` · raised `#262c36` · line `#2d333d` · text `#e6edf3` …
  - 무채색 배경은 밝기 구간별로 surface / inset / raised / strong, 글자는 text / textSub / textMuted / textFaint, 선은 line / lineStrong.
  - 유채색은 색상(hue)을 유지한 채 밝기만 바꾼다 (밝은 배경 → 어두운 톤, 어두운 글자 → 밝은 톤). 투명도 유지.
- 자동으로 안 되는 것(입력칸, 그라데이션, 스크롤바)은 `src/app/styles/index.css` 에서 `.dark` 로 직접 보정.
- 아이콘은 `public/icons/dark/` 에 다크용 SVG 가 따로 있다 (`npm run icons`).

## 색 규칙 (`src/shared/ui/kit.tsx`)

같은 뜻에는 화면 어디서나 같은 색을 쓴다. 새 화면도 아래 상수를 가져다 쓴다.

| 대상 | 색 | 상수 · 부품 |
|---|---|---|
| 메서드 | GET 초록 · POST 파랑 · PUT 주황 · PATCH 보라 · DELETE 빨강 | `METHOD_TONE`, `MethodPill` |
| 파라미터 위치 | path 보라 · query 청록 · body 주황 | `PARAM_TONE` (text · chip · bar · row), `InBadge` |
| 주소의 origin · 공통 prefix | 흐린 회색 (prefix 는 취소선 = 생성 코드에서 빠짐) | `features/api-codegen/ui/ApiForm.tsx` 의 `UrlAnatomy` |
| 섹션 | `Section tone` — blue · violet · teal · amber · green · gray · rose | 왼쪽 색 띠 + 번호 배지 + 옅은 머리말 배경 |

- 섹션 색 배정: API 연동 화면은 ①② 파랑 · ③ 회색 · ④ 보라 · ⑤ 청록(쿼리) / 장미(변경) · ⑥ 초록 · ⑦ 주황, API 테스트 · Swagger 연결 화면도 같은 계열로 맞춘다.
- **옅은 배경은 "원색 + 낮은 투명도"**(`bg-[#14b8a6]/[0.06]`)로 쓴다. 다크 변환이 투명도 있는 진한 색은 그대로 두므로 라이트에서는 옅게, 다크에서는 어두운 바탕 위 은은한 색으로 보인다. `#f3fbf9` 같은 아주 옅은 색은 밝기에 따라 무채색이 되거나 진한 색이 돼 결과가 일정하지 않다.
- 입력칸 글자색은 다크 입력칸 규칙(`app/styles/index.css`)이 덮어쓰므로, 파라미터 이름 칸은 `ptext-path|query|body` 클래스로 라이트 · 다크 색을 따로 준다.

## 전역 스타일 주의

sharedUI 의 전역 CSS 가 `table` / `th` / `td` 를 가운데 정렬 · 큰 글씨 · 테두리로 바꾼다. 도구 화면의 표는 `className="plain-table"` 을 붙여 되돌린다.
