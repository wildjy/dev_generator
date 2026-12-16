# dev-generator — Claude 작업 지침

폐쇄망용 규칙 기반 코드 생성기 (API → 타입 · 함수 · React Query 훅, Swagger 연결, 생성 코드 실행 테스트).

- 작업 전: `.claude/skills/dev-generator/SKILL.md` 와 해당 영역의 `docs/*.md` 를 읽는다.
- **한국어로만 진행한다** — 최종 응답 · 화면 문구 · 문서 · 커밋 메시지뿐 아니라, 작업 중 쓰는 모든 글(도구 실행 사이의 진행 메시지 · 중간 보고 · 상태 안내 · 명령 설명 · 확인 결과 요약 · 질문)도 예외 없이 한국어. 한 문장이라도 영어로 쓰지 않는다.
  - 영어 자료(빌드 로그 · 오류 · 외부 문서)는 한국어로 풀어 전한다. 코드 식별자 · 명령어 · 원문 오류 문자열만 그대로 둔다.
  - 대화가 길어져 요약 · 이어 하기를 한 뒤에도 같다 (요약본이 영어여도 출력은 한국어).
- **공개 저장소**: 사내 주소 · 회사명 · 업무 전용 코드 · 사내 도메인 예시를 어디에도 넣지 않는다 (예시는 `example.com`, 상품 · 주문).
- **push 는 사용자 승인 후에만** (`main`). 로컬 백업 브랜치는 push 금지.
- **FSD 구조** (app › pages › widgets › features › entities › shared): 아래 계층만 import, 다른 슬라이스는 공개 API(`index.ts`)로만. `npm run check:fsd` 로 검사.
- 생성 규칙 · 변환기를 바꾸면 `npm run verify`, 화면을 바꾸면 라이트 · 다크로 브라우저 확인.
- **작업을 마치면 문서를 갱신한다** — `.claude/skills/update-docs/SKILL.md` 절차 (changelog · 해당 문서 · `docs/README.md` 의 문서 기준 커밋).
