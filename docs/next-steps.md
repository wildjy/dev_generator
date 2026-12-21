# 다음 작업 (이어서 할 일)

> 기록: 2026-12-21 · 기준 커밋 `63d3259`. 다른 곳에서 이어 할 때 `git pull` 뒤 이 문서부터 읽는다.
> 작업 규칙은 `CLAUDE.md` · `.claude/skills/dev-generator/SKILL.md` (한국어로만, push 는 승인 후, FSD, 작업 뒤 문서 갱신).

## 지금까지 (최근 마친 것)

- **C단계 완료** (`63d3259`): 상태 · 폼이 1단계 폴더 구조(FSD · 도메인 폴더형 · 레이어형 · 평면)를 따른다 — 경로 규칙 `shared/config/structure.ts` 의 `form`, 자세히 [form-generator.md](form-generator.md) "폴더 구조".
- 개발 서버 `127.0.0.1:5181` 고정 (gate 5180 과 동시 실행).
- 자세한 내역은 [changelog.md](changelog.md).

## 1. D단계 — 처음에 구조 한 번 고르기 (다음 순서)

지금은 폴더 구조를 1단계 ⚙ 설정(또는 출력 패널 "생성 파일" 위 칩)에서 고르고, 2단계는 그것을 따르기만 한다 (2단계 ⚙ 설정에 안내만).
처음 실행할 때 폴더 구조를 한 번 고르면 모든 단계(API 연동 · 상태 · 폼 · 이후 단계)가 그 구조를 따르게 한다. 프로젝트 설정에서 바꿀 수 있게.

- 먼저 사용자에게 화면 흐름(처음 고르기 · 바꾸는 곳)을 보여 주고 확인받기.
- 저장 위치: 지금 `ApiSettings.structure`(`api-query:settings`) — 프레임 공통 설정으로 옮길지 결정.
- 2단계 출력 패널에도 구조 칩(`FilesAside`)을 둘지.

## 2. 남은 메뉴 ("준비 중") — [roadmap.md](roadmap.md)

UI 컴포넌트 → 페이지 조립 → 목 데이터 · 테스트. 새 단계는 `.claude/skills/add-generator` 절차.

## 참고

- 화면을 바꾸면 `npm run guide:shots` 뒤 **실제로 바뀐 이미지만** 남기고 나머지는 `git checkout -- public/guide dist/guide` 로 되돌린다 (다시 찍으면 전부 재인코딩됨). `dist` 도 커밋한다.
- 브라우저 확인은 `npm run build` 뒤 390px(모바일) · 1400px 이상, 라이트 · 다크.
