# dev-generator — Claude 작업 지침

폐쇄망용 규칙 기반 코드 생성기 (API → 타입 · 함수 · React Query 훅, Swagger 연결, 생성 코드 실행 테스트).

- 작업 전: `.claude/skills/dev-generator/SKILL.md` 와 해당 영역의 `docs/*.md` 를 읽는다.
- **한국어로만 진행한다** — 최종 응답 · 화면 문구 · 문서 · 커밋 메시지뿐 아니라, 작업 중 쓰는 모든 글(도구 실행 사이의 진행 메시지 · 중간 보고 · 상태 안내 · 명령 설명 · 확인 결과 요약 · 질문)도 예외 없이 한국어. 한 문장이라도 영어로 쓰지 않는다.
  - 영어 자료(빌드 로그 · 오류 · 외부 문서)는 한국어로 풀어 전한다. 코드 식별자 · 명령어 · 원문 오류 문자열만 그대로 둔다.
  - 대화가 길어져 요약 · 이어 하기를 한 뒤에도 같다 (요약본이 영어여도 출력은 한국어).
- **공개 저장소**: 사내 주소 · 회사명 · 업무 전용 코드 · 사내 도메인 예시를 어디에도 넣지 않는다 (예시는 `example.com`, 상품 · 주문).
- **push 는 사용자 승인 후에만** (`main`). 로컬 백업 브랜치는 push 금지.
- **공통 요소 먼저 · 중복 만들지 않기**: UI · 레이아웃 · 훅 · 쿼리 · 상수를 새로 만들기 전에 공통 요소(`@/shared/ui` — 범용 `sharedUI` · 이 도구 전용 `kit`, `@/shared/lib` · `@/shared/config` · `@/shared/api`, 각 슬라이스 공개 API)에 같은 기능 · 형태가 있는지 먼저 찾아 그대로 쓴다. 없으면 한 화면 전용으로 만들지 말고 공통 자리(FSD 상 가장 낮은 알맞은 계층, 보통 `shared`)에 만들어 여러 곳이 같이 쓰게 한다 (예: API 고르기 드롭다운 `ApiSelect`). 같은 것을 두 곳에서 따로 만들었으면 합친다.
- **공통 UI 모양은 cva 변형으로**: 공통 컴포넌트의 크기 · 색 · 상태는 `class-variance-authority` 의 `cva` 로 변형(`xxxVariants`)을 만들고 `VariantProps` 로 속성 타입을 잡는다. 화면 파일에서 같은 클래스 묶음을 다시 적지 않는다.
- **오류는 경우의 수까지 고친다**: 보고된 API 의 증상만 고치지 않는다 — 같은 원인이 다른 API 에서 생길 경우(파라미터 위치 경로 · 쿼리 · 본문, 타입 숫자 · 배열 · 불리언, 선택지 유무, Swagger 2.0 · 3.x, 문서에 값이 없는 경우 등)를 찾아 함께 고치고, 그 경우들을 `npm run verify` 회귀 검사로 남긴다. 실제로 재현해 고쳐진 것을 확인한다.
- **생성 코드의 같은 UI 는 한 곳에서**: 단계가 달라도 같은 UI(입력칸 · 선택 상자 · 버튼 · 검색 줄 등)는 이미 있는 생성 함수(예: `entities/api` 의 `formViewParts` · `viewKit`)와 공통 선택지(`UI_KITS` · `FLAVORS` · `STORES`)를 그대로 써서 만든다. 단계마다 따로 마크업을 새로 쓰지 않는다 — 같은 키트면 2단계 · 3단계 화면이 같은 부품 · 같은 모양이어야 한다.
- **UI 크기 맞추기**: 한 줄에 놓이는 조작 부품(버튼 · 입력칸 · 선택 상자 · 체크 줄)은 높이를 같게 만든다 — sharedUI 는 같은 `size`(생성 코드는 `sm`, 높이는 `sharedUI/common/controlSize` 의 `CONTROL_HEIGHT`), Tailwind 생성 코드는 `h-9`. 생성기에 부품을 더하면 크기도 함께 정하고, `npm run verify:component` 의 "크기 맞춤" 검사를 통과시킨다.
- **모바일 = md(768px) 미만**: 화면 너비로 나누는 클래스는 `md:` (기본 = 모바일, `md:` = 태블릿 · PC), JS 는 `MOBILE_QUERY`. `sm:`(480px)은 sharedUI 크기 되돌리기에만 쓴다.
- **FSD 구조** (app › pages › widgets › features › entities › shared): 아래 계층만 import, 다른 슬라이스는 공개 API(`index.ts`)로만. `npm run check:fsd` 로 검사.
- 생성 규칙 · 변환기를 바꾸면 `npm run verify`, 화면을 바꾸면 라이트 · 다크로 브라우저 확인 — 수치 점검(가로 넘침 · 콘솔 오류 · 요소 개수)을 먼저 하고, 모양을 꼭 봐야 하는 곳만 1~2장 찍어 본다.
- **작업을 마치면 문서를 갱신한다** — `.claude/skills/update-docs/SKILL.md` 절차 (changelog · 해당 문서 · `docs/README.md` 의 문서 기준 커밋). 짧게.
- **앱 안 사용 설명서(`src/pages/guide/model/content.ts`)와 이미지(`npm run guide:shots`)는 사용자가 요청할 때만 갱신한다** (토큰 절약). 평소에는 changelog 항목에 `설명서 반영 대기:` 한 줄(고칠 문구 · 다시 찍을 이미지 번호)만 남기고, 요청이 오면 대기 항목을 모아 한 번에 반영한다. `npm run verify` 끝의 설명서 대조 ⚠ 도 대기 항목으로 적고, 설명서를 고친 뒤에는 `npm run verify:guide` 를 통과시킨다.
