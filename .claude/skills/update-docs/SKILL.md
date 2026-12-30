---
name: update-docs
description: dev-generator 저장소에서 작업(커밋)을 마친 뒤 docs/ 상세 문서 · README · 스킬을 최신 코드에 맞게 갱신하는 절차. "문서 최신화", "문서 갱신", "docs 업데이트" 요청이나 기능 작업을 마무리할 때 사용한다.
---

# 문서 갱신 절차

## 1. 무엇이 바뀌었나

```bash
# docs/README.md 의 "문서 기준 커밋" 값을 BASE 로
git log --oneline BASE..HEAD
git diff --stat BASE..HEAD
git status -s            # 아직 커밋 안 한 변경도 포함
```

커밋 메시지 본문과 diff 를 보고, 아래 대응표로 고칠 문서를 고른다.

## 2. 대응표

| 바뀐 곳 | 고칠 문서 |
|---|---|
| `src/features/api-codegen/**`, `src/entities/api/**` (생성 규칙 · 입력 · 타입) | `docs/api-generator.md` |
| `src/features/form-codegen/**`, `scripts/verify-form*.mjs` | `docs/form-generator.md` |
| `src/features/page-codegen/**`, `scripts/verify-page.mjs` | `docs/page-generator.md` |
| `src/pages/practice/**`, `scripts/practice-code.mjs` · `check-practice-browser.mjs` | `docs/architecture.md` "실습" |
| `src/features/module-codegen/**`, `scripts/verify-module.mjs` · `check-module-browser.mjs` | `docs/module-generator.md` |
| `src/features/mock-codegen/**`, `scripts/verify-mock.mjs` | `docs/mock-test-generator.md` |
| `src/features/swagger-import/**`, `src/pages/swagger/**`, `scripts/gate.mjs` · `gate-core.mjs`, `vite.config.ts`(devGate), `src/shared/api/gate.ts` | `docs/swagger-gate.md` |
| `scripts/verify*.mjs`, `scripts/fixtures/**`, `src/features/api-test/**`, `src/pages/api-test/**` | `docs/testing.md` |
| `src/app/**`, `src/shared/**`, `src/widgets/**`, `src/pages/generator`, 새 슬라이스 · 계층 이동, `scripts/check-fsd.mjs`, 저장 키, 빌드 설정, 다크모드, `src/app/styles/**` | `docs/architecture.md` |
| 사용자와 정한 방향 · 제약 | `docs/decisions.md` (날짜 포함) |
| 새 한계 발견 · 해결, 다음 할 일 | `docs/roadmap.md` |
| 사용 방법 · 명령 · 메뉴 | 루트 `README.md` |
| 화면 · 버튼 이름 · 사용 흐름 | **사용자가 요청할 때만** 앱 안 사용 설명서 `src/pages/guide/model/content.ts` + `npm run guide:shots` (이미지). 평소에는 changelog 항목에 `- 설명서 반영 대기: …` 한 줄(고칠 문구 · 이미지 번호, 예: `(1) 테스트할 API 문구 · 14 · 17`). 요청이 오면 문서 기준 커밋 이후의 대기 줄을 모아 반영하고, 반영한 커밋을 changelog 에 적는다 |
| 작업 방식 · 명령 · 규칙 | `.claude/skills/*/SKILL.md`, `CLAUDE.md` |
| 공통 요소 추가 · 이동 (`src/shared/ui/**`, `src/shared/lib/**`, `src/entities/api/model/constants.ts` · `store.ts`) | `docs/architecture.md` 의 "공통 요소" 표 |
| **항상** | `docs/changelog.md` 맨 위 항목 + `docs/README.md` 의 문서 기준 커밋 |

## 3. 쓰는 방법

- **코드에서 확인한 사실만** 쓴다. 함수 · 파일 · 키 이름은 실제 이름 그대로 (grep 으로 확인).
- changelog 항목: `## 날짜 · 커밋 — 제목` + 무엇을 · 왜 · 검증 결과(케이스 수 · 검사 수).
- 숫자(케이스 수, 검사 수, 번들 크기)는 이번에 실제로 돌린 결과로 바꾼다.
- 표 · 목록 위주로 짧게. 한국어.
- **공개 저장소**: 사내 주소 · 회사명 · 업무 데이터 금지 (예시는 `example.com`, 상품 · 주문).
- 없어진 기능 · 파일은 문서에서도 지운다.

## 4. 확인

```bash
# 문서에 적힌 파일 경로가 실제로 있는지 (예)
grep -ohE '`(src|scripts|docs)/[^`]+`' docs/*.md | tr -d '`' | sort -u | while read p; do [ -e "${p%%(*}" ] || echo "없음: $p"; done
```

- 사내 문자열 검색으로 공개 저장소 점검.
- 문서 기준 커밋: 문서 커밋을 따로 만들면 **그 직전 기능 커밋**을 적는다 (문서는 그 커밋까지의 내용을 설명).

## 5. 커밋

문서만 바뀌었으면 `문서: …` 제목으로 별도 커밋, 기능 작업과 함께라면 같은 커밋에 포함. push 는 사용자 승인 후.
