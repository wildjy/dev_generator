# 구조

## 한눈에

```
브라우저 (dist/index.html 한 파일, file:// 또는 게이트 http://127.0.0.1:5180)
 ├─ app/App ── 헤더(제목 = API 연동으로 · 메뉴 · 다크모드) · 페이지 전환
 │   ├─ pages/generator ── 생성기 하나의 작업 화면 (입력 폼 | 출력 패널)
 │   │    └─ app/registry (GENERATORS) ── features/api-codegen 생성기 (지금은 하나)
 │   │         └─ app/ApiFormWithSwagger ── 입력 폼 ① 위에 widgets/swagger-api-picker 를 끼워 조립 (feature 끼리 import 금지라 app 에서)
 │   ├─ pages/guide ── 사용 설명서 (메뉴 › 안내, 헤더 "설명서") — 내용 model/content.ts, 이미지 public/guide
 │   ├─ pages/api-patterns ── API 코드 패턴 가이드 (메뉴 › 안내) — 내용 model/content.ts, 예제는 생성기 결과
 │   ├─ pages/practice ── 실습: 휴대폰 번호 관리 (메뉴 › 안내) — 실행하는 코드 code/, 내용 model/content.tsx
 │   ├─ pages/swagger ── Swagger 연결 (메뉴 › 연결)
 │   └─ pages/api-test ── API 테스트 (메뉴 › 검증)
 └─ localStorage (키 접두어 dev-generator:)

scripts/
 ├─ check-fsd.mjs ── FSD 의존 규칙 검사 (verify 첫 단계)
 ├─ verify.mjs + verify-runtime.mjs ── 생성 코드 검증 (Node)
 ├─ gate.mjs ── 로컬 중계 서버 (Node, 의존성 없음)
 ├─ dark-mode.cjs ── 다크모드 PostCSS 플러그인
 ├─ draw-icons.mjs ── 로컬 아이콘 SVG 생성
 ├─ guide-shots.mjs ── 사용 설명서 이미지 촬영 (npm run guide:shots)
 ├─ practice-code.mjs ── 실습 장의 API 코드 만들기 · 대조 (npm run docs:practice)
 ├─ check-practice-browser.mjs ── 실습 7단계를 브라우저로 눌러 보기 (npm run check:practice)
 ├─ check-panes-browser.mjs ── 좌우 두 칸 스크롤 점검 (npm run check:panes)
 └─ patterns-md.mjs ── 패턴 가이드 → docs/api-patterns.md (npm run docs:patterns)
```

- **기술 스택**: Vite 8 · React 19 · TypeScript 5.9 · Tailwind 3.4 · `vite-plugin-singlefile`.
- **생성 코드의 대상**: `ky` 1.14.3 · `@tanstack/react-query` 5.90.20 (실행 검사도 이 버전으로 돌린다).
- **UI**: 범용은 `src/shared/ui/sharedUI`, 이 도구 전용은 `src/shared/ui/kit/`, 화면은 둘을 함께 내보내는 `@/shared/ui` 로 쓴다 — 무엇이 어디 있는지는 아래 **공통 요소** 표 (`ToolButton`, `ToolLink`, `PrimaryButton`, `CopyButton`, `RowActions` · `RemoveButton`, `ChipGroup`, `SelectBox`, `ApiSelect`(`kit/ApiSelect.tsx`, API 고르기 공통 — `DropSelect` 위에 배지 · 메서드 · 경로, 상단 예시 드롭다운과 같은 형태: 닫힌 상자 한 줄 · 펼친 목록은 떠 있음. API 연동 Swagger 고르기 · 상태 · 폼 API 가져오기가 같이 씀. `Section` 은 안의 드롭다운이 열려 있는 동안 overflow-visible), `DropSelect`(sharedUI DropDown — 펼치면 고른 항목 위치로 스크롤, 긴 항목을 주소 + 밑에 작은 설명 두 줄로, 펼친 목록은 자리를 차지해 overflow-hidden 상자 안에서도 안 잘림, 좁으면 label 이 lead 다음 줄로 통째로, `float` 이면 띄움(모바일은 상자 넓이) — 툴바 예시 불러오기 `SamplePicker` — 지금 입력의 API 를 선택 상태로), `Input`, `TextArea`, `Field`, `Section`(머리는 격자 — 제목 | aside, 설명은 모바일에서 아래 한 줄 전체), `Notice`, `Modal`, `StatusBadge`, `MethodPill`, `InBadge`, `MarkBadge`).

## 폴더 (FSD · Feature-Sliced Design)

```
src/                         # FSD — 위 계층만 아래 계층을 가져온다 (app › pages › widgets › features › entities › shared)
├─ app/                      # 진입 · 전역 설정
│  ├─ main.tsx               # React 시작, 전역 CSS
│  ├─ App.tsx                # 헤더(제목 클릭 = API 연동 · 메뉴 · 다크모드) · 메뉴 상태 · 페이지 전환
│  ├─ registry.ts            # GENERATORS — 생성기 플러그인 등록
│  └─ styles/                # globals.css(폰트 · 기본), index.css(전역 · 다크 보정 · .plain-table · .param-grid)
├─ pages/                    # 메뉴 하나 = 페이지 하나
│  ├─ generator/             # GeneratorPage + model/useGeneratorWorkspace — 생성기 작업 화면 (툴바 · 입력 · 출력 · 쌓기 · 프리셋 · 설정 팝업)
│  ├─ swagger/               # SwaggerPage + model/useSwaggerConnect · lib/profile — Swagger 연결 (메뉴 › 연결) → swagger-gate.md
│  ├─ api-test/              # ApiTestPage + model/useApiTester · ui/ResultView — API 테스트 (메뉴 › 검증) → testing.md
│  └─ planned/               # PlannedPage — "준비 중" 단계
├─ widgets/                  # 여러 페이지가 쓰는 큰 화면 조각
│  ├─ output-panel/          # OutputPanel · StackBar(쌓기 목록 — 전체 · API 고르기 · 골라서 합치기 `pick`) · FileTree(생성 파일 폴더 트리 · 넣을 경로 · 접기) — 레벨 탭 · 이 API 코드만(작업 영역 focusResult) / 합친 파일(OutputFile.items 로 거름) · 복사/저장
│  ├─ app-menu/              # MenuDrawer — 우측 메뉴
│  ├─ doc-viewer/            # DocViewer · DocBlock/DocChapter 타입 · useActiveChapter — 목차 + 블록 문서 화면 (사용 설명서 · 패턴 가이드)
│  ├─ screen-preview/        # FormPreview · ComponentPreview · PagePreview · model/runtime(공통 실행 준비) · buildFormPreview · buildComponentPreview · navigation · ui/parts — 상태 · 폼 / UI 컴포넌트 미리 보기 (api-test 실행기 + 1단계 생성기) → form-generator.md · component-generator.md
│  ├─ swagger-api-picker/    # SwaggerApiPicker — API 연동 ① 위 Swagger API 드롭다운 (swagger:source 의 문서)
│  └─ icon-gallery/          # IconGallery — 로컬 아이콘 목록 팝업
├─ features/                 # 사용자 기능
│  ├─ api-codegen/           # API → 타입 · 함수 · 훅 생성 (ui/ApiForm · ui/sections · model/useApiForm · model/analyze · lib/gen* · lib/api · lib/query) → api-generator.md
│  ├─ form-codegen/          # 상태 · 폼(2단계) — 입력 폼 · 검색 조건 폼 + 화면 상태 (ui/FormInputForm · model/types · lib/fromApi · lib/gen*) → form-generator.md
│  ├─ api-test/              # 생성 코드 브라우저 실행기 (model/runTest · env · usagePreview · lib/loader · mock · classify · checkType · usage/ 실사용 화면 코드)
│  └─ swagger-import/        # OpenAPI → ApiInput 변환 (lib/readDoc · schema · convert · uniqueNames)
├─ entities/
│  └─ api/                   # API 정의(ApiInput) · 생성용 명세(Spec) · 주소 해석 · 이름 규칙 · 타입 추론/출력 · 사용 가이드(lib/guide · ui/ApiGuideModal — API 테스트 · 상태 · 폼이 함께 씀)
└─ shared/                   # 업무 무관 공통
   ├─ ui/                    # sharedUI/(범용 UI) · kit/(이 도구 전용: ApiSelect · 메서드 배지 · SplitPanes · 툴바 · 크기 맞춤 래퍼, 색 규칙 tone.ts) · CodeBlock
   ├─ api/gate.ts            # 게이트 연결 (hasGate · gateFetch · gateStatus · gateSetCookie)
   ├─ lib/                   # io.ts(클립보드 · 파일 · localStorage) · generator.ts(Generator 규격) · next-link.tsx(shim)
   └─ config/                # menu.ts(메뉴 구성) · storage.ts(저장 키 · 공통값) · icons.ts(아이콘 목록, npm run icons 가 생성)
```

### 의존 규칙 (`npm run check:fsd`, `npm run verify` 첫 단계)

| 규칙 | 예 |
|---|---|
| 아래 계층만 가져온다 | `pages` → `features` (O) / `entities` → `features` (X) |
| 같은 계층의 다른 슬라이스는 가져오지 않는다 | `features/api-test` → `features/api-codegen` (X) — 둘 다 쓰는 일은 `pages` 에서 조립 |
| 다른 슬라이스는 **공개 API**(`index.ts`)로만 | `@/entities/api` (O) / `@/entities/api/lib/naming` (X) |
| 자기 슬라이스 안은 상대경로 | `features/api-codegen/model/useApiForm.ts` → `./analyze` |
| `shared` 는 세그먼트(ui · api · lib · config) 파일을 바로 가져와도 된다 | `@/shared/lib/io`, `@/shared/ui` |

- 슬라이스 안 세그먼트: `ui/`(화면) · `model/`(상태 · 규칙 · 타입) · `lib/`(순수 함수) · `index.ts`(공개 API).
- 파일을 나누는 기준 (한 파일이 커지면 아래처럼 쪼갠다):

  | 무엇 | 어디 | 예 |
  |---|---|---|
  | 타입 · 인터페이스 | `model/types.ts` (구조가 크면 `shape.ts` · `spec.types.ts` 처럼 주제별) | `features/api-test/model/types.ts` |
  | 상수 · 선택지 · 기본값 | `model/constants.ts` · `defaults.ts` | `entities/api/model/constants.ts` |
  | 화면 상태 · 동작 (커스텀 훅) | `model/use<이름>.ts` — 컴포넌트는 훅이 돌려준 값으로 그리기만 | `useApiForm` · `useApiTester` · `useSwaggerConnect` · `useGeneratorWorkspace` |
  | 순수 함수 | `lib/<주제>.ts` | `features/api-test/lib/classify.ts` |
  | 화면 조각 | `ui/sections/`(단계별 섹션) · `ui/parts/`(작은 부품) | `features/api-codegen/ui/sections/UrlSection.tsx` |
  | 여러 슬라이스 · 화면이 같이 쓰는 값 | `shared/config` | `shared/config/storage.ts` (저장 키 · 이벤트 이름) |
- `shared/ui/sharedUI`(범용)는 `shared/ui/kit`(이 도구 전용)을 가져오지 않는다 — 반대 방향만 (스토리 포함, 검사함). 직접 쓸 때는 `@/shared/ui/sharedUI/…`.
- `scripts/verify.mjs` 는 화면 없이 생성 규칙만 묶기 위해 슬라이스 index 대신 `features/api-codegen/lib/generate` 등을 직접 가리킨다 (Node 검증용 예외).

## 메뉴와 페이지

`src/shared/config/menu.ts` 의 `MENU` 가 그룹 → 항목 순서를 정한다. 항목 종류:

| 필드 | 의미 | 예 |
|---|---|---|
| `generatorId` | `app/registry.ts` 의 생성기를 `GeneratorPage` 로 연다 | `api-query` |
| `page` | 전용 페이지 | `'swagger'`, `'api-test'` |
| `tool` | 헤더 도구 (팝업) | `'icons'` |
| `status: 'planned'` | "준비 중" 페이지 | (지금은 없음) |

현재 그룹: **페이지 생성 단계**(1 API 연동 · 2 상태 · 폼(`state-form`) · 3 UI 컴포넌트(`component`) · 4 페이지 조립(`page`) · 5 목 데이터 · 테스트(`mock-test`)) · **사이트 만들기**(모듈 조립(`module`)) · **연결**(Swagger 연결) · **검증**(API 테스트) · **도구**(아이콘 목록).

페이지 이동:
- **이동만 하는 버튼은 링크** — `<a href={menuHref('<메뉴 id>')}>` (`#/<메뉴 id>`, `shared/config/storage.ts`). sharedUI `ButtonLink`(`tag="a"`)로 만들고, 보조 버튼 모양은 래퍼 `ToolLink`. `App` 이 `hashchange` 로 해시를 읽어 `goTo` 하고 해시는 바로 지운다(`history.replaceState` — 같은 링크를 다시 눌러도 동작, 새로 고침은 저장된 메뉴로). 시작할 때 해시가 있으면 그 메뉴로 열어 Ctrl+클릭 · 새 탭도 된다. 쓰는 곳: 헤더 제목(API 연동) · 설명서, 메뉴 서랍 항목(도구 팝업은 버튼), 문서 화면의 "… 열기 ▶", 작업 화면의 단계 줄 · 다음 단계 버튼(아래), 문서 화면의 "← 이전 화면"(기본 주소는 API 연동, 그냥 누르면 아래 뒤로 이벤트).
- **작업 단계 이동은 두 곳뿐** (순서 = `shared/config/steps.ts` `WORK_STEPS`: 1 API 연동 › API 테스트 › 2 상태 · 폼 › 3 UI 컴포넌트 › 4 페이지 조립 › 5 목 · 테스트). ① 툴바 맨 위 **단계 줄** `StepNav`. ② 아래 고정 줄 `이전 단계 | 출력(실행) | 다음 단계` — `PrevStepLink` 는 늘, `NextStepLink` 는 출력 · 실행 뒤에만. 모두 지금 API 를 들고 간다 (`api-query:pick` · `tester:selected` · `form:pick` · `component:pick`). 어떤 API 인지만 넘기고 테스트 값은 옮기지 않는다. 받는 쪽이 다른 API 를 하던 중이면: 2 · 3단계는 하던 입력을 `<생성기>:drafts` 에 API 별로 보관했다가 돌아오면 되살리고(`shared/lib/drafts.ts`), 1단계는 출력하지 않은 입력이 있으면 입력창을 지키고 알림만. 출력 결과(snapshot) · 저장 안 한 테스트 값은 탭이 열려 있는 동안 메모리에만. 1100px 이하는 결과 쪽 아래 고정 줄(`SplitPanes` `rightFooter`). 화면 안에 이동 버튼을 따로 두지 않는다.
- **다른 일을 하고 이동하는 버튼**은 버튼 + 이벤트 `window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: '<메뉴 id>' }))` (`NAVIGATE_EVENT` = `'dev-generator:navigate'`) — 예: Swagger 페이지의 "쌓고 API 연동으로 ▶".
- 페이지는 `key` 로 매번 새로 마운트되어 localStorage 를 다시 읽는다.
뒤로: `NAVIGATE_BACK_EVENT`(`'dev-generator:navigate-back'`) — `App` 이 지나온 메뉴를 기억해(탭이 열려 있는 동안, 최대 20개) 직전 메뉴로, 기록이 없으면 "API 연동"으로. 공통 `BackLink`("← 이전 화면", `shared/ui/kit/buttons.tsx`)가 쓴다 — API 테스트 툴바, 문서 화면 `DocViewer`(목차 위 · 좁은 화면은 위에 붙는 목차 줄). 생성기 화면은 출력 패널에서 고른 API(`lastFocus`)를 탭이 열려 있는 동안 기억한다.

## Generator 플러그인 규격 (`shared/lib/generator.ts`)

```ts
interface Generator<Input, Settings> {
  id; name; description;
  defaultInput(); defaultSettings();
  Form;          // 입력 패널 (value, onChange, settings, onSettingsChange? — 입력 화면에서 설정을 바꿀 때)
  SettingsForm;  // ⚙ 프로젝트 설정 팝업
  levels: Record<Level, { title; summary }>;
  generate(input, settings, level, variants, project?): { files: OutputFile[]; warnings: string[] };   // project = { structure } 프레임 공통 설정
  fixInput?(input): Input;      // 저장된 입력 바로잡기 (불러올 때)
  validate(input): string[];
  samples: { name; input() }[];      // "예시 불러오기"
  // 선택: 쌓기
  generateMany?(inputs, settings, level, variants);
  itemKey?(input); itemLabel?(input);
  // 선택: 출력 방식 탭 · 빈 화면 안내
  variants?: { key; label; options; levels?; hiddenNote? }[];
  emptyGuide?: string[];
  Preview?: FC<{ input; settings; level; variants; result }>;   // 미리 보기
  FilesAside?: FC<{ settings; onSettingsChange }>;             // 출력 패널 "생성 파일" 위 설정 고르기 (API 연동 · 상태 · 폼 = StructurePickerCompact)
}
```

- **출력 방식 탭**(`variants`): 같은 입력 · 레벨을 다른 방식으로 만든다 (상태 · 폼의 폼 방식 · 화면 상태). 출력 패널 레벨 탭 아래에 묶음마다 칩 한 줄, `levels` 밖 레벨에서는 `hiddenNote` 안내. 고른 값은 `{genId}:variants` 에 저장되어 `generate(…, variants)` 로 넘어간다.
- **생성 파일**: `OutputFile.path` = 넣을 경로 (출력 패널 폴더 트리), `items` = 그 파일에 든 쌓기 항목 키. API 연동 · 상태 · 폼의 경로는 폴더 구조 규칙표 `shared/config/structure.ts`(`paths` · 폼은 `form` · `formSlice`), import 는 `shared/lib/modulePath.ts` 가 계산 (자세히: api-generator.md "폴더 구조").
- **폴더 구조 = 프레임 공통 설정** (`shared/lib/project` — `loadStructure` · `saveStructure` · `useStructure`): 작업 화면(`useGeneratorWorkspace`)이 구독해 `generate(…, project)` 로 넘기고, 바뀌면 바로 다시 생성. 처음 열 때(`project:structureChosen` 없음) `App` 이 `widgets/structure-chooser` 의 `StructureDialog` 를 띄우고, 헤더 "구조" 버튼도 같은 창. 칩 `StructurePicker`(`shared/ui`)는 공통 값을 직접 읽고 쓴다. 구조 문구는 `STRUCTURES` 의 `tagline`(핵심 한 줄 — 칩 밑 설명도 이것) · `points`(특징) · `tag`(배지) · `when`(이런 팀에), 창의 폴더 모양은 `structureSample` 경로를 폴더별 한 줄로.
- **빈 화면 안내**(`emptyGuide`): 출력 전 출력 패널에 보일 순서 (비우면 API 연동 안내).
- **미리 보기**(`Preview`): 있으면 출력 패널에 "보기 — 코드 / 미리 보기" 전환. `GeneratorPage` 가 마지막으로 출력한 입력(`generatedInput`) · 설정 · 레벨 · 출력 방식 · 결과를 넘긴다. `app/registry.ts` 에서 `widgets/screen-preview` 의 `FormPreview`(상태 · 폼) · `ComponentPreview`(UI 컴포넌트)를 끼운다.

`GeneratorPage`(`pages/generator`) 가 해 주는 것: 입력 · 설정 · 레벨 저장, 프리셋(내 프리셋 · 현재 입력 저장), 가져오기/내보내기, 초기화(`resetAll` — 입력 · 출력 · 오류 · 쌓인 목록까지, 쌓기 생성기의 출력은 목록으로 그려지므로), Ctrl+Enter 출력, 쌓기 목록(`generateMany` 가 있으면 출력할 때마다 목록에 추가 · 같은 `itemKey` 는 갱신). 툴바(예시 불러오기 · 프리셋 · 가져오기/내보내기 · 설정 · 초기화)는 스크롤해도 헤더 아래에 붙어 있다 — 공통 `PageToolbar`(`shared/ui/kit/layout.tsx`, API 테스트 툴바도 같이 씀). 위치는 `App` 이 재는 헤더 높이 `--app-header-h`, 툴바는 자기 높이를 `--page-toolbar-h` 로 내보내 오른쪽 sticky 출력 패널이 툴바 밑으로 가리지 않는다. `lead`(예시 드롭다운)를 주면 모바일(md 미만)에서 나머지 버튼을 "도구 ▾" 토글로 접고, 펼친 뒤 스크롤하면 자동으로 접는다.

**두 칸 따로 스크롤** — `SplitPanes` 의 두 칸은 1101px 이상 · 높이 560px 이상에서 각각 스크롤된다(`index.css` `.split`, 페이지는 움직이지 않음). "맨 위로" 버튼은 마지막에 움직인 칸(`[data-scroll-pane]`)을 올린다. 검사: `npm run check:panes`.

**좁은 화면 · 모바일** — `SplitPanes`(`shared/ui/kit/SplitPanes.tsx`): 1100px 이하는 입력 | 결과를 한 쪽씩 + 전환 줄, 출력 · 실행 신호(`outputSeq` · `runSeq`)가 **지난번 값과 달라졌을 때만** 결과 쪽으로 슬라이드 · 맨 위 (처음 그릴 때 — StrictMode 의 효과 두 번 실행 포함 — 는 입력 쪽 그대로: 다른 화면에서 "실행 테스트 ▶" 로 오면 설정부터), 입력은 보던 위치 복원. 넓은 · 좁은 화면이 같은 구조(`.split` 안 두 칸, 좁을 때만 전환 줄 · 숨김)라 1100px 경계를 넘어도 입력 · 결과가 다시 만들어지지 않는다 (화면 상태 유지). `ChipSwiper`: 모바일 칩 줄은 swiper 로 좌우 넘김(`ChipGroup` · 쌓인 API 칩).

**모바일(md 미만 — 768px. 폴더블 · 큰 휴대폰도 모바일로 본다. 너비로 나누는 클래스는 `md:`, JS 는 `MOBILE_QUERY`, `sm:`(480px)은 sharedUI 크기 되돌리기에만) 원칙** — 글자가 글자 단위로 쪼개지지 않게: 버튼 묶음 · 꼬리 글은 `flex-wrap` 으로 다음 줄, 부가 설명(헤더 부제 · 쌓인 API 설명 · API 테스트 목록 설명)은 숨김, 문장이 긴 표(설명서 · 패턴 가이드)는 행마다 카드, 데이터 표(시나리오 · 응답 타입 검사)는 가로 스크롤.

## 브라우저 저장 키 (`localStorage`, 접두어 `dev-generator:`)

키는 `src/shared/config/storage.ts` 의 `STORAGE_KEY`(생성기별은 `workspaceKeys(gen.id)`)로만 쓴다. 읽기 · 쓰기 · 지우기는 `shared/lib/io` 의 `loadRaw` · `load` · `save` · `remove`.

| 키 | 내용 |
|---|---|
| `menu` | 마지막으로 연 메뉴 id |
| `theme` | `light` / `dark` |
| `project:structure` | 폴더 구조 (`StructureId`, 모든 단계 공통). 없으면 예전 `api-query:settings.structure` → `fsd` |
| `project:structureChosen` | 처음 고르기 창을 거쳤는지 (없으면 앱이 처음 열 때 창을 띄움) |
| `api-query:input` / `:settings` / `:level` / `:presets` / `:stack` | API 연동 생성기 상태 (쌓기 목록 = `ApiInput[]`) |
| `state-form:input` / `:settings` / `:level` / `:presets` / `:variants` | 상태 · 폼 생성기 상태 (`:variants` = 고른 폼 방식 · 화면 상태) |
| `swagger:profiles` | Swagger 연결 프로필 목록 |
| `swagger:current` | 선택된 프로필 id |
| `swagger:source` | Swagger 연결에서 마지막으로 연결한 문서의 출처 (`SwaggerSource`: 연결 id · 주소 · 제목 · 래퍼 키) — API 연동 화면 드롭다운이 읽음 |
| `swagger:doc:<프로필 id>:<Swagger 주소>` | 불러온 OpenAPI 문서 원본 — 주소별 (새로고침해도 유지). 주소 없는 `swagger:doc:<프로필 id>` 는 예전 저장 · 파일로 불러온 문서 |
| `swagger:base` | (선택) 변환 시 기본으로 깔 입력값 |
| `tester:level` / `:selected` / `:mode` / `:baseUrl` / `:headers` | API 테스트 페이지 상태 (`:selected` 는 단계 줄 · 다음 단계 버튼이 현재 API 로 바꿔 둔다) |
| `form:pick` | API 테스트의 다음 단계 버튼이 넘긴 API 키 — 상태 · 폼이 열리며 그 API 를 가져오고 지운다 (같은 API 를 이미 가져왔으면 입력칸 유지). 반대 방향은 단계 줄의 API 테스트가 `tester:selected` 에 저장 |
| `api-query:pick` · `component:pick` · `page:pick` · `mock-test:pick` | 단계 이동으로 넘어온 API 키 — 그 화면이 열리며 불러오고 지운다 |
| `state-form:drafts` · `component:drafts` | API 별로 보관한 입력 (최대 30개, 초기화하면 지움) |
| `tester:values` | ② 요청 값 "저장" 한 값 — API 키(`apiItemKey`) → 입력칸 글자. "저장 해제" 로 지운다 |

다른 페이지가 서로의 키를 읽고 쓴다: Swagger 페이지 → `api-query:stack`, `api-query:input`, `api-query:settings`(stripPrefix), `tester:baseUrl`. API 테스트 → `api-query:stack` 읽기 · 순서 바꾸기 · 빼기 저장, `:settings` · `:input` · `:level` 읽기. 상태 · 폼 → `api-query:stack` 읽기 (① API 가져오기).

## 빌드 · 배포

- `npm run build` = `tsc -b` + `vite build` → `dist/index.html` (JS · CSS 인라인, 약 1,948KB / gzip 553KB) + `dist/fonts` · `dist/icons`.
- `npm run dev` · `npm run gate` 는 `predev` · `pregate` 로 빌드를 먼저 실행한다 (게이트는 `dist/index.html` 을 제공하므로 항상 최신 빌드로 열린다). 그래서 실행할 때마다 `dist/` 가 바뀐다.
- 개발 서버(`npm run dev`)에도 게이트 중계가 붙어 있다 (`vite.config.ts` 의 `devGate`, `scripts/gate-core.mjs`) — 프레임 개발은 dev(바로 반영 · 실제 서버 호출), 실사용은 gate(빌드 결과).
- 폐쇄망 PC 에는 `dist` 폴더만 복사해 `index.html` 을 더블클릭(`file://`)해도 동작한다. `dist/` 는 저장소에 커밋한다.
- 파비콘: `public/icons/favicon.png`(64px) — `index.html` 의 `<link rel="icon">`. 바꾸려면 이 파일만 갈아 끼우고 빌드한다.
- `@/` 별칭 = `src/`, `next/link` 는 `src/shared/lib/next-link.tsx` 로 대체 (`vite.config.ts`, `tsconfig.json`).
- 번들 크기의 대부분은 API 테스트용 `sucrase`(TS → JS 변환) · `ky` · `query-core`, 상태 · 폼 미리 보기용 zod · react-hook-form · Redux Toolkit · react-redux · zustand (약 330KB).

## 스토리북

- `npm run storybook` → `http://127.0.0.1:5182` (포트가 쓰이는 중이면 바꾸지 않고 멈춘다), `npm run build-storybook` → `storybook-static/` (커밋하지 않음).
- 위치: 컴포넌트 옆 `storybook/` 폴더 — 예: `src/shared/ui/sharedUI/Badge/storybook/StatusBadge.stories.tsx`. 컴포넌트를 더하거나 속성을 바꾸면 스토리도 같이 고친다.
- 작성 도우미 `src/shared/ui/storybook/story.tsx`: `Stateful`(값을 들고 있는 상자) · `Row` · `Stack` · `Box` · `opts`(변형 고르기 — `VariantProps` 는 자동으로 읽히지 않는다) · `framed`(화면에 고정되는 컴포넌트를 문서 화면에서 따로 떨어진 틀에) · `PRODUCTS`.
- 설정 `.storybook/`: `main.ts` 는 앱 vite 설정을 읽되 한 파일로 묶기 · 게이트 플러그인을 빼고, 통계 전송 · 새 소식 확인을 끈다(폐쇄망). `preview.tsx` 는 툴바 값으로 `html.dark` 를 바꾼다.
- `storybook/` 폴더는 앱 빌드의 Tailwind 검색에서 뺀다 (`tailwind.config.ts` — 스토리북이 켜는 `STORYBOOK` 환경 변수로 구분).

## 다크모드

- 헤더 버튼이 `<html class="dark">` 를 토글하고 `theme` 에 저장.
- `scripts/dark-mode.cjs`(PostCSS)가 **모든 색상 규칙에 `.dark` 버전을 자동 생성**한다. sharedUI 를 고치지 않고 전체가 바뀐다.
  - 역할별 팔레트: page `#0d1117` · surface `#161b22` · inset `#1c2129` · raised `#262c36` · line `#2d333d` · text `#e6edf3` …
  - 무채색 배경은 밝기 구간별로 surface / inset / raised / strong, 글자는 text / textSub / textMuted / textFaint, 선은 line / lineStrong.
  - 유채색은 색상(hue)을 유지한 채 밝기만 바꾼다 (밝은 배경 → 어두운 톤, 어두운 글자 → 밝은 톤). 투명도 유지.
- 자동으로 안 되는 것(입력칸, 그라데이션, 스크롤바)은 `src/app/styles/index.css` 에서 `.dark` 로 직접 보정.
- 아이콘은 `public/icons/dark/` 에 다크용 SVG 가 따로 있다 (`npm run icons`).

## 사용 설명서 (`src/pages/guide`)

- 메뉴 › 안내 › 사용 설명서, 또는 헤더의 **설명서** 버튼. 장(chapter) 9개: 시작하기 · 5분 따라 하기 · API 연동 입력 · 출력/레벨/쌓기 · 툴바/설정 · Swagger 연결 · API 테스트 · 상태 · 폼 · 자주 묻는 질문.
- 내용은 데이터(`model/content.ts`, 타입 `DocChapter` · `DocBlock` 은 `widgets/doc-viewer`) — 블록: `p` · `steps` · `list` · `figure` · `tip` · `table` · `code` · `live`(직접 눌러 보는 화면) · `h`. 글 안에서 \`코드\` · `**굵게**`. 장마다 "이 화면 열기"(`ToolLink` · `menuHref`).
- 화면 틀은 `widgets/doc-viewer` 의 `DocViewer`(목차 · 블록 렌더 · 이미지 크게 보기). 목차는 스크롤 위치에 맞춰 표시(`useActiveChapter(ids, idPrefix, offsets)` — ids 는 메모이즈해서 넘긴다. 장 이동은 lazy 이미지로 목표가 밀리면 멈춘 뒤 다시 맞춘다), 이미지는 눌러 크게(Esc 닫기).
- 좁은 화면: lg 미만(`DOC_STACKED_QUERY`)은 목차 목록이 화면 위로 지나가면 목차 드롭다운(`DropSelect`)이 헤더 아래(`--app-header-shown`)에 고정. 모바일은 `shared/lib/useHideOnScroll(…, { controlHeader: true })` 로 내리면 앱 헤더를 숨기고(`html[data-header-hidden]`, `--app-header-shown: 0`) 올리면 보인다. 장 이동 중에는 `holdHideOnScroll` 로 헤더 상태 고정.
- 이미지: `public/guide/*.webp` (빌드 시 `dist/guide` 로 복사, 상대 경로라 file:// · 게이트 모두 됨). 2배 해상도로 찍고 화면에는 절반 크기로 보인다.
- **화면을 바꾸면 `npm run guide:shots`** — 빌드 → `scripts/guide-shots.mjs` 가 게이트(5197) · 예시 Swagger 문서 서버(5198) · 헤드리스 Chrome 을 띄워 예시 데이터로 화면을 조작하며 22장을 찍고 → 다시 빌드. 끝나면 띄운 것을 모두 끈다. Chrome 경로는 자동 탐색, 없으면 `CHROME_PATH`. 버튼 · 섹션 이름을 바꾸면 스크립트의 선택자와 `content.ts` 설명도 함께 고친다.

## API 코드 패턴 가이드 (`src/pages/api-patterns`)

- 메뉴 › 안내 › API 코드 패턴 가이드. 11장: 한눈에 보기 · 레벨 고르기 · 파일 구조 · queryKey 설계 · 조회 훅 · 무한 스크롤 · 변경 훅과 캐시 갱신 · 오류 처리 · 처음 붙일 때 · 체크리스트 · 작업 순서.
- 내용 `model/content.ts` (`PATTERNS: DocChapter[]`), 화면은 `DocViewer` (`idPrefix="patterns"`).
- 생성 코드 예제는 `model/examples.ts` 의 `gen(inputs, level, file, { pick })` 가 **생성기를 실제로 돌린 결과** (예시 `API_SAMPLES` 를 `sample(name, patch)` 로 변형). `pick` 이름이 든 블록이 없으면 오류를 던져 예제가 조용히 비지 않는다.
- `npm run docs:patterns` (`scripts/patterns-md.mjs`, esbuild 로 content.ts 를 묶어 실행) → `docs/api-patterns.md`. verify 마지막 단계가 최신인지 확인한다 → 생성 규칙을 바꾸면 문서도 다시 만든다.

## 실습: 휴대폰 번호 관리 (`src/pages/practice`)

- 메뉴 › 안내 › 실습. 팝업(`useState`) → 목록(`useQuery`) → 해제(`useMutation`) → 인증(성공 · 실패) → 타이머(`useEffect`) → 재사용(`props`) → 입력 유지(Redux) 7단계.
- `code/step1` ~ `step7` 은 **화면에서 실제로 실행하는 파일**이고, 같은 파일을 `?raw` 로 읽어 코드 상자에 보인다. 설명용 사본이 없어 동작과 어긋나지 않고 `tsc -b` 가 타입도 검사한다.
- `code/api` · `model` · `queries` 는 1단계 예시 네 개의 **L2 생성 결과** — 직접 고치지 말고 `npm run docs:practice`. verify 가 지금 생성 결과와 같은지 확인한다. L2 인 이유: 목록 다시 받기를 화면에서 직접 써 봐야 해서 (L3 부터는 훅 안에 들어간다).
- `code/mockServer.ts` 는 메모리 가짜 서버(ky 의 `fetch` 자리). 서버 상태는 일곱 단계가 같이 쓰고, `QueryClient` 는 단계마다 따로(`ui/Live.tsx`). 화면을 떠나거나 "처음으로" 를 누르면 되돌린다.
- 7단계 store 에는 전화번호만 둔다. 인증번호는 넣지 않고, 인증이 끝나면 지운다.
- 코드 · 문구를 바꾸면 `npm run build` 뒤 `npm run check:practice` (약 35초).

## 크기 규칙 (이 도구 화면)

- 버튼 · 칩 · 입력칸 · 선택 상자 · 전환 탭의 높이는 `TOOL_HEIGHT`(`sharedUI/common/controlSize.ts`) 하나 — PC 32px · 모바일 30px (하단 출력 버튼만 한 단계 크게). 화면 파일에서 `h-10` 같은 높이를 따로 적지 않는다. 생성 코드 · sharedUI 는 `CONTROL_HEIGHT` 그대로.
- 모양으로 구분: **칩**(고르기) = 둥근 알약, 고르면 옅은 파란 바탕, 여러 개 고르기는 ✓. **버튼**(실행) = 각진 상자, 지우거나 비우는 일은 `ToolButton tone="danger"`.
- 모바일(768px 미만) 기준 글자는 15px 고정 (`html.tool`, `index.css`). globals.css 의 너비 비례(4.4vw) 는 큰 휴대폰일수록 커져서. 미리 보기 iframe 은 만든 사이트라 그대로 둔다.
- sharedUI `Button` 의 `disabled` 는 모양만 바꾼다 — `ToolButton` · `PrimaryButton` 이 클릭까지 막는다.

## 색 규칙 (`src/shared/ui/kit/tone.ts`)

같은 뜻에는 화면 어디서나 같은 색을 쓴다. 새 화면도 아래 상수를 가져다 쓴다.

| 대상 | 색 | 상수 · 부품 |
|---|---|---|
| 메서드 | GET 초록 · POST 파랑 · PUT 주황 · PATCH 보라 · DELETE 빨강 | `METHOD_TONE`, `MethodPill` |
| 파라미터 위치 | path 보라 · query 청록 · body 주황 | `PARAM_TONE` (text · chip · bar · row), `InBadge` |
| 주소의 origin · 공통 prefix | 흐린 회색 (prefix 는 취소선 = 생성 코드에서 빠짐) | `features/api-codegen/ui/parts/UrlAnatomy.tsx` |
| 섹션 | `Section tone` — blue · violet · teal · amber · green · gray · rose | 왼쪽 색 띠 + 번호 배지 + 옅은 머리말 배경. `fill` 은 부모 높이를 채우고 안에서 스크롤 |

- 섹션 색 배정: API 연동 화면은 ①② 파랑 · ③ 회색 · ④ 보라 · ⑤ 청록(쿼리) / 장미(변경) · ⑥ 초록 · ⑦ 주황, API 테스트 · Swagger 연결 화면도 같은 계열로 맞춘다.
- **옅은 배경은 "원색 + 낮은 투명도"**(`bg-[#14b8a6]/[0.06]`)로 쓴다. 다크 변환이 투명도 있는 진한 색은 그대로 두므로 라이트에서는 옅게, 다크에서는 어두운 바탕 위 은은한 색으로 보인다. `#f3fbf9` 같은 아주 옅은 색은 밝기에 따라 무채색이 되거나 진한 색이 돼 결과가 일정하지 않다.
- 입력칸 글자색은 다크 입력칸 규칙(`app/styles/index.css`)이 덮어쓰므로, 파라미터 이름 칸은 `ptext-path|query|body` 클래스로 라이트 · 다크 색을 따로 준다.

## 공통 요소 (먼저 찾아 쓰기 · 중복 만들지 않기)

UI · 레이아웃 · 훅 · 쿼리 · 상수를 새로 만들기 전에 아래에서 같은 기능 · 형태를 찾아 그대로 쓴다. 새 UI 는 다른 도구에서도 쓸 수 있으면 `sharedUI/<폴더>/`, API · 이 화면 틀에 묶이면 `kit/`. 없으면 한 화면 전용으로 두지 말고, FSD 에서 가장 낮은 알맞은 계층(보통 `shared`, API 도메인이면 `entities/api`)에 만들어 여러 곳이 같이 쓴다. 같은 것을 두 곳에서 따로 만들었으면 합친다.

| 무엇 | 어디 | 쓰는 곳 |
|---|---|---|
| 드롭다운 `DropSelect` (`float` · `singleLine`) | `shared/ui/sharedUI/DropDown/DropSelect.tsx` | 상단 예시 고르기 · 아래 `ApiSelect` |
| API 고르기 드롭다운 `ApiSelect` (메서드 · 경로 · 표시 배지) | `shared/ui/kit/ApiSelect.tsx` | 상태 · 폼 API 가져오기, Swagger API 고르기 |
| 표시 배지 `MarkBadge` (⚠ 필요 · ⚠ 권장 · ✓ 쌓임(`stacked`, 진한 청록 채움) · 추천(`ok`) · deprecated · info 파랑) | `shared/ui/sharedUI/Badge/MarkBadge.tsx` | 상단 예시 드롭다운 · `ApiSelect` · Swagger 연결 API 목록 · 폴더 구조 고르기 창(기본 · 예전 방식 · 지금 구조) |
| 아이콘 `Icon` · `ICON` · `ICON_NAMES` (아래 "아이콘 목록") | `shared/ui/sharedUI/Icon/Icon.tsx` | 헤더 · 아이콘 버튼 |
| 글자 + 아이콘 `IconLabel` (at start · end, 간격 · 세로 맞춤) | `shared/ui/sharedUI/Icon/Icon.tsx` | 버튼 · 링크 글자 옆 아이콘 (▶ 글자 대신) |
| 아이콘 버튼 `IconButton` (`iconButtonVariants` — size sm 28px · md 32px, tone plain · danger · outline) | `shared/ui/sharedUI/Button/IconButton.tsx` | 행 버튼 · API 테스트 목록 가이드 |
| 행 버튼 `RowActions` (↑ ↓ ✕, onMove · onRemove 없으면 그 버튼 없음, children = 앞에 둘 버튼) · `RemoveButton` (✕) | `shared/ui/sharedUI/Button/RowActions.tsx` | API 연동 파라미터 표, 상태 · 폼 입력칸 · 고정 값, URL 분석 닫기, API 테스트 목록(md) |
| 끌어서 순서 바꾸기 `useDragReorder` (handleProps · itemProps, 마우스 · 터치) | `shared/lib/useDragReorder.ts` | API 테스트 목록 |
| 브라우저 창 전체로 넓혀 보기 `useFullView` (요소를 옮기지 않아 iframe 이 다시 열리지 않음, Esc) | `shared/lib/useFullView.ts` | 모듈 조립 미리 보기 |
| 맨 위로 `ScrollTopButton` | `shared/ui/sharedUI/Button/ScrollTopButton.tsx` | App (모든 화면, 한 화면 넘게 내려가면) |
| 변형(cva) `pillVariants`(배지 tone · weight · mono) · `sectionVariants` · `sectionHeadVariants` · `stepBadgeVariants` · `noticeVariants` · `noticeTextVariants` · `segmentTabVariants` · `inputVariants` · `textAreaVariants` | `shared/ui/sharedUI/` 의 같은 컴포넌트 파일 (`segmentTabVariants` · `inputVariants` 는 `kit/`) | 새 모양은 변형을 더해 쓴다 |
| 복사 버튼 `CopyButton` (잠깐 "복사됨 ✓") | `shared/ui/sharedUI/Button/CopyButton.tsx` | API 테스트 반환값 · 이 화면의 코드 |
| 카드형 단일 선택 `ChoiceCard` (`choiceCardVariants` · `choiceCardTitleVariants` — on 이면 파란 테두리 · 바탕, 제목 `size: lg` = 크고 굵게) | `shared/ui/sharedUI/Input/ChoiceCard.tsx` | queryKey 방식 카드 · 폴더 구조 고르기 창 |
| 경로 → 폴더 트리 `buildPathTree` · `compactPathTree` · `baseName` | `shared/lib/pathTree.ts` | 출력 패널 `FileTree` · 폴더 구조 고르기 창 폴더 모양 |
| 폴더 구조 칩 `StructurePicker` · `StructurePickerCompact` (공통 값 읽기 · 쓰기) · 공통 설정 `useStructure` | `shared/ui/StructurePicker.tsx` · `shared/lib/project.ts` | 1 · 2단계 출력 패널 · 1단계 ⚙ · 헤더 창 |
| 단계 화면 `SlideStage` · `SlidePane` · 전환 줄 `PaneTabs` | `shared/ui/kit/SlidePanes.tsx` | 모듈 조립 (`Generator.steps`), 전환 줄은 `SplitPanes` 도 |
| 빈 곳 없는 두 칸 `PackedGrid` | `shared/ui/kit/PackedGrid.tsx` | 모듈 조립 공통 틀 |
| 색 카드 `ToneCard` · 안쪽 묶음 `SubBox` | `shared/ui/sharedUI/Layout/Section.tsx` | 모듈 조립 공통 틀 |
| 너비를 끌어 바꾸는 세 칸 `ResizePanes` | `shared/ui/kit/ResizePanes.tsx` | 모듈 조립 레이아웃 |
| 화면 나누기 `SplitPanes` | `shared/ui/kit/SplitPanes.tsx` | 각 작업 화면 |
| 섹션 `Section` · 알림 `Notice` · 라벨 묶음 `Field` · 여러 줄 입력 `TextArea` · 칩 `ChipGroup` · `ChipSwiper` | `shared/ui/sharedUI/` 의 `Layout` · `Info` · `Input` · `Chip` · `Swiper` | 각 작업 화면 |
| 아래 고정 실행 줄 `StickyActions` (notice = 위 안내) + 버튼 `scale="lg"` (`buttonScaleVariants` — 모바일 40px · text-md, PC 는 sharedUI 크기) | `shared/ui/kit/layout.tsx` · `buttons.tsx` | 생성기 출력 ▶ · API 테스트 실행 ▶ |
| 작업 단계 이동 `StepNav` · `PrevStepLink` · `NextStepLink` (`stepLinkVariants`), 순서 `WORK_STEPS` | `shared/ui/kit/StepNav.tsx` · `shared/config/steps.ts` | 생성기 세 화면 · API 테스트 |
| 알림 자리 `TOAST_ABOVE_ACTIONS` (고정 실행 줄 위) | `shared/ui/kit/layout.tsx` | 생성기 · 출력 패널 |
| 모바일 화면 이름 줄 (STEP · 제목 · 설명, md 미만 헤더 둘째 줄) | `app/App.tsx` | 모든 화면 |
| 파일 형식 `isFileMedia` · `isTextualMedia` · `byteSize` | `shared/lib/media.ts` | Swagger 변환 · API 테스트 |
| 주소 도우미 `originOf` · `hostOf` · `stripOrigin` | `shared/lib/url.ts` | Swagger 연결 · API 테스트 · 상태 · 폼 |
| 생성 코드 레벨 `LEVELS` | `shared/lib/generator.ts` | 생성기 · API 테스트 |
| 메서드 `METHODS` · `METHOD_PATTERN` (정규식 원본) | `entities/api/model/constants.ts` | 주소 해석 · Swagger 연결 · 예시 드롭다운 |
| 값 타입 · 위치 선택지 `PARAM_TYPE_OPTIONS` · `paramInOptions(method)` | `entities/api/model/constants.ts` | API 연동 파라미터 표 · 상태 · 폼 입력칸 |
| 저장소 읽기 · 쓰기 `loadApiStack` · `loadApiInput` · `loadApiSettings` · `patchApiSettings` · `save…` (기본값 합치기 포함) | `entities/api/model/store.ts` | API 테스트 · Swagger 연결 · 상태 · 폼 · 미리 보기 |
| 생성 화면 부품 (로딩 · 오류 · 배지 · 페이지 넘김 — sharedUI / Tailwind) `kitOf` · `sharedUiImports` | `entities/api/lib/viewKit.ts` | API 테스트 실사용 화면 · UI 컴포넌트 |
| 구조 → 예시 값 `exampleFromShape` | `entities/api/lib/example.ts` | Swagger 가져오기 (응답 · 본문 예시) · UI 컴포넌트 L5 경계값 점검 |
| 생성 코드 실행용 sharedUI 모듈 `sharedUiExternals` | `features/api-test/lib/sharedModules.ts` | API 테스트 실사용 화면 · `widgets/screen-preview` |
| 생성 화면 미리 보기 실행 준비 `buildRuntime` · 오류 경계 · 요청 기록 | `widgets/screen-preview/model/runtime.ts` · `ui/parts.tsx` | 상태 · 폼 · UI 컴포넌트 미리 보기 |
| 화면 분석 `analyzeScreen` · 필드 역할 `roleOf` · 설계표 맞추기 `mergeColumns` · 페이지 · 정렬 파라미터 `isPagingParam` | `entities/api/lib/uiPlan.ts` | UI 컴포넌트 |
| 기간 · 지연 조건 읽기 `dayParam` · `periodOf` · `isDelayParam` | `entities/api/lib/period.ts` | 폼 바탕 · 미리 보기 거르기 |
| 영어 설명 → 한국어 라벨 `koLabel` · `isEnglish` | `entities/api/lib/koLabel.ts` | 입력칸 · 설계표 열 |
| 폼 바탕 — 입력 모델 `FormInput` · `formFromApi` · 입력칸 정보 `fieldInfos` · 문맥 `makeFormCtx` · 화면 코드 `formViewParts`(Tailwind / sharedUI) · 입력 검증 `validateForm` · `FLAVORS` · `STORES` · `CONTROL_OPTIONS` | `entities/api/model/form.*.ts` · `entities/api/lib/form/` | 상태 · 폼(2단계, 안에서는 `lib/core.ts` 의 짧은 이름) · UI 컴포넌트 입력 · 검색 화면 |
| 생성기 id `API_QUERY_ID` · `STATE_FORM_ID` · `COMPONENT_ID` · `PAGE_ID` · 저장 키 `workspaceKeys` | `shared/config/storage.ts` | 단계 사이 이어받기 (3단계가 2단계 입력 · 출력 방식을 읽음) |
| 꾸밈 블록 `PageBlock` · `BLOCKS` · `blockJsx` · `BlockFields` | `entities/api/model/blocks` · `lib/blocks` · `ui/BlockFields` | 페이지 조립 · 모듈 조립 |
| 3단계 화면 입력 · props `ComponentInput` · `componentFromApi` · `screenCall` · `screenInputOf` · 예시 `SCREEN_SAMPLES` | `entities/api/lib/screen` · `model/screen.types.ts` | UI 컴포넌트 · 페이지 조립 |
| 화면 자리 판단 `slotReason` · `linkTo` · `createsFor` · `sameItem` | `entities/api/lib/screen/slots.ts` | 페이지 조립 · 모듈 조립 |
| 응답의 행 · 값 식 `accessExpr` · `listRowsExpr` · `listRowType` | `entities/api/lib/rowExpr.ts` | UI 컴포넌트 · 모듈 조립 |
| 목록 기능 설정 `ListControls` (탭 · 정렬 · 일괄 처리 · 페이지 번호) | `entities/api/ui` | UI 컴포넌트 · 페이지 조립 |
| 미리 보기 부품 `AddressBar` · `RowCountPicker` · `ExchangeList` | `widgets/screen-preview/ui/parts.tsx` | 2 · 3 · 4단계 미리 보기 |

### 아이콘 목록 (`ICON` — 24×24, 글자색 따름)

새 SVG 아이콘은 화면 파일에 그리지 않고 `ICON` 에 더한 뒤 여기 한 줄 적는다. 값이 글자면 선 path 하나, 배열이면 여러 겹(`IconPart` — `fill` 채움 · `opacity` 옅게)으로 꾸민 아이콘. 크기 `size` xs 14 · sm 16 · md 20 · lg 24px.

| 이름 | 모양 | 쓰는 곳 |
|---|---|---|
| `menu` | 가로줄 셋 | 헤더 메뉴 |
| `sun` · `moon` | 해 · 달 | 헤더 라이트 · 다크 |
| `book` | 펼친 책 | 헤더 설명서 · API 테스트 사용 가이드 |
| `up` · `down` | 위 · 아래 화살표 | 목록 행 순서 (`RowActions`) |
| `close` | ✕ | 목록에서 빼기 (`RemoveButton`) |
| `top` | 막대 + 위 화살표 | 맨 위로 (`ScrollTopButton`) |
| `arrow` | → 옅은 짧은 선 + 몸통 + 화살촉 (여러 겹) | 진행 버튼 · 링크 전부 (`IconLabel icon="arrow"` — 출력 · 테스트 실행 · 실행 테스트 · 폼 만들기 · 연결 등). 글자 ▶ 는 쓰지 않는다 |
| `chevrons` | » 겹친 꺾쇠, 앞을 옅게 (여러 겹) | 더 보기 · 건너뛰기 (아직 쓰는 곳 없음) |
| `left` · `right` | ‹ · › 꺾쇠 | 쌓기 칩 앞 · 뒤로 옮기기 |

- `api-query:*` 키를 `loadRaw` · `save` 로 바로 읽고 쓰지 말고 `entities/api` 의 저장소 도우미를 쓴다 (예전 버전 값에 빠진 필드를 기본값으로 채우는 규칙이 한 곳에 있음).
- 메서드 목록 · 정규식을 직접 적지 않는다 (`METHODS` · `METHOD_PATTERN`). 생성 규칙(`features/*/lib`)도 같다.

## 전역 스타일 주의

sharedUI 의 전역 CSS 가 `table` / `th` / `td` 를 가운데 정렬 · 큰 글씨 · 테두리로 바꾼다. 도구 화면의 표는 `className="plain-table"` 을 붙여 되돌린다.
