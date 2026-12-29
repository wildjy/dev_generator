# 다음 작업 (이어서 할 일)

> 기록: 2026-12-30 · 기준 커밋 `6ef199e` 다음. 다른 곳에서 이어 할 때 `git pull` 뒤 이 문서부터 읽는다.
> 작업 규칙은 `CLAUDE.md` · `.claude/skills/dev-generator/SKILL.md` (한국어로만, push 는 승인 후, FSD, 작업 뒤 문서 갱신).

## 먼저 할 일 — 2026-12-30 몇 시간 뒤 예정 (사용자 요청으로 기록, 둘 다 시작 전)

1. **파일 업로드 테스트 실패** (`npm run verify:mock`): 업로드 API 의 테스트만 `AbortError: The operation was aborted`. Vitest · Jest, L1 ~ L3 의 MSW 조합에서 모두 난다 (함수 `uploadFiles` · 상품 이미지 등록, L2 부터 Jest 는 훅 테스트도). 모듈 조립 작업 전부터 있던 것이고 **원인은 아직 모른다**. 업로드가 아닌 테스트는 통과한다. 생성한 테스트의 문제인지, 검사 환경(Node · MSW 의 FormData 처리)의 문제인지부터 가린다.
2. **API 요청값 안내**: 검색할 때 상품 ID 같은 값을 바로 알 수 없어 불편하다는 요청의 이어서 할 일. 지금 있는 것 — 모듈 조립 목록 세트의 값마다 설명 · 예시 · 어느 응답에서 보는 값인지(`module-codegen/lib/values.ts`, `ui/ListFeatures.tsx`), ID 칸의 자동 안내 글(`lib/screens.ts` `withHints`). 어디까지 넓힐지(다른 모듈 · 2 ~ 4단계 · API 테스트 화면, 값을 목록에서 골라 넣기)는 시작할 때 사용자와 정한다.

## 지금까지 (최근 마친 것)

- **조회 함수명 fetch · createQueryKeys 완료** (1단계): 자세히 [api-generator.md](api-generator.md) "queryKey · 무효화".
- **입력칸 조건 완료** (2단계): 다른 칸의 값에 따라 보이기 · 필수. 자세히 [form-generator.md](form-generator.md) "입력칸 조건".
- **조건 규칙 완료** (3 · 4단계): 버튼 막기 · 상태별 안내 · 오류 번호별 안내. 자세히 [component-generator.md](component-generator.md) "조건 규칙".
- **5단계 목 데이터 · 테스트 완료**: API 함수 · 훅 테스트. 자세히 [mock-test-generator.md](mock-test-generator.md).
- **4단계 페이지 조립 완료** (4-0 · 4-A · 4-B): 목록 · 상세 · 등록 · 수정 페이지 · 삭제와 주소를 오가는 미리 보기. API 추천 · 꾸밈 블록 · 레이어 팝업까지. 자세히 [page-generator.md](page-generator.md).
- **3단계 예시 3개 더**: 주문 상세 · 로그인 · 공지사항 (목록 판단 · 비밀번호 입력칸 버그도 고침). 경로 ID 를 props 로 받기 · 삭제 확인 창 · 지금 값을 채운 상품 수정도 끝남. 체크박스 일괄 처리 · 대시보드 요약 카드 · 파일 업로드도 끝남.
- **3단계 실무 목록 예시 4개**: 상태 탭 · 서버 정렬 · 탭 + 검색 + 정렬 · 더 보기. 다음 후보는 체크박스 선택 · 일괄 처리, 상품 수정 폼(4단계와 함께).
- **3단계 UI 컴포넌트 3-B 완료** (`625b7f6`): 입력 화면(변경 API) · 목록 위 검색 조건 — 2단계 폼 바탕을 `entities/api/lib/form` 으로 내려 2 · 3단계가 같이 씀.
- **3단계 UI 컴포넌트 3-A 완료** (`da42221`): API 응답 분석(`entities/api/lib/uiPlan.ts`) → 목록 · 상세 화면 생성기 `features/component-codegen`. 자세히 [component-generator.md](component-generator.md).
- **설명서 반영** (2026-12-28): 조건 규칙 · 입력칸 조건까지. 대기: 조회 함수명 · 키 방식 (changelog 맨 위).
- **D단계 완료** (`c0c8535`): 처음 열 때 폴더 구조 고르기 창, 헤더 "구조" 버튼 · 단계 칩 · 1단계 ⚙ 이 공통 값(`project:structure`, `shared/lib/project`)을 읽고 쓴다.
- **C단계 완료** (`63d3259`): 상태 · 폼이 1단계 폴더 구조(FSD · 도메인 폴더형 · 레이어형 · 평면)를 따른다 — 경로 규칙 `shared/config/structure.ts` 의 `form`, 자세히 [form-generator.md](form-generator.md) "폴더 구조".
- 개발 서버 `127.0.0.1:5181` 고정 (gate 5180 과 동시 실행).
- 자세한 내역은 [changelog.md](changelog.md).

## 1. 남은 메뉴 — [roadmap.md](roadmap.md)

- 3단계 3-A · 3-B · 3-C 완료 — 전체 설명 [ui-component-stage3.md](ui-component-stage3.md). 사용자 수정 계획을 받아 이어 간다. 남은 정리 후보: 같은 도메인 목록 · 상세의 표시 규칙(라벨 맵) 합치기.
- 메뉴의 다섯 단계가 모두 준비됨. 다음 후보: 화면(3 · 4단계) 테스트 생성, 아래 2번 — 범위를 먼저 정한다.

- **모듈 조립**: M0 ~ M6 끝. 설계는 [module-plan.md](module-plan.md).

## 2. 조건 분기 · 예외 처리 자동화 (일부 완료)

버튼 · 안내 · 오류 화면 · 입력칸의 조건은 끝남. 남은 후보는 아래 처음 구상의 **함정 검사** — 범위를 먼저 정한다.

코드값 · 상태 · null 에 따라 **문구 · 값 표기 · 색 · 노출 · 동작**을 바꾸는 코드를 "탐지 → 판정 → 리팩토링 제안 / 생성" 하는 단계. 참고 자료: [conditional-branch-patterns.md](conditional-branch-patterns.md) (조사 원본을 그대로 복사, 고치지 않음). 생성 예시는 상품 · 주문으로 다시 쓴다.

- **기법(생성 후보)**: 코드 → 결과 함수(공통 base + spread) · `Record<유니온, T>` 맵 + `??` 안전 폴백 · switch 정규화(default 근거 주석) · 상태 가드 체인(early return → 맵) · 뷰모델 `*.view.ts` + 경계값 표 spec · null 표시 폴백 · 템플릿 문구 함수 · 코드 → 완성 리터럴 클래스 맵.
- **함정(검사 후보)**: `|| '-'` 로 0 을 빈 값 취급 · 분기 간 문구 복붙 · 도달 불가 분기 · 미지 코드 폴백 방향 미검토 · nullable 보간(`null년`) · 매직 넘버 코드 삼항 · 같은 조건 3회 이상 반복 · Tailwind 동적 클래스(`bg-${x}`) · 공통 헬퍼 수정으로 해결.
- **연결 지점**: 상태 · 폼 단계의 응답 표시(목록 · 상태 문구), 이후 UI 컴포넌트 단계의 상태 → 색 맵. 검사는 정규식 1차 → 타입(AST) 2차.
- 시작 전에 사용자와 범위(생성기로 둘지 · 검사 도구로 둘지)를 먼저 정한다.

## 참고

- 화면을 바꾸면 `npm run guide:shots` 뒤 **실제로 바뀐 이미지만** 남기고 나머지는 `git checkout -- public/guide dist/guide` 로 되돌린다 (다시 찍으면 전부 재인코딩됨). `dist` 도 커밋한다.
- 브라우저 확인은 `npm run build` 뒤 390px(모바일) · 1400px 이상, 라이트 · 다크.
