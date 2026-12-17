# 변경 이력

새 항목은 **맨 위**에 추가한다. 형식: `## 날짜 · 커밋 — 제목` 아래에 무엇을 · 왜 · 검증.

## 2026-12-17 · `e3a4359` — 모바일: 실행 테스트는 설정부터 · 아래 실행 버튼 · 화면 이름 줄, 실사용 화면은 필드 이름 그대로

- 왜 (사용자 요청): API 연동 결과 쪽의 "실행 테스트 ▶" 로 오면 API 테스트가 설정이 아니라 결과부터 열림. 모바일 아래 출력 · 테스트 실행 버튼이 작음, 모바일에 지금 화면 이름이 없음. 실사용 화면이 `gunGroupCodes` 같은 필드 이름을 설명("군 그룹 코드 리스트")으로 바꿔 보여 줌.
- 원인: `SplitPanes` 가 "처음 한 번 건너뜀" ref 로 첫 효과를 막았는데, 개발 서버(StrictMode)는 효과를 두 번 실행해 두 번째에 결과로 넘어갔음 (빌드본은 정상).
- 무엇: `SplitPanes` 는 신호 값이 지난번과 달라졌을 때만 넘어감 → 설정 → "테스트 실행 ▶" 을 눌러야 결과로 (PC 와 같은 흐름). kit `StickyActions`(아래 고정 실행 줄, 생성기 · API 테스트 공통) + `buttonScaleVariants` `scale="lg"`(모바일 40px · text-md — 사용자가 고른 크기). App: md 미만 헤더 둘째 줄에 STEP · 화면 이름 · 설명. 실사용 화면 `labelOf` = 필드 이름, 설명은 `title`. 실사용 미리 보기 상자 최대 높이 40rem (사용자 변경).
- 검증: 개발 서버(StrictMode)와 빌드본 모두 420px 에서 "실행 테스트 ▶" → 설정, "테스트 실행 ▶" → 결과. 화면 이름 줄 · 아래 버튼 라이트 · 다크. `npm run verify` 전체 통과, 설명서 이미지 다시 촬영, 콘솔 오류 0.

## 2026-12-17 · `20e2d87` — 공통 UI cva 변형 · 아이콘 · 맨 위로 · 모바일 기준 md · API 테스트 목록 · 실사용 화면 카드

- 왜 (사용자 요청): 공통 UI 스타일을 VariantProps(cva)로 관리, 모바일 기준을 md 미만으로 (폴더블 · 큰 휴대폰), API 테스트 목록에서 모바일 함수명이 꺾이고 ▲▼ 가 작고 "가이드" 글자 버튼이 자리를 차지함, 페이지 맨 위로 버튼, 모바일 입력 | 결과 탭이 위아래와 구분이 안 됨, 실사용 조회 화면은 표 대신 카드(다음 단계 UI 컴포넌트 · 페이지 조립의 기준).
- 무엇: kit 에 cva 변형 — `iconButtonVariants` · `pillVariants`(메서드 · 위치 · 표시 배지) · `sectionVariants` 등 · `noticeVariants` · `segmentTabVariants` · `inputVariants`. `icons.tsx`(App 헤더 아이콘을 옮김) · `IconButton` · `RowActions`(↑↓✕ 선택, children) · `ScrollTopButton`. `MOBILE_QUERY` 767px, 너비로 나누는 `sm:` → `md:`. 탭 띠: 회청색 바탕 · 아래 테두리 · 그림자, 고른 탭 파란 바탕. API 테스트 목록: 함수명 한 줄, 모바일은 설명 · 훅 배지 · 끌기 손잡이 숨김, 가이드 = 책 아이콘, ↑↓✕ 32px (사용자가 고친 레벨 칩 위치 · 목록 높이 포함). 실사용 화면: 목록 · 무한 스크롤 · 상세 모두 카드("항목 : 값" `dl`, 두 방식 같은 마크업), `TableBase` 안 씀. 규칙 · 결정: CLAUDE.md · 스킬 · decisions.md.
- 검증: tsc · FSD 179개 파일 · `npm run verify` 전체 통과. 브라우저 1440px · 420px 라이트 · 다크 — 실사용 화면 표 0 · 카드, 가로 넘침 없음, 맨 위로 동작, 콘솔 오류 0. 설명서 이미지 다시 촬영.

## 2026-12-17 · `44b458d` — 공통 요소 정리 (UI · 상수 · 주소 · 저장소 도우미)

- 왜: 같은 기능 · 형태의 UI · 상수 · 저장소 읽기가 화면마다 따로 있었음. 공통 요소를 먼저 쓰고 중복을 만들지 않는다는 규칙을 정하고(사용자 요청 — CLAUDE.md · dev-generator 스킬 · decisions.md), 지금까지 만든 것 중 겹치는 것을 합침.
- 무엇 (UI, `shared/ui/kit`): `ApiSelect` 를 `choice.tsx` 에서 `ApiSelect.tsx` 로 분리. `MarkBadge`(⚠ 필요 · ⚠ 권장 · ✓ 쌓임 · deprecated — 상단 예시 드롭다운과 `ApiSelect` 가 각자 그리던 배지). `RowActions`(↑↓✕) · `RemoveButton`(✕) — API 연동 파라미터 표 · 상태 · 폼 입력칸 · 고정 값 · URL 분석 닫기. `CopyButton`(잠깐 "복사됨 ✓") — API 테스트 반환값 · 이 화면의 코드.
- 무엇 (상수 · 도우미): `shared/lib/url.ts` (`originOf` · `hostOf` · `stripOrigin`). `entities/api` 에 `METHOD_PATTERN` · `PARAM_TYPE_OPTIONS` · `paramInOptions(method)`(두 기능이 따로 갖던 타입 · 위치 선택지), `model/store.ts`(쌓인 API · 입력 · 설정 읽기 · 쓰기, 기본값 합치기 — API 테스트 · Swagger 연결 · 상태 · 폼 · 미리 보기). API 테스트의 `LEVELS` 는 shared 의 것을 다시 내보냄. 목록은 `architecture.md` "공통 요소".
- 함께: `api-patterns.md` 를 다시 만들어 생성 규칙에 이미 있던 "요청 본문 ≠ 응답" tip 반영.
- 동작이 바뀌는 공통화(저장 상태 훅 · 토스트 · 끌어 놓기 훅 · 따옴표 통일 등)는 확인 후 따로.
- 검증: tsc · FSD 178개 파일, `npm run verify` 전체 통과 (실행 검사 18,593). 설명서 이미지 다시 촬영 — 파라미터 · 입력칸 표 · 예시 배지 그대로. 다크: 상태 · 폼 API 드롭다운 · 가져오기(입력칸 28개) · 입력칸 행 버튼, 1100px · 420px 가로 넘침 없음, 콘솔 오류 0.

## 2026-12-17 · `eb909d7` — ApiSelect 를 상단 예시 드롭다운과 같은 형태로

- 왜: Swagger API 고르기 드롭다운의 펼친 목록이 자리를 차지해 영역 높이가 늘어났고, 배지 모양이 상단 예시 드롭다운과 달랐음 (사용자 요청).
- 무엇: `ApiSelect` 기본 `float` · `singleLine` (닫힌 상자 한 줄, 펼친 목록은 띄움 — 넓이 40rem). 배지 모양 · 순서를 예시 드롭다운과 같게 (⚠ 필요 · ⚠ 권장 · ✓ 쌓임 → 메서드 → 경로). `Section` 은 안의 드롭다운이 열린 동안 overflow-visible.
- 검증: 섹션 높이가 열기 전후 같음, 가로 넘침 없음, 라이트 · 다크.

## 2026-12-17 · `5b4ca58` — API 고르기 드롭다운 공통화 (ApiSelect) · 화면 전환 시 상태 유지

- 왜: 상태 · 폼의 API 드롭다운과 API 연동의 Swagger API 고르기(native select — 긴 항목이 화면 밖으로 넘침)를 같은 모양으로 쓰자는 요청.
- 무엇: `shared/ui/kit/choice.tsx` 에 `ApiSelect` — `DropSelect` 위에 메서드 표시 · 경로 · 배지(⚠ 필요/권장 · ✓ 쌓임 · deprecated). Swagger 고르기는 목록에 주소만, 고른 API 의 summary 는 아래에. 상태 · 폼 API 가져오기도 `ApiSelect`.
- 함께 고침: `SplitPanes`(`kit/swipe.tsx`)가 1100px 위 · 아래에서 다른 구조를 그려, 경계를 넘으면 입력 화면이 다시 만들어지고 고른 값 · 입력 중 값이 사라졌음 (창 크기 변경, 설명서 촬영의 캡처). 두 경우가 같은 구조를 쓰도록 바꿈. 설명서 촬영 스크립트: `pickApi` 도우미, 결과 영역을 `.split` 칸 기준으로 찾기.
- 검증: tsc · FSD 175개 파일 통과. 브라우저 — Swagger 고르기에서 POST 고르기 → 아래 summary · 연동 버튼 켜짐, 촬영(캡처) 뒤에도 고른 값 유지. 상태 · 폼 긴 주소 4개 펼치기 · 고르기 · 가져오기, 1100px · 420px 가로 넘침 없음, 라이트 · 다크, 콘솔 오류 0. 설명서 이미지 다시 촬영.

## 2026-12-17 · `aca1a11` — 개발 서버에 게이트 중계

- 왜: `npm run gate` 는 빌드한 `dist/index.html` 을 띄우므로 소스를 고쳐도 바로 반영되지 않고, `npm run dev` 는 바로 반영되지만 게이트 중계가 없어 Swagger 연결 · 실제 서버 테스트가 안 됐음. 자동 다시 빌드(--watch)는 전체 새로고침이라 화면 상태가 날아가 대신 이 방법을 택함. 프레임 개발은 dev, 실사용은 gate.
- 무엇: `scripts/gate-core.mjs`(`createGate` — `/__gate/*` 처리 · 토큰 주입 · 쿠키 보관)로 분리, `gate.mjs` 는 정적 파일 + 이것. `vite.config.ts` `devGate` 플러그인이 개발 서버에 같은 중계를 붙임 (`apply: 'serve'`), 개발 서버는 `127.0.0.1` 에만. 화면 안내 · 설명서 · README · swagger-gate.md 에 dev 사용 안내.
- 검증: 시험용 API 서버로 dev · gate 둘 다 — 페이지에 토큰, 중계 200, Set-Cookie 보관 후 다음 요청에 쿠키, 틀린 토큰 403, 다른 출처 403. 브라우저(dev): Swagger 화면 "게이트 연결됨", 소스 수정이 새로고침 없이 반영(HMR), 콘솔 오류 0. FSD 175개 파일 통과.

## 2026-12-17 · `d509073` — 메서드별 요청 본문 · 응답 · 파라미터 위치 안내

- 왜: PATCH 에 이어 GET · POST 등 다른 메서드에서도 요청 · 응답 · 파라미터 위치가 헷갈리지 않게 (사용자 요청).
- 무엇: `Hint` 에 `req` · `resp` (`model/hints.ts`, 메서드:용도별) — `BodySection` · `ResponseSection` 아래 한 줄로 보임 (앞 커밋의 변경 API 전용 문장을 이것으로 바꿈). `ParamsSection` 에 path · query · body 뜻 한 줄(`PLACE_NOTE`). 설명서 (6)(7) 메서드별 표 + tip.
- 검증: tsc · FSD 통과, 상품 목록 · 주문 생성 · 상품 삭제 예시로 390px 라이트 · 1400px 다크 확인, 콘솔 오류 0. 설명서 이미지 06 · 08.

## 2026-12-17 · `3e0c956` — 요청 본문 ≠ 응답 안내

- 왜: 상태 변경 예시에서 응답이 요청 본문과 합쳐진 값이어야 하는지 헷갈림 (사용자 질문). 응답은 서버가 처리한 뒤의 결과(바뀐 주문 상세 전체)이고, 요청 값을 화면에 먼저 합치는 것은 낙관적 업데이트임을 적어 둠.
- 무엇: `ResponseSection` 변경 API 안내 한 줄, `OptionsSection` 캐시 직접 갱신 힌트(덮어쓰기 = 응답 / 낙관적 = 보낸 요청 값), 설명서 (6)(7) 비교 표 + tip, 패턴 가이드 mutation 장 tip.
- 검증: tsc · FSD 통과, 390px 라이트 · 1400px 다크에서 응답 안내 · 설명서 표(모바일 카드) 확인, 콘솔 오류 0. 설명서 이미지는 GET 예시로 찍어 변화 없음.

## 2026-12-17 · `42addff` — 툴바 예시 상자 한 줄 · 탭 여백 · 모바일 기준 480px

- 왜: 툴바의 예시 상자가 설명까지 2~3줄이라 도구 버튼과 높이가 안 맞음, 모바일에서 함수명 말줄임이 잦음, 입력 | 결과 탭 줄 여백이 큼 (사용자 요청).
- 무엇: `DropSelect` `singleLine` — 닫힌 상자에서 `.ds-desc` 숨김 · `.ds-row` nowrap · `.ds-label` truncate (펼친 목록은 그대로). `SamplePicker` 모바일 닫힌 상자는 글자 text-xs · 간격 · 화살표 자리 축소 · 묶음 배지(`.sp-group`) 숨김 (sm 이상은 원래대로). 도구 버튼 h-10. `SplitPanes` 전환 줄 위 여백 제거 · 좌우 px-2(sm px-3). 이 프로젝트의 Tailwind `sm` 은 480px 이고 screens 에 raw 가 섞여 `max-sm:` 이 만들어지지 않음 → "기본 작게 + `sm:` 원래" 로 쓰고, `MOBILE_QUERY` 를 479px 로 맞춤(전 639px).
- 검증: 390px 상자 43px = 도구 43px, 툴바 62px, 예시 6개 중 5개 말줄임 없음(가장 긴 PATCH 상태 변경 updateOrderStatus 만 끝이 줄어듦), 펼친 목록 설명 17개 그대로. 1600px 상자 40px 한 줄 · 말줄임 없음. 라이트 · 다크, 콘솔 오류 0. 이미지 03.

## 2026-12-17 · `64d6bf1` — 모바일 입력 | 결과 전환 · 칩 스와이프

- 왜: 모바일에서 출력 · 테스트 실행 뒤 결과가 입력 아래에 있어 한참 스크롤해야 함, 칩이 아래로 쌓여 자리를 차지함 (사용자 요청).
- 무엇:
  - `shared/ui/kit/swipe.tsx` `SplitPanes` — `STACKED_QUERY`(1100px 이하, `.split` 과 같은 값)에서 한 쪽만 보이고 위에 붙은 "입력 | 결과" 전환 줄(`role=tablist`). `showRightKey` 가 바뀌면 결과로(오른쪽에서 슬라이드 `pane-in-right`, 맨 위로), 입력으로 돌아가면 보던 scrollY 복원. `showLeftKey` 로 입력 쪽으로. 넓은 화면은 `.split` 두 칸 그대로.
  - 신호: `useGeneratorWorkspace` 의 `outputSeq`(출력 성공) · `loadSeq`(결과 화면의 예시에서 불러오기), `useApiTester` 의 `runSeq`(테스트 실행 · 시나리오 전체).
  - `ChipSwiper` — `MOBILE_QUERY`(sm 미만)에서 `swiper/react` freeMode `slidesPerView="auto"`, 넘길 칩이 남은 쪽 끝을 mask 로 흐리게, `active` 칩이 보이게 넘김. 넓은 화면은 flex-wrap. `ChipGroup` 전부 · `StackBar` 칩 줄(모바일 끌어 놓기 끔)에 적용.
  - `shared/lib/useMediaQuery`. sharedUI `SwiperSlider` 는 기본 컨트롤러 · console 출력이 있어 칩 줄에 맞지 않아 같은 swiper 라이브러리로 kit 에 작게 만듦.
- 검증: tsc · FSD 통과. 390px: 출력 ▶ → 결과 탭 · scrollY 0, 입력으로 → 위치 복원, 예시에서 불러오기 → 입력 탭, 테스트 실행 ▶ → 결과 탭 · scrollY 0, 칩 줄 높이 24px(전: 여러 줄) · 끝 흐림. 1600px: 전환 줄 없음 · 두 칸 · 스와이퍼 0. 라이트 · 다크, 콘솔 오류 0. 설명서 이미지 변화 없음.

## 2026-12-17 · `c5a940d` — 모바일 최적화 (전수 점검)

- 왜: 모바일에서 헤더 · 툴바 · 쌓인 API 목록 · 좁은 영역이 틀어짐 — 줄바꿈 · 토글로 최적화, 비슷한 영역 전수 점검 (사용자 요청).
- 점검: 390px 로 API 연동 · 상태 · 폼 · API 테스트(실행 결과 · 시나리오 전체 · 사용 가이드) · Swagger · 설명서 · 패턴 가이드 · 메뉴를 구간별로 캡처해 확인.
- 무엇:
  - 헤더: 모바일 제목 한 줄 · 부제 숨김, 버튼 묶음은 모자라면 다음 줄.
  - `PageToolbar` 에 `lead` — 모바일은 lead(예시 드롭다운) + "도구 ▾" 토글, 펼친 뒤 40px 넘게 스크롤하면 자동으로 접힘. sm 이상 · lead 없는 툴바(API 테스트)는 그대로.
  - `Section` 머리: 격자 `[minmax(8rem,1fr)_auto]` — 1줄 제목 | aside, 설명은 모바일에서 아래 한 줄 전체(md 이상은 제목 밑). 문장형 `sub` 는 `desc` 로(상태 · 폼 ①).
  - `StackBar`: 모바일 설명 숨김, 링크 줄바꿈. API 테스트 `Card` 머리 줄바꿈, 목록 행 `flex-wrap`(모바일 설명 숨김), 시나리오 표(모바일 오류 타입 숨김 · nowrap · 가로 스크롤), 응답 타입 검사 표 `min-w-[30rem]`, 실행 기록 줄바꿈(모바일 시각 숨김).
  - 문서 표(`doc-viewer`): 모바일은 행마다 카드("머리글: 내용"), 인라인 코드는 `overflow-wrap:anywhere`(단어 중간에서 끊지 않음).
  - 파라미터 행: 모바일 "필수" 글자, 스위치 · ↑↓✕ 같은 줄, 설명 맨 아래(`order`). `.param-grid` 의 display 가 Tailwind `hidden` 보다 우선해 머리글 줄이 모바일에 보이던 기존 버그 수정.
- 검증: tsc · FSD 통과. 390px 라이트 · 다크 전 화면 가로 넘침 0, 툴바 펼침 → 스크롤 시 접힘 확인, 콘솔 오류 0. 1600px 데스크톱 배치 변화 없음(설명서 이미지는 상태 · 폼 ① 문구 바뀐 18 만 갱신).

## 2026-12-17 · `3d73af2` — 드롭다운 모바일 대응

- 왜: 모바일(390px)에서 예시 상자가 화면 60% 로 막혀 함수명이 글자 단위로 세로로 쪼개지고(높이 180px), 펼친 목록 · 폼 화면 API 선택에서도 긴 함수명 · 주소가 단어 중간에서 끊김 (사용자 제보).
- 무엇: 공통 `DropSelect` 항목 — 줄이 모자라면 label 이 lead 다음 줄로 통째로 (`flex-wrap`, label `min-w-[min(100%,14ch)]`). float 목록은 모바일에서 상자 넓이. `SamplePicker` 는 모바일 `w-full`, sm 이상 가변. 헤더 버튼 `whitespace-nowrap`, 제목 · 부제 `break-keep`. CLAUDE.md 한국어 규칙 강화(진행 메시지 · 이어 하기 뒤 포함).
- 검증: 390 · 360px — 예시 상자 347/320px · 높이 67/62(전 180), 목록 = 상자 넓이, 가로 넘침 0. 폼 화면 API 선택: 주소가 메서드 아래 줄로. 1600px 데스크톱은 전과 같음. 라이트 · 다크, 콘솔 오류 0, tsc · FSD 통과. 설명서 이미지는 데스크톱이라 변화 없음.

## 2026-12-17 · `2629dbf` — 예시 드롭다운 넓이 가변

- 왜: 고정 280px 이라 긴 함수명이 줄바꿈되거나 짧은 API 에 빈 칸이 많음 (사용자 요청).
- 무엇: `SamplePicker` 상자 `w-auto min-w-[200px] max-w-[min(36rem,60vw)]` — 고른 API 에 맞춰 넓이가 바뀜. 펼친 목록은 그대로 40rem.
- 검증: 브라우저 측정 처음 200px · 로그인 252px · 상태 변경 338px · 상품 리뷰 324px, 높이 한 줄(44px), 라이트 · 다크, 콘솔 오류 0.

## 2026-12-17 · `63b3a93` — 이 API 코드만 / 합친 파일 설명을 짧게

- 왜: 화면의 두 보기 설명(무엇 · 언제 · 주의)이 너무 김 — 화면은 직관적으로, 자세한 내용은 설명서에 (사용자 요청).
- 무엇: 카드 한 줄 — "이 API 혼자 — 다른 API 와 연결 없음" / "쌓인 API 와 연결 — 같은 도메인 · 캐시 연결 포함" + 파일 수 · 다른 API 수. 머리에 "자세한 차이 — 설명서" 링크(`menuHref('guide')`). 설명서 표에 "한 줄로" · "다른 API 와의 연결"(캐시 직접 갱신 · 정확한 무효화 키는 합친 쪽만) 행, 두 보기는 코드 보기 방식의 차이이고 실행과 무관하다고 명시.
- 검증: tsc · FSD 통과, 브라우저 라이트 · 다크(카드 전환 · 숫자), 콘솔 오류 0. 이미지 09.

## 2026-12-16 · `5233743` — 예시 드롭다운이 지금 입력의 API 를 선택 상태로

- 왜: 예시를 고른 뒤 상자가 "예시 불러오기…" 로 돌아가 지금 어떤 API 를 편집 중인지 안 보임, 쌓인 API 칩을 눌러도 드롭다운이 따라오지 않음 (사용자 요청).
- 무엇: `SamplePicker` 에 `current`(입력) — 같은 예시 찾기(그대로 같음 → 함수명 · 주소 → 함수명 하나뿐)로 value 를 정함. 펼친 목록의 그 항목에 "✓ 입력 중" (닫힌 상자에서는 `[button_&]:hidden`). 설명서 촬영 스크립트는 툴바 첫 상자로 드롭다운을 찾음.
- 검증: tsc · FSD 통과. 브라우저: 처음 "예시 불러오기…" → 로그인 고름 → 공통 코드 출력 → login 칩 누름 → 상자 "필수 POST 로그인 login", 라이트 · 다크, 콘솔 오류 0. 이미지 03.

## 2026-12-16 · `da4df3f` — 예시 주문 상세(getOrder) 추가

- 왜: 필수 "상태 변경"(`updateOrderStatus`)의 캐시 직접 갱신 대상 `getOrder` 가 예시에 없어 "함께 쌓을 API" 에 "예시 · Swagger 문서에 없음, 직접 입력해 쌓으세요" 가 뜸 (사용자 제보).
- 무엇: 기본 예시에 "GET · 조회 │ 주문 상세" (`GET /api/v1/orders/{orderId}`, `OrderDetail` — 상태 변경 응답과 같은 모양). 예시 17종(필수 8 + 기본 9).
- 검증: verify "함께 쌓을 API" 에 예시끼리 검사 추가 — 예시가 가리키는 캐시 갱신 · 무효화 대상은 모두 예시에 있어야 하고, 상태 변경 + 주문 상세는 경고 없이 응답으로 캐시를 바꿈. 전체 통과. 브라우저: 상태 변경만 쌓기 → 필수 getOrder "예시에서 불러오기" → 출력 → 필수 사라짐 (권장 getOrders 만 남음), 라이트 · 다크, 콘솔 오류 0.

## 2026-12-16 · `4f030c6` — 예시 불러오기 드롭다운 · 이 API 코드만 / 합친 파일 상세 설명

- 왜: 예시 select 에서 어떤 API 인지(함수명) 찾기 어렵고 '필수' 가 눈에 안 띔, "이 API 코드만 · 합친 파일" 의 차이를 파악하기 어려움 (사용자 요청).
- 무엇: 툴바 예시 불러오기를 sharedUI DropDown 으로 (`pages/generator/ui/SamplePicker.tsx` — 예시 이름에서 묶음 · 이름 · 설명을 나누고 입력에서 함수명 · 메서드, [필수] 빨강(`bg-red-30`), ⚠ 필요/권장 맨 위, 고른 뒤 다시 "예시 불러오기…"). `DropSelect` 에 `float`(펼친 목록을 띄움 — 툴바처럼 자리를 차지하면 안 되는 곳). 함께 쌓을 API 의 필수 배지도 빨강. API 를 고르면 두 보기 비교 카드(무엇 · 언제 · 주의 · 파일 수 · 줄 수 · 함께 든 다른 API 수)가 보기 선택을 겸함. 설명서 촬영 스크립트는 `pickSample` 로 예시를 고름.
- 사용 설명서: "이 API 코드만 · 합친 파일" 비교 표(무엇 · 언제 · 어떻게 · 주의 · 예), 예시 드롭다운 설명, 이미지 03 · 09.
- 검증: verify 전체 통과(생성 규칙 변화 없음). 브라우저: 펼친 목록(⚠ 필요 · 필수 GET 내 정보 getMe …), 고른 뒤 상자 초기화, 카드 숫자 · 합친 파일 전환. 라이트 · 다크, 콘솔 오류 0.

## 2026-12-16 · `677acaf` — API 연동: 함께 쌓을 API 안내 · 순서 바꾸기 · 응답 필드로 캐시 채우기

- 왜: "캐시 직접 갱신 대상 getMe 이(가) 함께 쌓여 있지 않습니다 — 먼저 쌓으세요" 를 보고 어떤 API 를 어떻게 쌓을지 알기 어려움, 순서가 중요한지 불분명 (사용자 요청). 분석: 생성은 목록 전체에서 대상을 찾으므로 순서와 무관 — 문구가 잘못. 또 예시 "로그인 (내 정보 캐시 채우기)" 이 getMe 를 쌓아도 "응답 타입이 달라 덮어쓸 수 없습니다" 로 실제로는 채우지 못함 (사용자 지적).
- 무엇: `stackNeeds` (필수 = 캐시 직접 갱신 대상, 권장 = 무효화 대상) → 쌓인 목록 아래 ⚠ 함께 쌓을 API + 불러오기 (Swagger 문서 → 예시, 함수명으로), 예시 목록 · Swagger 드롭다운 ⚠ 필요/권장 맨 위. 칩 끌어 놓기 · 고른 칩 ◀ ▶ 순서 바꾸기 (바로 다시 생성 · 알림). setData 는 응답 안 같은 모양 필드로도 채움 (`setQueryData(key, data.member)`), 안 되면 이유 · 대안을 설명하는 경고. 문구 "먼저" → "함께 (순서 상관없음)". `save()` 가 저장 이벤트(`onSaved`)를 보내 Swagger 드롭다운의 ✓ · ⚠ 가 출력 직후 바로 맞게 (전에는 한 박자 늦음).
- 사용 설명서: 쌓기(순서 바꾸기 · 함께 쌓을 API) · 캐시 직접 갱신 · 자주 묻는 질문 2개(두 경고 설명), 이미지 09 · 10 (10 은 칩까지 찍게). 패턴 가이드 문구.
- 검증: verify 전체 통과 — 새 검사 "함께 쌓을 API"(필수 · 권장 찾기, 두 순서의 변경 훅이 같음, member 로 채움 · L4 · L5 · FSD · 평면), 실행 검사 17,836개(+12: 내 정보 캐시가 로그인 응답의 member 로 바뀌는지). 브라우저: 예시 로그인 → 안내 → 불러오기 → 쌓기 → 안내 · 경고 사라짐, ◀ · 끌어 놓기 순서, Swagger 문서(삭제 + 무효화 대상 목록) → ⚠ 권장 · Swagger 문서에서 불러오기 → 사라짐. 라이트 · 다크, 콘솔 오류 0.

## 2026-12-16 · `c7a6ab8` — API 연동: 폴더 구조 4가지 (FSD 기본) · 트리 접기 (구조 개편 B단계)

- 왜: 프레임이 FSD 를 전제로 하는데 생성 파일은 평면(model · api/index.ts · queries) 경로였음. 사용자 결정: api 폴더는 요청 함수만, 훅 · 타입은 model, 상수는 config, 도우미는 lib, FSD 기본 + 실무에서 흔한 구조를 고를 수 있게 (나중에 프레임 전체 "처음 구조 고르기" 가 같은 표를 씀). 트리의 "전체 합본 · 파일 N개" 를 눌러 접기 (사용자 요청).
- 무엇: `shared/config/structure.ts` 규칙표(FSD · 도메인 폴더형 · 레이어형 · 평면), `ApiSettings.structure`(기본 fsd). 평면이 아니면 `splitFiles()` — 도메인마다 타입 · 요청 함수 · 훅, L5 엔드포인트 상수(config, export) · 타입 가드(lib), L4+ ApiResponse · L5 warnShape 공통 파일, 공개 API `index.ts`. import 는 `shared/lib/modulePath` 가 경로에서 계산. API 테스트 로더 · 실사용 화면 경로도 같은 규칙. 출력 패널 "생성 파일" 위 구조 칩(생성기 플러그인 `FilesAside`), ⚙ 설정에도. 평면에서만 import 경로 설정칸. 패턴 가이드는 평면으로 고정(코드 모양 설명).
- 남은 일: 2단계 상태 · 폼은 아직 1단계를 평면으로 생성해 가져온다 (C단계).
- 검증: verify 전체 통과 — 케이스 545개 · 실행 검사 17,824개(FSD 전체 + 다른 세 구조 대표 쌓기, 다른 도메인 대상 캐시 갱신 포함), 상태 · 폼 462 조합 / 2,810개, FSD 171개 파일. 브라우저: 4개 쌓기 FSD 12개 · 도메인 폴더형 12개 · 레이어형 9개 · 평면 7개 파일, 접기 · 고른 파일 한 줄, API 테스트 L3 · L5 실행 성공 · 실사용 화면(`src/entities/product/ui/ProductsView.tsx`). 라이트 · 다크, 콘솔 오류 0.

## 2026-12-16 · `9bbc53d` — API 연동: 출력 파일 폴더 트리 · 쌓인 API 고르기 (구조 개편 A단계)

- 왜: API 를 여러 개 쌓아 출력하면 파일 탭이 한 줄 가로 스크롤로 늘어나 어느 파일이 어느 API 것인지 구분이 안 됨 (사용자 요청). 이어서 B단계(폴더 구조 4가지 — FSD 기본 · 도메인 폴더형 · 레이어형 · 평면, import 를 경로에서 계산) · C단계(2단계 상태 · 폼)를 진행.
- 무엇: 쌓인 API 칩 앞 **전체**, 칩을 누르거나 출력하면 그 API 를 고른 상태(작업 영역 `focus`) — **이 API 코드만**(`focusResult` = 그 API 하나만 생성) / **합친 파일**(`OutputFile.items` 로 그 API 가 든 합본만). 파일 탭 대신 **생성 파일 · 넣을 경로** 폴더 트리(`FileTree` — 한 자식 폴더는 한 줄로, 줄 수 · 들어 있는 API, 맨 위 전체 합본), 코드 위 넣을 경로 · **경로 복사**. 상태 · 폼(쌓기 없음)도 같은 트리.
- 사용 설명서: 출력 · 쌓기 문장, 이미지 01 · 02 · 09 · 10 · 20.
- 검증: verify 전체 통과(생성 코드 변화 없음 — 실행 검사 14,161개 · 상태 · 폼 462 조합 / 2,810개, FSD 168개 파일). 브라우저(실제 마우스) — 2도메인 4개 쌓기: 출력 직후 마지막 API 파일 3개, 전체 7개(파일마다 API 표시), 칩 → 그 API 3개, 합친 파일 → 합본 3개, 파일 고르기 → 넣을 경로, 상태 · 폼 트리 6개. 라이트 · 다크, 콘솔 오류 0.

## 2026-12-16 · `1ea3917` — API 테스트 · 상태 · 폼: API 사용 가이드 팝업

- 왜: API 를 가져와 호출 · 출력할 때 필수 값 · 입력 값을 파악하기 어려움 — 분석한 데이터로 설명서를 팝업으로 띄워 보고 따라 입력 · 테스트 · 출력하게 (사용자 요청).
- 무엇: `entities/api` `lib/guide.ts`(`buildApiGuide` · `checkGuideValue` · `ruleTexts` · `descOptions`) + `ui/ApiGuideModal.tsx`. 한눈에 보기(조회 / 변경 · 필수 · 선택 개수 · 응답 모양 · 예시 요청 주소) · 따라하기(화면별) · 꼭 넣을 값 / 선택 값 표(들어가는 곳 · 타입 · 설명 · 규칙 문장 · 선택지 · 규칙에 맞는 예시 값 · 비워 두면) · enabled 조건 · 본문 · 응답 필드 · 응답 예시.
- API 테스트: 목록 행마다 **가이드**, ② 요청 값 **사용 가이드**. 팝업의 **지금 넣은 값** 열(본문 필드는 본문 JSON 안 값) · **예시 값으로 채우기**. 입력칸 안내에 규칙 · 선택지, 규칙에 맞지 않는 값 한 줄 안내 + "사용 가이드에서 보기".
- 상태 · 폼: "가져온 API" 옆 **사용 가이드** — 필수 · 규칙 · 선택지 · 라벨은 ③ 입력칸 설정(`overrides`), ④ 값은 '입력칸 없음'.
- 만들다 더한 것: 선택지가 없어도 설명에 `'latest' | 'price'` 처럼 적힌 값으로 예시 고르기(점검에는 안 씀), 스키마 없이 예시로 짐작한 본문 필수 여부를 요약에 알림, 객체 배열에는 "쉼표로 구분" 을 안 붙임.
- 사용 설명서: API 테스트에 "사용 가이드" 절 · 이미지 14b, 이미지 14 · 18, 상태 · 폼 문장.
- 검증: verify 전체 통과 — 사용 가이드 검사(API 26개 · 예시 값 62개 · 단위 점검 13개), API 실행 검사 14,161개, 상태 · 폼 462 조합 · 2,810개, FSD 167개 파일. 브라우저(실제 마우스) — 가이드 열기 · 예시 값으로 채우기 → "모두 규칙에 맞습니다", 규칙 있는 API 에 size=500 → 요청 값 아래 "100 이하여야 합니다" · 팝업 빨간 줄, 상태 · 폼 팝업은 ③ 규칙(가격 · 정수 · 0 ~ 10000000) 반영, 검색 · enabled 조건 따라하기. 라이트 · 다크, 콘솔 오류 0.

## 2026-12-16 · `fd69881` — 상태 · 폼: enabled 조건(enabledBy) 조회 API 도 검색 폼 · 목록으로

- 왜: 1단계에서 `enabledBy`(예: accessToken)를 넣은 조회 API 를 가져오면 "아직 검색 폼을 만들 수 없습니다" 로 막혀, 조건을 비웠다가 나중에 손으로 다시 넣어야 했음. 막은 이유는 "그 값을 어디서 가져올지 모른다" 하나 — 사용자와 정해 화면 props 로 받게 함.
- 무엇: `Ctx.gate` · `gateProps` — `{Name}View` 가 `{Name}ViewProps` 로 받아 `…Inner` · `{Name}Result` 로 넘김. L2~3 은 `to{Name}Args(data, 조건)` 가 1단계 위치 인자 자리(필수 뒤 · 선택 앞)에 끼움(`argShape` `from: 'gate'`), L4+ 는 훅 두 번째 인자, 목록 모드는 `useXxx(조건)`, L1 은 `enabled: !!조건`. 검증 막기 제거. 미리 보기는 props 로 `'test'` 를 넘기고 안내 줄.
- UI: ① API 가져오기 머리 오른쪽에 **1단계 API 연동 ▶** 링크(늘 보임 — 사용자 요청), 가져온 API 에 enabled 조건 안내. 사용 설명서 문장 · 이미지 18 갱신.
- 예시 2개: 검색 조건 │ 내 주문 검색(필수 year · 선택 status · page + accessToken), 목록 │ 내 쿠폰 목록.
- 검증: verify 전체 통과 — 상태 · 폼 462 조합 tsc · 실행 검사 2,810개, API 실행 검사 14,161개, FSD 165개 파일. 브라우저 — 내 주문 검색 L3 미리 보기에서 연도 입력 · 검색(실제 마우스) → `GET …/orders/me?year=2025` 200 · 결과 표시, 내 쿠폰 목록 그려짐, 1단계 링크 클릭 → API 연동 화면. 라이트 · 다크, 콘솔 오류 0.

## 2026-12-16 · `6801e35` — 상태 · 폼: API 선택 목록은 주소만

- 왜: 목록에서는 주소로 고르고, 설명은 고른(가져온) API 에서만 보면 됨 — 사용자 요청.
- 무엇: ① API 가져오기 드롭다운 항목은 메서드 · 주소만(`DropSelect` 의 `desc` 를 안 넘김). 가져오면 아래 "가져온 API" 에 주소와 설명(작게).
- 검증: FSD 검사 통과, 브라우저 — 펼친 목록에 주소만, 고르기 · 가져오기 후 주소 · 설명 표시, 1100px · 420px 가로 넘침 없음, 라이트 · 다크, 콘솔 오류 0.

## 2026-12-16 · `0213a5c` — 상태 · 폼: API 선택을 DropDown 으로

- 왜: ① API 가져오기의 native select 는 option 이 "메서드 주소 — 설명" 한 줄이라, 주소 · 설명이 길면 화면(해상도) 밖으로 넘쳐 설명이 잘렸음.
- 무엇: `shared/ui/kit/choice.tsx` 에 `DropSelect` (sharedUI `DropDown` 래퍼) — 항목마다 `lead`(메서드) · `label`(주소, 고정폭) + 밑에 작은 `desc`(설명), 길면 줄바꿈. 펼친 목록은 떠 있지 않고 자리를 차지해 `Section`(overflow-hidden) 안에서도 잘리지 않음, 목록 최대 높이 18rem. "가져온 API" 줄도 주소 밑에 설명을 작게. 사용 설명서 문장 · 이미지 갱신.
- 검증: verify 전체 통과(FSD 165개 파일 · 실행 검사 14,161개 · 상태 · 폼 378 조합 / 2,474개). 브라우저 — 긴 주소 · 설명 API 를 더해 4개: 펼치기 · 고르기(실제 마우스) · 가져오기 → 입력칸 채워짐, 1100px · 420px 모두 가로 넘침 없음, 라이트 · 다크, 콘솔 오류 0.

## 2026-12-16 · `ce19ada` — API 테스트: 쌓인 API 빼기(✕)

- 왜: API 테스트의 ① 테스트할 API 에서 순서는 바꿀 수 있었지만(끌어 놓기 · ▲ ▼) 빼려면 "API 연동" 으로 돌아가야 했음.
- 무엇: 각 행 오른쪽 ✕ (`useApiTester.removeApi`) — "API 연동" 쌓인 목록 칩의 ✕ 와 같이 확인 창 없이 뺀다. `api-query:stack` 에 저장되어 "API 연동" 칩 · 출력에도 반영. 다 빼면 현재 입력으로 돌아가고, 고른 API 를 빼면 첫 API 가 선택된다. 안내 문구 · 사용 설명서 문장 · 이미지 갱신.
- CLAUDE.md: 작업 중 진행 메시지도 한국어로 쓰는 규칙 추가.
- 검증: verify 전체 통과(실행 검사 14,161개 · 상태 · 폼 378 조합 / 2,474개). 브라우저 — 3개 쌓고 두 번째 ✕(실제 마우스) → 2개, `api-query:stack` 2개, "API 연동" 칩 2개. 라이트 · 다크, 콘솔 오류 0.

## 2026-12-15 · `8c4a613` — 상태 · 폼: 입력칸 없는 조회는 목록 화면으로

- 왜: 파라미터 없는 GET 조회(지역 · 카테고리 목록 같은 고르기용)를 가져오면 입력칸이 0개인데, 검증이 종류와 상관없이 "③ 입력칸이 하나 이상 있어야 합니다." 를 요구해 출력이 막혔음. 폼은 필요 없지만 "목록 → 하나 고르기" 화면 상태는 필요한 경우.
- 무엇: 검색 조건 + 입력칸 0개 = 목록 모드(`Ctx.list`, `lib/genList.ts`). 폼 모델 · 폼 훅 없이 화면 상태(`selectedKey` · `select` · `reset`, 5가지 방식) + 목록 화면. 응답에서 배열 · 키 · 라벨 필드를 골라 그리고, 못 찾으면 응답을 그대로 보여 줌(경고). L1 한 파일, L5 고른 항목 보관 · 복원. 이름은 단수형 + List(getOrderStatuses → OrderStatusList). 입력 화면 ③ 안내 · ② 이름 힌트, 미리 보기 주소 막대 숨김. 입력 폼은 그대로 입력칸 1개 이상 필요.
- 예시 2개 추가: 목록 │ 카테고리 목록(배열 응답) · 주문 상태 목록(응답 안 items 배열).
- 검증: verify 전체 통과 — 상태 · 폼 378 조합 tsc, 실행 검사 2,474개(목록 모드: 폼 파일 없음 · 화면 파일 · createSlice · zustand select · reset). 브라우저 — 목록 2개 × 21 조합(L1 + L2~5 × 화면 상태 5) 행 고르기 → "고른 항목" 반영, L5 화면 다시 열기로 복원, 입력칸 검증 오류 안 뜸. 기존 미리 보기 252 조합 회귀 없음. 라이트 · 다크, 콘솔 오류 0. FSD 165개 파일.

## 2026-12-15 · `dd809d1` — 상태 · 폼: 미리 보기 (생성된 화면을 실제로 그려 보기)

- 왜: 2단계는 코드만 나와서 검증 규칙 · 오류 문구 · 제출 흐름을 눈으로 확인할 길이 없었음 (API 테스트의 "실사용 화면" 같은 것). 화면 모양(sharedUI)은 3단계 몫으로 두고, 2단계는 생성된 동작을 확인하는 데 집중.
- 출력 패널 "보기 — 코드 / 미리 보기" (`Generator.Preview`, `GeneratorPage` 가 마지막 출력 입력 `generatedInput` 을 넘김). `widgets/form-preview`: 같은 레벨의 1단계 코드 + 상태 · 폼 코드를 API 테스트 로더(`makeLoader`)로 불러와 `…View` 를 렌더. Redux 방식은 store Provider, `next/navigation` 흉내(주소 막대 · 뒤로), 목 서버 시나리오(서버 검증 오류 400 은 `createEnv` 의 새 `override`), 요청 기록, L5 화면 다시 열기 · 처음부터, 오류 경계.
- 번들 1,222KB → 1,560KB (gzip 445KB) — zod · react-hook-form · Redux Toolkit · react-redux · zustand 가 앱에 들어감.
- 문서: form-generator.md 미리 보기 절 · architecture · roadmap · README, 사용 설명서 "상태 · 폼" 장에 미리 보기(이미지 1장 추가, 22장).
- 검증: 브라우저 — 예시 4개 × 레벨 · 폼 방식 · 화면 상태 168 조합 모두 오류 없이 그려짐. 상품 등록 L4 (useState · react-hook-form 둘 다): 변경 없으면 등록 막힘 → 빈 칸 검증 문구 → 올바른 값 등록 → 저장 1번, 서버 검증 오류가 상품명 칸 아래에. L5 화면 다시 열기로 작성 중 값 복원. 상품 검색 L3 react-hook-form + React Query 만: 검색 → 주소 `?categoryId=3&keyword=…` · 결과, 초기화 → 주소 · 결과 비움, ← 뒤로 → 조건 · 입력칸 · 결과 복원. 라이트 · 다크, 콘솔 오류 0. verify 전체 통과(1단계 14,161 · 상태 · 폼 294 조합 / 2,300). FSD 164개 파일.

## 2026-12-15 · `39973b5` — 2단계 상태 · 폼 생성기

- 왜: 메뉴 2단계 "상태 · 폼" 이 준비 중이었음. 1단계에서 만든 API 훅을 화면의 입력 · 검색 폼으로 바로 잇기 위해 (결정은 decisions.md 2단계 행).
- `features/form-codegen`: 쌓인 API(`api-query:stack`)를 가져와(`formFromApi`) 입력칸 · 규칙(Swagger 값 제약) · 선택지를 채우고, 입력 폼(1단계 변경 훅) / 검색 조건 폼(결과 컴포넌트에서 1단계 조회 훅)을 L1~L5 로 만든다. 출력 방식 탭 — 폼 방식 2(직접 useState · react-hook-form + zod) × 화면 상태 5(createSlice · zustand · createContext · Redux Toolkit + React Query · React Query 만). 화면 상태는 방식이 달라도 같은 모양의 `use{Name}Screen()`.
- 요청 값 타입은 1단계 훅 · 함수 타입에서 꺼낸다(`Parameters<…>`) — 레벨별 인자 모양(위치 인자 · Params 객체 · 본문 하나)을 따로 맞추지 않아도 됨. L3 URL 쿼리는 Next.js `next/navigation`.
- 폼 모델(`FormInput` 등)은 이 생성기만 쓰므로 `entities` 가 아니라 슬라이스 안(`model/types.ts`)에 둠 — entities 끼리는 서로 가져올 수 없음.
- 프레임: `Generator.variants`(출력 방식 탭, `{genId}:variants` 저장) · `emptyGuide`, 쌓인 목록에 "폼 만들기 ▶" 링크. devDependencies: zod · react-hook-form · @hookform/resolvers · @reduxjs/toolkit · react-redux · zustand(생성 코드 검사용).
- 만들면서 실행 검사로 잡은 것: react-hook-form 쪽 배열 원소 오류가 `statuses.0` 경로에 붙어 화면의 `errors.statuses` 에 안 나옴 → 배열 칸 하나의 오류로. 뒤로 가기로 URL 조건이 바뀌어도 입력칸이 그대로 → L3+ 검색 폼이 `initial` 변화를 따라감.
- 문서: form-generator.md(새로) · architecture · testing · roadmap · README · 스킬 · 사용 설명서 "상태 · 폼" 장(이미지 3장). 설명서 촬영 도우미가 링크(`<a>`)도 누르게 고침 (`fe91fef` 뒤로 "실행 테스트 ▶" 가 링크라 촬영이 멈췄음).
- 검증: verify-form — 예시 7개 × L1~5 × 2 × 5 = 294 조합 tsc 통과, 실행 검사 2,300개 통과. verify 전체 통과(1단계 실행 검사 14,161개). FSD 160개 파일 통과. 브라우저 라이트 · 다크: 가져오기 → 입력칸 9개 · 출력 → 파일 · 출력 방식 칩 · react-hook-form 전환 · context 파일 · L1 안내, 설명서 새 장 · 열기 링크, 콘솔 오류 0. 설명서 이미지 21장 다시 촬영.

## 2026-12-15 · `1986674` — Swagger 변환: 값 제약과 파라미터 선택지 보관

- 왜: 2단계 "상태 · 폼" 의 검증 규칙(필수 · 범위 · 길이 · 형식)을 Swagger 에서 가져오려면 검증 키워드가 필요한데, 변환이 버리고 있었음.
- `entities/api` `ValueRules` · `Shape` 원시 값 / 배열 `rules` · `ParamRow.rules` · `ParamRow.enum`. `swagger-import` `rulesOf`(3.0 · 3.1 exclusive 둘 다, 2.0 파라미터). 타입 출력 · `signature` 는 그대로.
- 예시 문서: 상품 등록 본문에 길이 · 범위 · 패턴 · email 형식, 목록 page · size 범위, 검색 keyword 길이 · priceRange 개수. decisions.md 에 2단계 결정(입력 · 검색 폼, useState · react-hook-form + zod, 상태 관리 5가지 탭, Next.js, 서버 오류 모양). swagger-gate.md.
- 검증: verify "Swagger 값 제약" 9개 — 고치기 전 9개 모두 실패, 고친 뒤 통과. verify 전체 통과(실행 검사 14,161개).

## 2026-12-15 · `fe91fef` — 화면 이동 버튼을 sharedUI ButtonLink(tag a) 링크로

- 왜: 화면 이동만 하는 것도 `Button onClick` 으로 만들어져 있었음 → 링크(`<a>`)로 써야 의미가 맞고, Ctrl+클릭 · 새 탭 · 주소 복사가 됨.
- `menuHref(id)` = `#/메뉴id` (`shared/config/storage.ts`), 래퍼 `ToolLink`(보조 버튼 모양 `ButtonLink tag="a"`). `App` 은 `hashchange` 로 `goTo` 후 해시를 지우고, 시작할 때 해시가 있으면 그 메뉴로 연다.
- 바꾼 곳: 헤더 제목 · 설명서, 메뉴 서랍 항목(아이콘 목록 같은 도구 팝업은 버튼), 문서 화면 "… 열기 ▶", 쌓인 목록 "실행 테스트 ▶"(누를 때 지금 API 를 테스트 선택으로 저장), API 테스트 "← 이전 화면"(기본 주소 API 연동, 그냥 누르면 직전 화면). 저장 등 다른 일을 하고 이동하는 "쌓고 API 연동으로 ▶" 는 버튼 + 이벤트 그대로.
- ButtonLink 버튼 변형의 크기(sm · md · lg 높이 · 글자) · 밑줄을 걷어 내 모양 유지 — 헤더 높이 59px · 로고 줄 높이 · 헤더 버튼 30px 가 바꾸기 전과 같음 (좁은 화면에서 "설명서" 가 두 줄로 꺾이던 것도 없어짐).
- architecture.md · dev-generator 스킬(이동만 하는 버튼은 링크).
- 검증: 실제 마우스 클릭으로 설명서 → Swagger 연결 열기 → 제목(API 연동) → 설명서 → 메뉴 서랍 API 테스트(서랍 닫힘) → ← 이전 화면(설명서), 도구 항목은 팝업 · 메뉴 유지, 매번 해시 지워짐. `#/swagger` 로 시작 → Swagger 연결. 예시 출력 후 "실행 테스트 ▶" → API 테스트 · 선택 API 저장. 라이트 · 다크, 콘솔 오류 0. 폭 420 · 700 · 1000 · 1500 크기 비교. tsc · 빌드 · FSD 통과.

## 2026-12-15 · `1c0678e` — 헤더: 왼쪽 위 제목을 누르면 API 연동으로

- 왜: 다른 화면(설명서 · API 테스트 등)에서 주 작업 화면으로 바로 돌아갈 길이 메뉴뿐이었음.
- `app/App.tsx`: 제목 영역(제목 · 부제)을 버튼으로, `goTo(API_QUERY_ID)` — 지나온 화면 기록에 남음. 마우스를 올리면 제목이 밝은 파랑. 설명서 화면 구성 · architecture.md.
- 검증: 설명서 화면에서 제목을 실제 마우스로 클릭 → 메뉴 저장값 api-query, 헤더가 STEP 1 API 연동. 라이트 · 다크 모두 평소 흰색 · 올리면 파랑, 콘솔 오류 0. 빌드 · FSD 통과.

## 2026-12-15 · `28cf561` — 설명서: 최근 API 테스트 · Swagger 변경 안내 추가

- 왜: 앱 안 사용 설명서에 `cce2e12`~`0a0aeb7` 의 변경(Swagger example 채우기 · 시간 제한 · 파싱 오류 안내)이 빠져 있었고, 실제 서버에서 겪은 증상(값 없음 · 500 · 빈 본문 · 시간 초과)의 대처가 없었음.
- `content.ts`: Swagger 장 경고에 example 채우기(예전에 쌓은 API 는 다시 쌓기), API 테스트 장 (3) 서버에 시간 제한, 오류 카드에 파싱 오류 구분, 자주 묻는 질문 4줄 · 요약.
- 바로잡음: `7302307` 항목의 "왜" — 그때 본 검색 POST 500 은 서버 쪽 검색 엔진 연결 끊김이었고 요청 본문 · 시간 제한 때문이 아니었음.
- 검증: 빌드 · FSD 통과. 설명서 화면 라이트 · 다크에서 추가 문구 7곳 확인, 콘솔 오류 0. 화면 이미지는 바뀐 화면이 없어 그대로.

## 2026-12-15 · `0a0aeb7` — API 테스트: JSON 파싱 오류를 받은 본문으로 구체화

- 왜: 서버가 2xx 로 본문을 비워 보내면(NestJS 핸들러가 null · undefined 반환 시 201 + 빈 본문) 생성 코드의 `response.json()` 이 "Unexpected end of JSON input" 을 던지는데, 안내가 "HTML 이나 빈 본문" 으로 뭉뚱그려져 있었음.
- `runTest.ts` `refineParse`: 마지막 응답 본문을 보고 빈 본문(상태 · 원인 · 빈 본문을 null 로 읽는 처리 예시) · HTML · 그 밖의 글자(앞부분)로 나눠 안내. testing.md.
- 검증: 201 + 빈 본문 · 200 + HTML 을 보내는 로컬 서버로 실행 → 각각 맞는 제목 · 원인. 라이트 · 다크, 콘솔 오류 0. verify 전체 통과.

## 2026-12-15 · `7302307` — Swagger 변환: 스키마 example 로 구조 · 예시 값 채우기

- 왜: 요청 본문 예시가 Swagger 의 example 을 버려 필수 배열이 `[{}]`(항목 `{ type: object }` 에 속성 없음), 원시 값 배열이 `["필드이름"]` 으로 나갔음. (바로잡음: 이때 본 검색 POST 의 HTTP 500 은 이 본문 때문이 아니라 서버 내부의 검색 엔진 연결 끊김이었음 — 응답 본문의 스택으로 확인. `4a08394` 의 시간 제한도 그 500 의 원인은 아니었음. 두 변경은 각각의 문제를 고친 것으로 유효.)
- `swagger-import/lib/schema.ts` `fillFromExample`: 배열 · 객체 스키마의 example 로 속성 없는 객체 · 항목 타입 없는 배열의 구조를 추론하고 원시 값 · 배열 항목에 예시 값을 넣음. 항목 속성을 배열 쪽에 적은 스키마는 항목 속성으로 읽음. 응답 쪽도 같은 규칙(예: 속성 없는 객체 필드가 예시 모양으로).
- 예시 문서 `SearchDTO` 에 `brands` · `filter` 추가, verify "Swagger 예시 값" 검사 3개 — 고치기 전 코드에서 3개 모두 실패 확인. swagger-gate.md.
- 검증: 로컬 Swagger 문서의 해당 API 본문 예시가 문서의 example 값으로 채워짐(항목 속성 포함). verify 전체 통과(실행 검사 14,161개).

## 2026-12-15 · `d5bb2a9` — API 테스트: 실제 조회 응답이 타입과 다르면 자동 보정

- 왜: Swagger 문서(`{ userId, userName }`, 둘 다 선택)와 실제 응답(`{ user: {…}, token }`)의 필드가 달라도 "선택 필드 없음 = 일치" 로 보여 `59f905d` 의 배열 보정이 돌지 않았고, 실사용 화면엔 `-` 만 나왔음.
- 실제 서버 · 조회 실행 시 누락 · 타입 다름 · 타입에 없는 필드가 하나라도 있으면 `useApiTester.fixFor` 로 고쳐 다시 생성 · 다시 실행: 배열로 감싸면 맞으면 `asArrayFix`, 아니면 `fromBody` + `keepDocs` (받은 구조 기준, Swagger 의 같은 이름 필드 설명 · 타입 이름 · null 가능을 옮김, null · 빈 배열 요소는 Swagger 타입, Swagger 에만 있는 필드는 선택으로 — 이름이 하나도 겹치지 않는 객체는 Swagger 쪽을 버림). 반영 버튼(변경 API)도 같은 규칙.
- 설명서 · testing.md · README.
- 검증: 로컬 Swagger 문서의 해당 API 입력 + 같은 모양의 더미 응답을 보내는 로컬 서버 → 자동 보정 안내 · ✓ 성공, 실사용 화면에 token · user(userId · userName) · payload(4개) 전부, Swagger 에만 있던 최상위 userId · userName 은 사라짐. 배열 보정(필드 설명 유지) · 필드 타입 차이 자동 보정 회귀 확인. 라이트 · 다크, 콘솔 오류 0. FSD · tsc 통과.

## 2026-12-15 · `4a08394` — API 테스트: 실제 서버 시간 제한 분리 (3초 → 25초)

- 왜: 목 서버 "시간 초과" 시나리오를 빨리 보려고 둔 ky 시간 제한 3초(실행 제한 6초)가 실제 서버에도 걸려, 3초 넘게 걸리는 검색 POST 가 `TimeoutError` 로 실패했음. 게이트는 POST 본문 · content-type 을 제대로 중계함(직접 확인).
- `model/constants.ts` `timeoutsFor(mode)`: 목 ky 3초 · 실행 6초, 실제 ky 25초 · 실행 30초 (게이트 중계 제한 30초보다 짧게 해 ky 의 TimeoutError 로 보이게). `env.ts` · `runTest.ts` · `classify`(어느 서버 · 몇 초인지 안내) 가 사용.
- testing.md.
- 검증: 4초 뒤 응답하는 로컬 서버에 POST(조회 · 변경) 실행 → 둘 다 ✓ 성공, 본문 · 쿼리 그대로 도착. 게이트(별도 포트)로 POST 중계 4초 응답도 확인. 라이트 · 다크, 콘솔 오류 0. verify 전체 통과.

## 2026-12-15 · `59f905d` — API 테스트: 객체라던 조회 응답이 배열이면 자동 보정

- 왜: `cce2e12` 의 반영 버튼을 눌러야만 고쳐졌고, 받은 본문으로 바꾸면 Swagger 필드 설명(표 제목)이 사라졌음. 목록 응답을 객체로 적은 Swagger 문서에서는 실사용 화면이 `data.필드` 로 읽어 값이 비었음.
- 실제 서버 · 조회 실행 시 생성 타입이 객체인데 데이터(래퍼 해제 후)가 객체 배열이면 `pages/api-test/lib/fixResponse.ts` `asArrayFix` — 응답 예시를 배열로 감싸고 `schema.response.shape` 도 배열로 바꿔 저장, 다시 생성해 한 번 더 실행, 결과 위에 안내(`RunResult.autoFixed`). 반영 버튼도 같은 규칙, 그 밖의 차이는 받은 본문(`fromBody`).
- 설명서 · testing.md · README.
- 검증: 실제 Swagger 문서의 해당 API 에 보정을 적용해 생성한 화면 코드가 `rows.map` 표 + Swagger 설명 열 제목. 브라우저: 배열을 보내는 로컬 서버로 실행 → 자동 보정 안내 · ✓ 성공 · 저장값 배열 · 설명 유지, 실사용 화면 표에 값(2건, null 은 -, 배열은 쉼표). 필드 타입만 다른 경우는 버튼으로 반영 → 다시 실행 ✓. 라이트 · 다크, 콘솔 오류 0. FSD · tsc 통과.

## 2026-12-15 · `cce2e12` — API 테스트: 받은 응답을 응답 예시로 반영

- 왜: Swagger 문서가 응답을 객체 하나로 적었는데 실제 서버는 목록(배열)을 돌려주는 API 에서, 실사용 화면이 `data.필드` 로 읽어 값이 하나도 찍히지 않았음 (타입 · 화면 코드는 응답 예시 기준으로 만들어지므로).
- 응답 타입 검사 카드: 실제 서버 결과가 타입과 다르면 **받은 응답을 응답 예시로 반영** 버튼 — 마지막 2xx 응답 본문(공통 래퍼 포함, 배열 앞 20개)을 그 API 의 응답 예시로 `api-query:stack`(없으면 `api-query:input`)에 저장 (`useApiTester.applyRealResponse`). 응답 전체 모양부터 다르면 기대 · 받은 값을 따로 안내.
- 실사용 화면 탭: 그 실행의 실제 응답이 타입과 달랐으면 "값이 비어 보일 수 있다" 안내.
- 설명서(API 테스트 장) · testing.md · README.
- 검증: 배열을 돌려주는 로컬 서버 + 객체 응답 예시로 실행 → 경고 · 응답 전체 모양 안내 · 실사용 화면 안내 → 반영 → 저장값이 배열 → 다시 실행하면 ✓ 성공, 실사용 화면 표에 값 (null 은 -, 배열은 쉼표). 라이트 · 다크. 콘솔 오류는 반영 전 옛 화면 코드가 배열을 객체로 읽다 멈춘 것(오류 상자가 잡음)뿐. FSD · tsc 통과.

## 2026-12-15 · `a75d782` — 버튼 크기 맞춤

- 왜: 주요 실행 버튼(PrimaryButton, size lg · 굵게)이 옆의 보조 버튼보다 커서 한 줄에 놓이면 높이 · 글자 크기가 어긋났음.
- `shared/ui/kit/buttons.tsx` PrimaryButton: size auto, 굵은 글씨 제거. API 테스트 실행 버튼 줄 `items-stretch` (테스트 실행 ▶ · 시나리오 전체 높이 같게).
- 설명서 이미지 다시 찍기.
- 검증: tsc 통과, API 연동 · Swagger 연결 · API 테스트 화면 라이트 · 다크 확인, 콘솔 오류 0.

## 2026-12-15 · `7607c7e` — API 테스트: 요청 값 저장 · 저장 해제

- 왜: ② 요청 값이 화면 상태에만 있어, "API 연동" 등 다른 화면에 다녀오면 기본값으로 돌아갔음. fake-login 의 userId 처럼 계속 쓰는 값을 매번 다시 넣어야 했음.
- ② 요청 값 아래 **저장** · **저장 해제** 버튼과 상태 안내. 저장값은 `tester:values` (API 키 → 입력칸 글자). 입력칸 = 입력 중 값 → 저장값 → 기본값 순. 저장 해제는 저장값만 지우고 입력칸은 그대로.
- 설명서(API 테스트 장) · testing.md · architecture.md(저장 키) · README, 설명서 이미지 14.
- 검증: 저장 안 하고 다녀오면 기본값, 저장 후 다녀오기 · 다른 API 선택 후 돌아오기 · 새로 고침 모두 유지, 값을 바꾸면 "저장 후 바뀜" 안내, 저장 해제 후 다녀오면 기본값. 라이트 · 다크, 콘솔 오류 0. FSD · tsc 통과.

## 2026-12-15 · `577abf4` — API 테스트: 쌓인 API 순서 바꾸기 · 반환값 복사

- 왜: 여러 API 를 쌓아 테스트할 때 순서를 바꾸려면 "API 연동" 에서 지우고 다시 쌓아야 했고, 반환값(훅의 data)을 목 데이터 · 응답 예시로 쓰려면 직접 긁어 복사해야 했음.
- ① 테스트할 API: 2개 이상이면 ⠿ 끌어 놓기(HTML 드래그, 놓을 자리 테두리) 또는 ▲ ▼ 버튼 (`useApiTester.moveApi`). 순서는 `api-query:stack` 에 저장 → "API 연동" 쌓인 목록 · 출력 순서도 같이 바뀜. 선택 · 입력 값은 API 키 기준이라 유지.
- 실행 결과 "반환값 — 훅의 data" 카드 오른쪽 위 **복사** (`JSON.stringify(data, null, 2)`, 복사됨 ✓ 1.5초).
- 설명서(API 테스트 장) · testing.md · README, 설명서 이미지 14 · 15.
- 검증: API 3개를 쌓아 ▼ · 끌어 놓기로 순서 변경 → 저장값 · 새로 고침 후 유지, 맨 위 ▲ 비활성, 실행 후 복사한 글자 = 반환값 JSON. 라이트 · 다크, 콘솔 오류 0. FSD · tsc 통과.

## 2026-12-15 · `a823c50` — 실사용 화면: 응답 값을 빠짐없이 표시

- 왜: 조회 화면 코드가 원시 값과 배열 개수만 그려, 중첩 객체(예: summary)와 객체 배열 안의 값이 화면에 나오지 않았음 (예: 응답이 `{ summary: {...}, groups: [...] }` 이면 `groups` 개수 하나만 표시). 원하는 화면 그대로까지는 아니어도 받은 값은 모두 보여야 함.
- `usage/views.ts`: `objectBlock` · `nestedBlock` · `listBlock` 로 응답 구조를 재귀로 그림 — 단순 값은 항목 · 값, 중첩 객체는 제목 + 묶음, 객체 배열은 표(값이 단순하면) 또는 항목별 카드, 원시 값 배열은 쉼표, null 가능은 `-`, 깊이 4 초과 · 모르는 모양은 JSON. 목록 응답은 함께 온 값(전체 개수 제외)도 표시. 표 열 6개 · 항목 10개 상한 제거, 표는 가로 스크롤.
- verify 에 "중첩 응답 전부 표시" · "목록 + 함께 온 값 + 중첩 행" 케이스. 설명서 실사용 화면 문구 · 이미지(17) 갱신.
- 검증: verify 515 케이스 · 실사용 화면 코드 1,704개 tsc · 실행 검사 14,161개 통과. 중첩 응답을 API 테스트 › 실사용 화면에서 라이트 · 다크로 확인(모든 값 표시), 콘솔 오류 0.

## 2026-12-15 · `831aebb` — 초기화가 오른쪽 출력도 비우기

- 왜: 상단 "초기화" 가 왼쪽 입력 · snapshot 만 비우고 쌓인 API 목록은 남겨, 목록으로 그리는 오른쪽 출력이 그대로 남았음.
- `useGeneratorWorkspace.resetAll`: 입력 · 출력 · 오류 · 쌓인 목록(저장값 포함)을 함께 비움. 확인창에 쌓인 개수와 API 테스트도 같은 목록을 쓴다는 안내.
- 검증: API 9개를 쌓은 상태에서 초기화 → 오른쪽 빈 안내 · 쌓인 0개, 새로 고침 후에도 유지. 라이트 · 다크, 콘솔 오류 0.

## 2026-12-15 · `7980547` — 예시 목록에 필수 8개 · enabled 조건 이름 겹침 수정

- 왜: 기존 예시 8개가 메서드 × 용도 위주라, 실무에서 매번 나오는 로그인 · 내 정보 · 공통 코드 · 검색 목록 · 종속 조회 · 상태 변경 · 일괄 삭제 · 중복 확인과 생성기 기능(setData · 고정 키 · enabledBy · 배열 응답 · 배열 쿼리 · enum · 배열 body · boolean 응답)이 예시로 비어 있었음.
- "예시 불러오기" 맨 위에 **필수 ·** 8개 (`ESSENTIAL_SAMPLES`), 기존은 `BASIC_SAMPLES`. 상태 변경은 Swagger 스키마 모양을 함께 둬 enum 이 유니온 타입 · 선택 상자로.
- 수정: enabled 조건(`enabledBy`)이 파라미터 이름과 같으면 훅이 같은 인자를 두 번 받아 타입 오류 → 무시하고 경고 (필수 파라미터는 이미 값이 있을 때만 요청). verify 에 회귀 케이스.
- 검증: verify 505 케이스 · 실사용 화면 코드 1,688개 tsc · 실행 검사 14,055개 통과. 필수 8개(+ 주문 상세)를 쌓아 L4 API 테스트 전부 성공, 실사용 화면(enum 선택 상자 · 영향받는 조회 2개)을 라이트 · 다크로 확인, 콘솔 오류 0.

## 2026-12-15 · `96cb058` — 실사용 화면: 실제 화면 강조 · 무한 스크롤 페이지 흉내

- 왜: 실제 화면과 도구 화면의 구분이 약했고, 목 서버가 페이지와 상관없이 같은 예시를 돌려줘 무한 스크롤이 첫 페이지에서 끝나거나(totalCount) 같은 2건이 끝없이 붙었음(커서).
- 실제 화면을 창 모양 테두리 · 머리띠(실제 화면 · 컴포넌트 · 훅)로, 무한 스크롤 카드에 "더 보기" 동작 · 다음 페이지 판단식 · 목 서버 설명.
- 미리보기 목 서버가 무한 스크롤 API 의 페이지를 흉내 냄 (`lib/paged.ts`): 페이지마다 id 변경, 3페이지째에서 다음 없음.
- 검증: 헤드리스 Chrome 으로 상품 목록(페이지 번호) · 리뷰(커서) 모두 더 보기 2번 → 6건 · 3페이지 · 마지막 안내, 요청 page=1·2·3 / cursor=mock-1·2, 라이트 · 다크, 콘솔 오류 0.

## 2026-12-15 · `1581cf4` — 실사용 화면: 테스트한 훅의 화면을 먼저 (무한 스크롤 API)

- 왜: 무한 스크롤을 켠 조회 API 를 테스트하면 실행 결과는 `useProducts` 인데 실사용 화면은 `useProductsInfinite` 목록만 보여 제목 · 코드가 테스트한 것과 맞지 않았음.
- 조회는 테스트한 훅의 화면(`ProductsView` · `useProducts`)을 먼저, 무한 스크롤이면 그 아래 `ProductsInfiniteList` 를 함께. 카드 제목 · 코드 설명에 훅 이름. 변경의 대상 조회는 일반 조회 화면 하나만 (`usageViews`).
- 검증: verify 통과, 설명서 이미지 17 다시 촬영, 콘솔 오류 0.

## 2026-12-15 · `9a6ba20` — API 테스트 실사용 화면 탭

- 왜: 테스트 결과값만이 아니라, 생성 훅을 실제 화면에서 쓰는 모습(로딩 · 오류 · 더 보기 · 저장)과 그 코드를 함께 보려고.
- 결과 영역 탭 **실행 결과 / 실사용 화면**. 화면 코드는 **순수 tsx + Tailwind** / **sharedUI 컴포넌트** 두 버전, 진짜 React Query 로 렌더 + 복사.
- 변경 API 는 무효화 · 캐시 갱신 대상 조회 화면을 함께 그림 (응답 지연으로 낙관적 업데이트 · 되돌림 확인). 시나리오는 테스트하는 API 에만.
- 실행기의 요청 환경을 `createEnv` 로 분리, `@tanstack/react-query` 를 앱 의존성으로, 프로젝트 설정 `sharedUiPath`, `generateApiStack` 결과에 `specs`.
- 검증: verify 325 케이스 · 실사용 화면 코드 920개 tsc 통과(enum 필드 오류를 잡아 선택 상자로 고침) · 실행 검사 9,984개. 헤드리스 Chrome 으로 L4 조회 · 무한 스크롤(더 보기 → 2페이지) · 500 오류 · 다시 시도 · 낙관적 업데이트(재고 12 → 77 즉시) · sharedUI 버전을 라이트 · 다크로 확인, 콘솔 오류 0. 사용 설명서 이미지 18장.

## 2026-12-14 · `cec2206` — API 코드 패턴 가이드 페이지 · 문서 위젯

- 왜: 팀과 처음 쓰는 작업자가 생성 코드를 어떤 레벨로 고르고, 화면에서 어떻게 쓰는지 예제로 볼 곳이 필요했음.
- 메뉴 › 안내 › **API 코드 패턴 가이드** (`pages/api-patterns`) 11장. 생성 코드 예제는 생성기를 실제로 돌린 결과(`model/examples.ts`), 화면 사용 · Register · ky beforeError · QueryCache 전역 알림 · Provider 등 손으로 쓴 예제 포함.
- 같은 내용을 `docs/api-patterns.md` 로 (`npm run docs:patterns`), verify 가 최신인지 확인.
- 사용 설명서 화면 틀을 `widgets/doc-viewer` 로 분리해 두 페이지가 함께 씀. 목차 id 배열을 메모이즈.
- 사용 설명서 ⑤ · 설정 설명에 계층형 키 · 무한 스크롤 · 캐시 직접 갱신 · 훅 오류 타입 추가, 이미지 17장 다시 촬영.
- 검증: verify 325 케이스 · 실행 검사 9,984개 통과 + 문서 최신 확인. 헤드리스 Chrome 으로 패턴 가이드 · 설명서를 라이트 · 다크로 열어 11장 · 코드 22블록 · 목차 이동 확인, 콘솔 오류 0.

## 2026-12-14 · `2781bef` — API 연동: 무한 스크롤 · 계층형 키 · 캐시 직접 갱신 · 오류 타입

- 왜: L1~L5 를 실무 관례와 비교해 빠진 네 가지를 채움.
- ① 무한 스크롤: GET 에서 페이지 번호 / 커서 선택 → L2+ `useXxxInfinite`, L4+ `infiniteQueryOptions`, L5 `prefetchXxxInfinite`. 다음 페이지 판단식은 응답 구조로 자동(`autoInfiniteNext`).
- ② 계층형 키(`hierarchical`): `[도메인, list|detail, 함수, params]` + key factory `all` · `lists()` · `details()`, 무효화도 범위 접두어로.
- ③ L4+ `xxxMutations` (`mutationOptions` + `mutationKey`), 캐시 직접 갱신 `setData` · `optimistic`(onMutate · 되돌림 · onSettled). 안 되면 경고 + TODO.
- ④ 프로젝트 설정 훅 오류 타입 (`Error` · `DefaultError` · `HTTPError` · 직접 입력).
- 쌓기 타입 비교에서 예시 주석을 무시(`shapeOf`) — 예시 값만 다른 같은 타입이 `…2` 로 갈라지던 문제.
- 검증: 325 케이스 · 실행 검사 9,984개 (무한 스크롤 요청 · 키, setData 반영, 낙관적 병합 · 실패 되돌림). 일부러 망가뜨려 새 검사가 실패하는 것도 확인.

## 2026-12-14 · `f0404b3` — 스크롤이 생기는 모든 곳에 scrollbar-thin

- 왜: 일부 영역(페이지 전체 · 코드 블록 · 팝업 · 드롭다운)은 여전히 굵은 기본 스크롤바였음.
- `index.html` 의 `<html class="scrollbar-thin">`(다크모드 토글은 classList 로만 바꿔 유지됨), `CodeBlock` 의 `.code` 컨테이너, sharedUI `DropDown` · `DropDownMore` · `LayerPopup`(본문 2곳) · `BottomSheet`.
- 새 스크롤 영역(`overflow-auto` 등)을 만들 때도 `scrollbar-thin` 을 함께 붙인다.
- 검증: 헤드리스 Chrome 으로 API 연동 · Swagger 연결 · API 테스트 · 사용 설명서 · 준비 중 화면을 라이트 · 다크로 열어 실제 스크롤되는 요소가 모두 `scrollbar-width: thin`, 오류 0, verify 통과.

## 2026-12-14 · `a109d95` — 공통 UI 원본의 서비스 전용 문구를 범용 문구로

- 왜: 공개 저장소 — `shared/ui/sharedUI` 에 업무 서비스 문구가 남아 있었음 (화면에는 안 보임).
- `Stepbar/JungsiStepBar` → `FloatingStepBar`, `JStepBar` 단계 안내 · 제목, `CalcInfo` 안내 문구, `CascadeDropDown` · `ToolTipTexts` · `StatusBadge` 주석을 범용 문구로. kit 주석 · README 설명도 정리.
- 검증: 저장소 · dist 에서 서비스 단어 0건, verify 통과.

## 2026-12-14 · `960cd98` — 화면 예시 문구에서 서비스 이름 제거

- 왜: 공개 저장소 — 화면 placeholder 에 업무 서비스 이름이 남아 있었음.
- Swagger 연결 › 이름 칸 placeholder 에서 업무 서비스 이름을 뺌 (`예: API (dev)`).
- 검증: src · docs · dist 에 해당 단어 0건, check:fsd · build 통과. 설명서 이미지는 이름이 채워진 상태라 영향 없음.

## 2026-12-14 · `4c08909` — API 연동 화면의 Swagger API 드롭다운 · 공통 PageToolbar

- 왜: Swagger 연결 화면을 오가지 않고 같은 문서의 다른 API 를 차례로 연동하려고.
- Swagger 에서 쌓을 때 출처(`swagger:source`) 저장 → API 연동 ① 위 "Swagger API 에서 고르기"(검색 · 드롭다운 · **연동**). 조립은 `app/ApiFormWithSwagger`.
- 생성기 · API 테스트 툴바를 공통 `PageToolbar` 로, sticky 출력 패널 위치를 `--page-toolbar-h` 로 보정.
- 사용 설명서 이미지 17장(13b 추가).
- 검증: 연동 후 입력 변경 · 검색 · 라이트/다크, 오류 0, verify 통과.

## 2026-12-14 · `d027edc` — 사용 설명서 페이지

- 왜: 처음 쓰는 사람도 화면을 보며 따라 할 수 있게.
- 메뉴 › 안내 › 사용 설명서 · 헤더 "설명서" 버튼. 8장(시작하기 ~ 자주 묻는 질문), 내용은 `src/pages/guide/model/content.ts`.
- 화면 이미지 16장(`public/guide`)은 `npm run guide:shots` 로 다시 찍는다 — 화면 · 버튼 이름을 바꾸면 설명과 이미지도 갱신(스킬 · update-docs 대응표에 추가).
- 검증: 라이트 · 다크, 이미지 로드 · 목차 · 확대 · 화면 열기, 오류 0, verify 통과.

## 2026-12-14 · `6a81556` — Swagger 주소 여러 개 · 드롭다운 선택

- 왜: 한 서버에 Swagger 문서가 여러 개(서비스 · 그룹별)인 경우가 있음.
- 연결 정보에 `specUrls` · `specTitles`. "주소 추가" 또는 "연결 ▶" 으로 쌓고, 2개부터 드롭다운에서 골라 연결. 문서는 주소별 저장(`swagger:doc:<id>:<주소>`), 고르면 받아 둔 문서 즉시 표시. 예전 저장값 호환.
- 검증: 게이트 + 문서 서버 2개 경로로 연결 · 전환 · 새로고침 · 추가 · 빼기, 라이트 · 다크, 오류 0, verify 통과.

## 2026-12-14 · `7904b1d` — dev · gate 전에 빌드, 얇은 스크롤바

- `predev` · `pregate` 로 `npm run dev` · `npm run gate` 가 빌드를 먼저 실행 (게이트가 항상 최신 `dist` 를 제공).
- 스크롤 영역(출력 파일 탭 · 코드 블록 · TextArea · API 테스트 표 · Swagger 목록 · 우측 메뉴)에 `scrollbar-thin`.
- 검증: dev 실행 순서 확인, 브라우저 scrollbar-width thin · 오류 0, verify 통과.

## 2026-12-14 · `0a42fb8` — 생성기 툴바 sticky

- 예시 불러오기 · 프리셋 · 가져오기/내보내기 · 설정 · 초기화 툴바가 스크롤해도 헤더 아래에 붙어 있음. 헤더 높이는 `App` 이 재서 CSS 변수 `--app-header-h` 로.
- 검증: 스크롤 후 위치 유지 · 버튼 동작, 라이트 · 다크, verify 통과.

## 2026-12-14 · `486ba16` — 주소에 없는 설정 prefix 경고 · 비우기

- 왜: Swagger 연결로 API 를 쌓으면 비어 있던 프로젝트 설정의 prefix 가 그 Swagger 의 공통 경로로 채워지고, 이후 예시(`/api/v1/...`) 요청에도 그 prefix 가 붙었음.
- `prefixMissing`(entities/api) 로 판정 → API 연동 ① · API 테스트 ③ 에 경고(실제 요청 주소) + "prefix 비우기". ① 의 "prefix 제거됨" 표시는 주소에 prefix 가 있을 때만.
- `Generator.Form` 에 선택 속성 `onSettingsChange`.
- 검증: 브라우저에서 경고 → 비우기 → `DELETE http://mock.server/api/v1/products/1` 204, 라이트 · 다크, verify 3760 · e2e 통과.

## 2026-12-14 · `e676994` — API 테스트: prefix 경로 404 · 엉뚱한 API 실행 수정, 이전 화면 버튼

- 증상: DELETE 예시를 출력하고 "실행 테스트 ▶" 를 누르면 PUT 이 실행되고 목 서버가 404.
- 원인 1: 목 서버가 입력 주소(`rawPath`)로만 경로를 맞춰, 주소에 없는 prefix 를 설정하면 실제 요청(prefix + 상대경로)과 달라 404 → `routeRegExp` 가 두 모양을 다 받음.
- 원인 2: "실행 테스트 ▶" 가 전에 고른 API(`tester:selected`)를 그대로 열었음 → 지금 입력 중인 API 를 선택해 두고 이동.
- 추가: API 테스트 상단 "← 이전 화면" (`NAVIGATE_BACK_EVENT`, App 이 지나온 메뉴를 기억).
- 검증: 수정 전 빌드로 같은 증상 재현 → 수정 후 DELETE 204 성공 · 이전 화면 복귀, verify(실행 검사 3760) · 브라우저 e2e 통과, 라이트 · 다크 확인.

## 2026-12-14 · `e2d696b` — 비대한 파일 분할 (타입 · 상수 · 공통값 · 커스텀 훅 · 화면 조각)

- 왜: 한 파일에 타입 · 상수 · 상태 · 화면이 섞여 300~700줄이 된 파일이 많았음 (ApiForm 707 · ApiTestPage 704 · SwaggerPage 551 · genQuery 464 · openapi 431 · runtime …).
- 기준: 타입 → `model/types.ts`, 상수 · 기본값 → `model/constants.ts` · `defaults.ts`, 화면 상태 · 동작 → 커스텀 훅 `model/use*.ts`, 순수 함수 → `lib/<주제>.ts`, 화면 조각 → `ui/sections` · `ui/parts`. 규칙은 `docs/architecture.md` 의 "파일을 나누는 기준".
- `entities/api`: shape · spec.types · constants · defaults · lib/params · lib/args 로.
- `features/api-codegen`: `useApiForm` 훅 + 섹션 ①~⑦ + 조각 4개 + `ApiSettingsForm`. 생성 규칙은 `lib/query`(helpers · queries · mutations) · `lib/api`(helpers · entries) · typeStack · item · validate, `model/levels` · samples · constants · hints · types. 변경 훅의 모듈 상태(`stackQueries`)는 `generateMutations` 안에서만 설정 · 해제.
- `features/api-test`: runtime.ts → runTest · loader · mock · classify · checkType · args · constants · types. `features/swagger-import`: openapi.ts → readDoc · schema · convert · uniqueNames · constants · types (중복이던 메서드 목록은 `entities/api` 의 `METHODS` 사용).
- `pages`: `useApiTester` · `useSwaggerConnect` · `useGeneratorWorkspace` 훅, 결과 화면 부품 분리. `shared/ui/kit.tsx` → `kit/` 7개 파일, `widgets/output-panel` 의 `StackBar` · 타입 분리.
- 공통값: `shared/config/storage.ts` — 저장 키(`STORAGE_KEY` · `workspaceKeys`), `NAVIGATE_EVENT`, `DEFAULT_TEST_SERVER`, `API_QUERY_ID`. 문자열로 흩어져 있던 키를 모두 이 상수로. `io.remove` 추가(직접 쓰던 `localStorage.removeItem` 대체).
- 동작 변화 없음. 검증: verify 생성 결과 1091개 파일이 분할 전 커밋과 **글자 단위로 동일**, 빌드 CSS 동일, FSD 규칙(114개 파일) · 주소 해석 24개 · tsc · 실행 검사 3760개 통과, 브라우저(API 테스트 L1~L5 · URL 분석 정리 · Swagger 화면) 오류 0. 빌드 958KB / gzip 269KB.

## 2026-12-14 · `18764ae` — FSD(Feature-Sliced Design) 구조로 변경

- 왜: 화면 · 생성 규칙 · 공통 코드가 `framework/` · `generators/` · `swagger/` · `tester/` · `App.tsx` 에 섞여 있었음. 계층과 의존 방향을 정해 새 단계(생성기)를 붙이기 쉽게.
- 계층: `app`(main · App · registry · styles) › `pages`(generator · swagger · api-test · planned) › `widgets`(output-panel · app-menu · icon-gallery) › `features`(api-codegen · api-test · swagger-import) › `entities`(api) › `shared`(ui · api · lib · config).
- `App.tsx` 를 나눔: GeneratorWorkspace → `pages/generator` 의 `GeneratorPage`, PlannedPage · MenuDrawer · IconGallery 를 각 슬라이스로. `ApiTester` → `ApiTestPage`.
- 생성기 핵심을 둘로: 모델 · 명세 · 주소 해석 · 타입 추론/출력은 `entities/api`, 코드 조립 · 입력 화면 · URL 분석은 `features/api-codegen`. Swagger 변환 · 테스트 실행기는 feature 로, 두 페이지가 조립.
- 슬라이스마다 공개 API `index.ts`, import 경로 정리(같은 모듈 import 한 줄로). `git mv` 로 이력 유지.
- 새 검사 `scripts/check-fsd.mjs` (`npm run check:fsd`, `npm run verify` 첫 단계): 위 계층 · 같은 계층 다른 슬라이스 · 공개 API 우회 · 슬라이스 밖 상대경로를 잡는다 (일부러 위반 3건 넣어 확인).
- 설정: `index.html` 진입 경로, `next/link` shim 경로(vite · tsconfig), `npm run icons` 출력 경로(`shared/config/icons.ts`), verify 번들 진입.
- 동작 변화 없음. 검증: tsc · 빌드 · FSD 규칙(46개 파일) · 주소 해석 24개 · 실행 검사 3760개 통과, 브라우저(API 연동 · URL 분석 · API 테스트 L1~L5 · Swagger 화면 · 아이콘 팝업) 오류 0.

## 2026-12-14 · `c8f23a4` — "URL 분석" 결과 보고 · 다시 분석 보강

- 왜: 버튼을 눌러도 무엇이 바뀌었는지 보이지 않았고, 주소를 바꿔 다시 분석하면 이름 · 타입이 따라오지 않았음.
- 분석 규칙을 `analyze.ts`(`analyzeApiUrl`)로 분리 — 화면과 검증이 같은 함수를 씀.
- "URL 분석 결과" 박스: 메서드, 추가된 파라미터(위치 색), 타입 변경, 위치 변경, 기존 유지, 함수명 · 도메인 변경, 본문 채움, 주소에 없는 파라미터 + "목록에서 정리".
- 새 기능: 도메인 제안, 자동 이름은 주소를 따라 갱신(고친 이름은 유지), 반복 키가 되면 단일 → 배열, 경로에 나온 query 행은 path 로.
- 검증: 주소 해석 24개(분석 규칙 11개 추가), tsc, 실행 검사 3760개 통과, 브라우저 라이트 · 다크 · 정리 버튼 확인.

## 2026-12-14 · `8e07cad` — 입력값 · 섹션 색 구분

- 왜: 입력값이 모두 검은 글자라 path · 쿼리 · 섹션이 한눈에 구분되지 않았음.
- 색 규칙을 `ui.tsx` 에 모음: `METHOD_TONE` · `MethodPill`(테스트 화면에서 이동), `PARAM_TONE` · `InBadge`.
- `Section`: `tone` 추가 — 왼쪽 색 띠 · 번호 배지 · 옅은 머리말 배경, `sub` 에 요소 허용. `Field` 라벨 진하게.
- API 연동 ①: 주소 구조 보기(`UrlAnatomy`) — 메서드 배지, origin · prefix 흐림, `{path}` 보라, 쿼리 키 청록(선택은 점선), 값 회색 + 범례. ky 상대경로의 `{path}` 도 색칠.
- ④ 파라미터: 위치별 색 띠 · 행 배경 · 이름 글자색, 제목 옆 `path 1 · query 3` 개수.
- API 테스트 · Swagger 연결 · 준비 중 화면도 섹션 색과 위치 배지를 맞춤.
- 옅은 배경은 원색 + 투명도로 — 다크에서 진한 초록으로 바뀌던 문제 해결.
- 검증: 빌드 · `npm run verify` 통과 (tsc, 실행 검사 3760개), 브라우저 라이트 · 다크 캡처 확인, 테스트 화면 e2e 오류 0.

## 2026-12-14 · `90e352c` — 상세 문서 · 스킬 정리

- `docs/` 상세 문서 (구조 · 생성기 · Swagger/게이트 · 검증 · 결정 · 이력 · 남은 일), `.claude/skills/` 작업 절차서 3종, `CLAUDE.md`.
- 왜: 이후 작업 때마다 문서를 최신으로 유지하기로 함 (갱신 규칙은 docs/README.md).

## 2026-12-14 · `a63a446` — Swagger 연결 + 게이트

- 게이트 `npm run gate`: 127.0.0.1 전용 중계 서버 (페이지 제공 · Swagger/API 호출 중계 · 쿠키 보관 · 실행마다 토큰).
- Swagger 연결 페이지(메뉴 › 연결): 프로필, 문서 위치 자동 탐색, 인증(로그인 요청 · 쿠키), 검색 · 필터, 미리보기, 쌓기.
- OpenAPI 3.x / Swagger 2.0 → `ApiInput` 변환. 응답 · 본문 스키마를 그대로 타입에 반영 (`ApiInput.schema`, `Shape` 에 name · desc · enum).
- 생성기 버그 수정 (대형 문서로 드러남): 쌓기에서 `XxxParams` / `XxxRequest` 이름 충돌, 필드 없는 객체 타입 문법 오류, `unknown` 유니온 가드의 TS 오류.
- API 테스트: 게이트로 열면 실제 서버 호출을 중계.
- 왜: 프레임의 목적 = 실제 Swagger 에 연결해 API 를 자동 생성. CORS · 쿠키 인증 때문에 브라우저 단독으로는 불가 → 게이트 방식(사용자 승인).
- 검증: verify 205 케이스 / 3,760 검사 통과. 실제 대형 문서(API 343개) 전체 쌓기 L1~L5 타입 · 실행 검사 25,076개 통과. 브라우저로 연결 → 쌓기 → API 테스트(실제 서버 401 확인)까지.

## 2026-12-14 · `c520cc6` — 파라미터 안내 문구

- 파라미터 영역에 빨간 안내: URL 분석으로 추가된 파라미터는 모두 필수 / 한 번만 나온 쿼리는 단일 값.

## 2026-12-14 · `785dbda` — curl 입력 · 배열 쿼리

- curl 붙여넣기 해석 (`-X`, `-d`, 따옴표, 줄 이어쓰기), 주소를 `METHOD url` 로 정리, `-d` JSON → 본문 예시.
- 반복 쿼리 키 → `number[]` / `string[]`, 생성 코드는 값마다 `append`. 인코딩된 `{x}` 인식.
- 검증: 주소 해석 13개, 실행 검사 2,640개.

## 2026-12-14 · `72f5cdd` — 빈 선택 쿼리 제외

- L1~L3 가 값 없는 선택 쿼리를 `page=` 로 보내던 문제. L1 `URLSearchParams`, L2/L3 ky `searchParams`.
- 실행 검사에 "선택 쿼리를 비우면 빠지는지" 추가 (고치기 전 코드에서 21건 실패 확인).

## 2026-12-14 · `606b65b` — 팝업 X 버튼 · API 테스트 페이지

- 팝업 제목 영역(음수 여백)이 X 버튼을 덮어 실제 마우스 클릭이 안 되던 문제.
- API 테스트 페이지: 생성 코드를 브라우저에서 실행, 목 시나리오 11종, 실제 서버, 오류 분류 · 타입 검사 · React Query 상태.
- 의존성: sucrase · ky · @tanstack/query-core 를 런타임 의존성으로 (번들 약 900KB).

## 2026-12-14 · `de166b9` — 실행 검사

- verify 2단계: 생성 코드를 실제로 실행해 목 서버로 요청 (요청 · 반환 · queryKey · prefetch · 구조 경고 · 무효화).
- 수정: 조회용인데 응답 void → `undefined` 오류 → `null` 반환 + 경고.

## 2026-12-14 · `39f06d6` — 다크모드 전면 개선

- 밝기 반전 → 역할별 다크 팔레트 (배경 · 글자 · 테두리), 입력칸 · 그라데이션 · 스크롤바 보정.

## 2026-12-14 · `45b8e80` — 메뉴 · 다크모드 · API 쌓기

- 우상단 메뉴 (페이지 생성 단계 1~5, 2~5 준비 중), 다크모드 PostCSS 플러그인 + 다크 아이콘.
- API 쌓기: 도메인별 파일 합치기, 타입 누적 · 충돌 회피, 무효화 키가 쌓인 조회의 keyStyle 을 따름.

## 2026-12-14 · `80dd3b8` — sharedUI 재적용

- sharedUI 공통 컴포넌트를 그대로 쓰고 사내 전용 부분 대체 (외부 이미지 → 로컬 아이콘 28종, 업무 전용 컴포넌트 제외, next/link shim).

## 2026-12-14 · `b066206` — 초기 구성

- API → 타입 · 함수 · 훅 생성기 (L1~L5), 예시 7종, 단일 HTML 빌드, 타입 검증 110 조합.
