# 구조

## 한눈에

```
브라우저 (dist/index.html 한 파일, file:// 또는 게이트 http://127.0.0.1:5180)
 ├─ App.tsx ── 헤더(메뉴 · 다크모드) · 페이지 전환
 │   ├─ GeneratorWorkspace ── 생성기 하나의 작업 화면 (입력 폼 | 출력 패널)
 │   │    └─ GENERATORS (registry) ── apiQuery 생성기 (지금은 하나)
 │   ├─ SwaggerPage ── Swagger 연결 (메뉴 › 연결)
 │   └─ ApiTester ── API 테스트 (메뉴 › 검증)
 └─ localStorage (키 접두어 dev-generator:)

scripts/
 ├─ verify.mjs + verify-runtime.mjs ── 생성 코드 검증 (Node)
 ├─ gate.mjs ── 로컬 중계 서버 (Node, 의존성 없음)
 ├─ dark-mode.cjs ── 다크모드 PostCSS 플러그인
 └─ draw-icons.mjs ── 로컬 아이콘 SVG 생성
```

- **기술 스택**: Vite 7 · React 19 · TypeScript 5.9 · Tailwind 3.4 · `vite-plugin-singlefile`.
- **생성 코드의 대상**: `ky` 1.14.3 · `@tanstack/react-query` 5.90.20 (실행 검사도 이 버전으로 돌린다).
- **UI**: `src/sharedUI` 공통 컴포넌트를 래퍼 `src/framework/ui.tsx` 로 감싸 쓴다 (`ToolButton`, `PrimaryButton`, `ChipGroup`, `SelectBox`, `Input`, `TextArea`, `Field`, `Section`, `Notice`, `Modal`, `StatusBadge`, `MethodPill`, `InBadge`).

## 폴더

```
src/
├─ App.tsx                 # 페이지 전환, GeneratorWorkspace (입력 · 쌓기 · 프리셋 · 설정 팝업)
├─ framework/
│  ├─ types.ts             # Generator 인터페이스 (플러그인 규격), Level, OutputFile
│  ├─ registry.ts          # GENERATORS 등록
│  ├─ menu.ts              # 우상단 메뉴 구성 (단계 · 연결 · 검증 · 도구)
│  ├─ OutputPanel.tsx      # 레벨 탭 · 파일 탭 · 복사/저장 · 쌓기 목록(StackBar)
│  ├─ CodeBlock.tsx        # 외부 의존성 없는 코드 하이라이터
│  ├─ ui.tsx               # sharedUI 래퍼
│  ├─ io.ts                # 클립보드 · 파일 저장/열기 · localStorage (load / loadRaw / save)
│  ├─ gate.ts              # 게이트 연결 (hasGate · gateFetch · gateStatus · gateSetCookie)
│  └─ iconList.ts          # 아이콘 이름 목록 (npm run icons 가 생성)
├─ generators/apiQuery/    # API 연동 생성기 → api-generator.md
├─ swagger/                # Swagger 연결 페이지 + OpenAPI 변환 → swagger-gate.md
├─ tester/                 # API 테스트 페이지 + 브라우저 실행기 → testing.md
├─ sharedUI/               # 공통 UI 컴포넌트 (사내 전용 부분은 대체)
├─ shims/next-link.tsx     # sharedUI 의 next/link → <a>
└─ styles.css              # 전역 스타일, 다크 수동 보정, .plain-table
```

## 메뉴와 페이지

`src/framework/menu.ts` 의 `MENU` 가 그룹 → 항목 순서를 정한다. 항목 종류:

| 필드 | 의미 | 예 |
|---|---|---|
| `generatorId` | registry 의 생성기를 `GeneratorWorkspace` 로 연다 | `api-query` |
| `page` | 전용 페이지 | `'swagger'`, `'api-test'` |
| `tool` | 헤더 도구 (팝업) | `'icons'` |
| `status: 'planned'` | "준비 중" 페이지 | 상태 · 폼, UI 컴포넌트, 페이지 조립, 목 데이터 · 테스트 |

현재 그룹: **페이지 생성 단계**(1 API 연동 + 2~5 준비 중) · **연결**(Swagger 연결) · **검증**(API 테스트) · **도구**(아이콘 목록).

페이지 이동: `window.dispatchEvent(new CustomEvent('dev-generator:navigate', { detail: '<메뉴 id>' }))`. 출력 패널의 "실행 테스트 ▶", Swagger 페이지의 "쌓고 API 연동으로 ▶" 가 이 이벤트를 쓴다. 페이지는 `key` 로 매번 새로 마운트되어 localStorage 를 다시 읽는다.

## Generator 플러그인 규격 (`framework/types.ts`)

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

`GeneratorWorkspace` 가 해 주는 것: 입력 · 설정 · 레벨 저장, 프리셋(내 프리셋 · 현재 입력 저장), 가져오기/내보내기, 초기화, Ctrl+Enter 출력, 쌓기 목록(`generateMany` 가 있으면 출력할 때마다 목록에 추가 · 같은 `itemKey` 는 갱신).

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

- `npm run build` = `tsc -b` + `vite build` → `dist/index.html` (JS · CSS 인라인, 약 900KB / gzip 250KB) + `dist/fonts` · `dist/icons`.
- 폐쇄망 PC 에는 `dist` 폴더만 복사해 `index.html` 을 더블클릭(`file://`)해도 동작한다. `dist/` 는 저장소에 커밋한다.
- `@/` 별칭 = `src/`, `next/link` 는 `src/shims/next-link.tsx` 로 대체 (`vite.config.ts`, `tsconfig.json`).
- 번들 크기의 대부분은 API 테스트용 `sucrase`(TS → JS 변환) · `ky` · `query-core`.

## 다크모드

- 헤더 버튼이 `<html class="dark">` 를 토글하고 `theme` 에 저장.
- `scripts/dark-mode.cjs`(PostCSS)가 **모든 색상 규칙에 `.dark` 버전을 자동 생성**한다. sharedUI 를 고치지 않고 전체가 바뀐다.
  - 역할별 팔레트: page `#0d1117` · surface `#161b22` · inset `#1c2129` · raised `#262c36` · line `#2d333d` · text `#e6edf3` …
  - 무채색 배경은 밝기 구간별로 surface / inset / raised / strong, 글자는 text / textSub / textMuted / textFaint, 선은 line / lineStrong.
  - 유채색은 색상(hue)을 유지한 채 밝기만 바꾼다 (밝은 배경 → 어두운 톤, 어두운 글자 → 밝은 톤). 투명도 유지.
- 자동으로 안 되는 것(입력칸, 그라데이션, 스크롤바)은 `src/styles.css` 에서 `.dark` 로 직접 보정.
- 아이콘은 `public/icons/dark/` 에 다크용 SVG 가 따로 있다 (`npm run icons`).

## 색 규칙 (`src/framework/ui.tsx`)

같은 뜻에는 화면 어디서나 같은 색을 쓴다. 새 화면도 아래 상수를 가져다 쓴다.

| 대상 | 색 | 상수 · 부품 |
|---|---|---|
| 메서드 | GET 초록 · POST 파랑 · PUT 주황 · PATCH 보라 · DELETE 빨강 | `METHOD_TONE`, `MethodPill` |
| 파라미터 위치 | path 보라 · query 청록 · body 주황 | `PARAM_TONE` (text · chip · bar · row), `InBadge` |
| 주소의 origin · 공통 prefix | 흐린 회색 (prefix 는 취소선 = 생성 코드에서 빠짐) | `Form.tsx` 의 `UrlAnatomy` |
| 섹션 | `Section tone` — blue · violet · teal · amber · green · gray · rose | 왼쪽 색 띠 + 번호 배지 + 옅은 머리말 배경 |

- 섹션 색 배정: API 연동 화면은 ①② 파랑 · ③ 회색 · ④ 보라 · ⑤ 청록(쿼리) / 장미(변경) · ⑥ 초록 · ⑦ 주황, API 테스트 · Swagger 연결 화면도 같은 계열로 맞춘다.
- **옅은 배경은 "원색 + 낮은 투명도"**(`bg-[#14b8a6]/[0.06]`)로 쓴다. 다크 변환이 투명도 있는 진한 색은 그대로 두므로 라이트에서는 옅게, 다크에서는 어두운 바탕 위 은은한 색으로 보인다. `#f3fbf9` 같은 아주 옅은 색은 밝기에 따라 무채색이 되거나 진한 색이 돼 결과가 일정하지 않다.
- 입력칸 글자색은 다크 입력칸 규칙(`styles.css`)이 덮어쓰므로, 파라미터 이름 칸은 `ptext-path|query|body` 클래스로 라이트 · 다크 색을 따로 준다.

## 전역 스타일 주의

sharedUI 의 전역 CSS 가 `table` / `th` / `td` 를 가운데 정렬 · 큰 글씨 · 테두리로 바꾼다. 도구 화면의 표는 `className="plain-table"` 을 붙여 되돌린다.
