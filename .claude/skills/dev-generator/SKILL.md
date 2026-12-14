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
| API 생성 규칙 (`src/generators/apiQuery`) | `docs/api-generator.md` |
| Swagger 변환 · 게이트 (`src/swagger`, `scripts/gate.mjs`) | `docs/swagger-gate.md` |
| 검증 · API 테스트 (`scripts/verify*.mjs`, `src/tester`) | `docs/testing.md` |
| 정해진 방향 · 제약 | `docs/decisions.md` |

## 명령

```bash
npm run build      # tsc -b + vite build → dist/index.html (dist 는 커밋한다)
npm run verify     # 주소 해석 → 생성 → tsc → 목 서버 실행 검사
npm run verify -- --openapi <문서.json> [--unwrap data] [--singles]   # 실제 Swagger 전체 검사
npm run gate       # 게이트 (http://127.0.0.1:5180), 빌드 후
npm run icons      # public/icons 아이콘 다시 그리기
```

환경: Windows + Git Bash. `python` 없음 — 파일 일괄 수정은 Node 스크립트(임시 폴더)나 Edit 도구로.

## 반드시 지킬 것

1. **공개 저장소** — 사내 주소 · 회사명 · 업무 전용 코드 · 사내 도메인 예시를 코드 · 주석 · 문서 · 테스트 픽스처에 넣지 않는다. 예시는 상품 · 주문, 주소는 `example.com`. 커밋 전에 diff 와 `dist/index.html` 을 검색해 확인한다.
2. **push 는 사용자 승인 후에만**, `main` 만. 로컬 백업 브랜치는 절대 push 하지 않는다.
3. **UI 는 sharedUI 래퍼**(`src/framework/ui.tsx`)로 만든다. 표는 `plain-table` 클래스.
4. **다크모드**: 새 색은 Tailwind 클래스(임의 색 `text-[#…]` 포함)로 쓰면 PostCSS 가 `.dark` 버전을 만든다. 인라인 style 색은 자동 변환되지 않는다. 화면을 바꾸면 라이트 · 다크 둘 다 확인.
5. **생성 규칙을 바꾸면 `npm run verify`**. 새 경우는 예시(`API_SAMPLES`)나 `scripts/verify.mjs` 케이스로 추가하고, 고치기 전 코드에서 새 검사가 실패하는지도 확인한다.
6. 화면 · 문서 · 커밋 메시지는 **한국어**. 커밋 메시지는 제목 + `-` 항목.
7. 사내 Swagger 로 검사할 때는 문서를 임시 폴더에 받고 `--openapi` 로만 쓴다. 실제 계정 로그인(fake-login 등)은 사용자가 직접 한다.

## 자주 하는 작업

- **생성 코드 모양 변경**: `genApi.ts` / `genQuery.ts` / `genTypes.ts` · `printType.ts` → verify → `.verify-out/index.txt` 로 실패 케이스 위치 확인 (`--print` 로 코드 보기).
- **입력 화면 변경**: `src/generators/apiQuery/Form.tsx` (단계 ①~⑦ Section).
- **Swagger 변환 규칙**: `src/swagger/openapi.ts` → `scripts/fixtures/openapi-sample.json` 에 경우 추가 → verify.
- **API 테스트 실행기**: `src/tester/runtime.ts` (모듈 해석 · tracedFetch · classify · checkType), 화면 `ApiTester.tsx`.
- **새 메뉴 페이지**: `src/framework/menu.ts` (`page`) + `App.tsx` 분기. 페이지 간 이동은 `dev-generator:navigate` 이벤트.
- **새 생성 단계**: `add-generator` 스킬.

## 브라우저로 확인

헤드리스 Chrome(CDP) 일회성 스크립트를 임시 폴더에 만들어 `dist/index.html`(file://) 또는 게이트 주소를 연다. React 입력은 네이티브 setter + `input` 이벤트, 클릭은 실제 마우스 이벤트(`Input.dispatchMouseEvent`)로 — JS `click()` 은 가려진 버튼 문제를 숨긴다. 콘솔 오류 0 확인. 자세한 내용 `docs/testing.md`.

## 마무리

1. `npm run build` · `npm run verify` 통과
2. 공개 저장소 점검 (사내 문자열 검색)
3. **`update-docs` 스킬로 문서 갱신** (changelog · 해당 문서 · 문서 기준 커밋)
4. 커밋 (로컬) → 사용자에게 결과 보고 + push 여부 질문
