# 다음 작업 (이어서 할 일)

> 기록: 2026-12-17 · 기준 커밋 `4ad80bb` (origin/main 과 같음). 다른 곳에서 이어 할 때 `git pull` 뒤 이 문서부터 읽는다.
> 작업 규칙은 `CLAUDE.md` · `.claude/skills/dev-generator/SKILL.md` (한국어로만, push 는 승인 후, FSD, 작업 뒤 문서 갱신).

## 지금까지 (최근 마친 것)

- 모바일: 입력 | 결과 전환(`SplitPanes` — 출력 · 테스트 실행 시 결과로 슬라이드), 칩 좌우 스와이프(`ChipSwiper`), 툴바 예시 상자 한 줄 · 도구 버튼과 같은 높이. 모바일 기준은 md(768px) 미만 — "기본 = 모바일 + `md:` 태블릿 · PC" 로 쓴다 (`sm` = 480px 은 sharedUI 크기 되돌리기에만).
- 안내 문구: 메서드 · 용도별 요청 본문 · 응답 · 파라미터 위치 한 줄(`features/api-codegen/model/hints.ts` 의 `req` · `resp`), 설명서 (6)(7) 비교 표.
- 자세한 내역은 [changelog.md](changelog.md).

## 1. C단계 — 상태 · 폼이 폴더 구조를 따르게 (다음 순서)

지금은 상태 · 폼 코드가 **평면(flat)** 으로만 만들어진다. 1단계(API 연동)에서 고른 구조(FSD · 도메인 폴더형 · 레이어형 · 평면)를 따르게 한다.

1. **먼저 사용자에게 보여 주고 확인받기**: 구조별로 폼 파일(모델 · 슬라이스/스토어 · 훅 · 화면 예시)이 놓일 경로 계획 표. API 쪽 구조 규칙(`features/api-codegen` 의 structure 처리)을 그대로 따라 맞춘다.
2. 확인 뒤 구현: 폼 생성기(`features/form-codegen`)가 `ApiSettings.structure` 를 받아 파일 경로 · import 경로를 바꾼다.
3. 임시로 `flat` 을 박아 둔 곳 제거:
   - `src/widgets/form-preview/model/buildFormPreview.ts` (`structure: 'flat'`)
   - `scripts/verify-form.mjs` (`structure: 'flat'`) — 구조마다 검사하도록
   - (`src/pages/api-patterns/model/examples.ts` 는 패턴 가이드 예시용 — 그대로 둬도 됨)
4. `npm run verify` (전체), 화면 라이트 · 다크 확인, 설명서 · `docs/form-generator.md` 갱신.

## 2. D단계 — 처음에 구조 한 번 고르기 (나중)

처음 실행할 때 폴더 구조를 한 번 고르면 모든 단계(API 연동 · 상태 · 폼 · 이후 단계)가 그 구조를 따르게 한다. 프로젝트 설정에서 바꿀 수 있게.

## 3. 남은 메뉴 ("준비 중") — [roadmap.md](roadmap.md)

UI 컴포넌트 → 페이지 조립 → 목 데이터 · 테스트. 새 단계는 `.claude/skills/add-generator` 절차.

## 참고

- 화면을 바꾸면 `npm run guide:shots` 뒤 **실제로 바뀐 이미지만** 남기고 나머지는 `git checkout -- public/guide dist/guide` 로 되돌린다 (다시 찍으면 전부 재인코딩됨). `dist` 도 커밋한다.
- 브라우저 확인은 `npm run build` 뒤 390px(모바일) · 1400px 이상, 라이트 · 다크.
