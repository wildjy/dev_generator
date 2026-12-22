# 다음 작업 (이어서 할 일)

> 기록: 2026-12-22 · 기준 커밋 `da42221`. 다른 곳에서 이어 할 때 `git pull` 뒤 이 문서부터 읽는다.
> 작업 규칙은 `CLAUDE.md` · `.claude/skills/dev-generator/SKILL.md` (한국어로만, push 는 승인 후, FSD, 작업 뒤 문서 갱신).

## 지금까지 (최근 마친 것)

- **3단계 UI 컴포넌트 3-A 완료** (`da42221`): API 응답 분석(`entities/api/lib/uiPlan.ts`) → 목록 · 상세 화면 생성기 `features/component-codegen`. 자세히 [component-generator.md](component-generator.md).
- **설명서 반영** (`a4e1b69`): 대기 항목 없음.
- **D단계 완료** (`c0c8535`): 처음 열 때 폴더 구조 고르기 창, 헤더 "구조" 버튼 · 단계 칩 · 1단계 ⚙ 이 공통 값(`project:structure`, `shared/lib/project`)을 읽고 쓴다.
- **C단계 완료** (`63d3259`): 상태 · 폼이 1단계 폴더 구조(FSD · 도메인 폴더형 · 레이어형 · 평면)를 따른다 — 경로 규칙 `shared/config/structure.ts` 의 `form`, 자세히 [form-generator.md](form-generator.md) "폴더 구조".
- 개발 서버 `127.0.0.1:5181` 고정 (gate 5180 과 동시 실행).
- 자세한 내역은 [changelog.md](changelog.md).

## 1. 남은 메뉴 — [roadmap.md](roadmap.md)

- **3-B 입력 · 검색 화면**: 2단계 폼 훅을 쓰는 sharedUI 입력 화면, 검색 조건 바(분석기의 `search` 후보 — 검색어 → SearchBar, 선택지 → Select, 참거짓 → Toggle, 기간). 2단계 폼 모델(`FormInput` · `fieldInfos`)을 `entities` 로 내려야 3단계가 가져올 수 있다.
- **3-C 미리 보기 · 정리**: 생성 화면을 목 서버로 그려 보기(`widgets/form-preview` 의 실행기를 넓혀 같이 쓰기), L5 뷰모델 경계값 spec, 같은 도메인 목록 · 상세의 표시 규칙 합치기.
- 그 뒤 페이지 조립 → 목 데이터 · 테스트. 새 단계는 `.claude/skills/add-generator` 절차. 새 생성기도 경로는 `Generator.generate` 의 `project.structure` 로 정하고, 출력 패널 칩은 `FilesAside: StructurePickerCompact`.

## 2. 조건 분기 · 예외 처리 자동화 (구상 — 추후)

코드값 · 상태 · null 에 따라 **문구 · 값 표기 · 색 · 노출 · 동작**을 바꾸는 코드를 "탐지 → 판정 → 리팩토링 제안 / 생성" 하는 단계. 참고 자료: [conditional-branch-patterns.md](conditional-branch-patterns.md) (조사 원본을 그대로 복사, 고치지 않음). 생성 예시는 상품 · 주문으로 다시 쓴다.

- **기법(생성 후보)**: 코드 → 결과 함수(공통 base + spread) · `Record<유니온, T>` 맵 + `??` 안전 폴백 · switch 정규화(default 근거 주석) · 상태 가드 체인(early return → 맵) · 뷰모델 `*.view.ts` + 경계값 표 spec · null 표시 폴백 · 템플릿 문구 함수 · 코드 → 완성 리터럴 클래스 맵.
- **함정(검사 후보)**: `|| '-'` 로 0 을 빈 값 취급 · 분기 간 문구 복붙 · 도달 불가 분기 · 미지 코드 폴백 방향 미검토 · nullable 보간(`null년`) · 매직 넘버 코드 삼항 · 같은 조건 3회 이상 반복 · Tailwind 동적 클래스(`bg-${x}`) · 공통 헬퍼 수정으로 해결.
- **연결 지점**: 상태 · 폼 단계의 응답 표시(목록 · 상태 문구), 이후 UI 컴포넌트 단계의 상태 → 색 맵. 검사는 정규식 1차 → 타입(AST) 2차.
- 시작 전에 사용자와 범위(생성기로 둘지 · 검사 도구로 둘지)를 먼저 정한다.

## 참고

- 화면을 바꾸면 `npm run guide:shots` 뒤 **실제로 바뀐 이미지만** 남기고 나머지는 `git checkout -- public/guide dist/guide` 로 되돌린다 (다시 찍으면 전부 재인코딩됨). `dist` 도 커밋한다.
- 브라우저 확인은 `npm run build` 뒤 390px(모바일) · 1400px 이상, 라이트 · 다크.
