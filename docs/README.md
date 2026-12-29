# 개발 자동화 프레임 — 상세 문서

사용법 요약은 루트 [README.md](../README.md), 여기는 **구조 · 규칙 · 결정 사항을 자세히** 적는 곳입니다.

> 문서 기준 커밋: `c64a3f7` 다음 커밋 (2026-12-30) — 이 커밋까지의 내용이 반영되어 있습니다.
> 작업 후에는 [문서 갱신 규칙](#문서-갱신-규칙)대로 이 값과 해당 문서를 함께 고칩니다.

| 문서 | 내용 |
|---|---|
| [architecture.md](architecture.md) | 전체 구조, **FSD 폴더 · 의존 규칙**, 화면 · 메뉴, 브라우저 저장 키, 빌드 · 다크모드, 색 규칙 |
| [api-generator.md](api-generator.md) | API 연동 생성기: 입력 모델, URL · curl 해석, 레벨별 출력, 쌓기 규칙, 타입 생성 |
| [form-generator.md](form-generator.md) | 상태 · 폼 생성기(2단계): API → 입력칸, 폼 방식 · 화면 상태 탭, 레벨별 출력, 검증 규칙, verify-form |
| [component-generator.md](component-generator.md) | UI 컴포넌트 생성기(3단계): API 응답 분석 규칙 · 필드 역할, 화면 설계표, 레벨별 출력, 폴더 경로, verify-component |
| [ui-component-stage3.md](ui-component-stage3.md) | 3단계 전체 설명 (3-A · 3-B · 3-C): 흐름 · 분석기 · 레벨 · 입력 · 검색 · 미리 보기 · L5 경계값 점검 · 파일 지도 · 한계와 수정 후보 |
| [page-generator.md](page-generator.md) | 페이지 조립 생성기(4단계): 화면 고르기 · 추천 · 주소 · 연결 · 수정 · 삭제 · 블록 · 레이어 팝업, 레벨별 출력, 파일 위치, verify-page |
| [module-generator.md](module-generator.md) | 모듈 조립 생성기: 입력 · 만드는 파일 · 공통 틀 동작 · iframe 미리 보기 · 검증 |
| [module-plan.md](module-plan.md) | 모듈 조립 **계획** (M0 ~ M6, 모두 구현): 격자에 레이아웃을 그리고 완성 모듈 25종을 끌어다 놓아 여러 페이지의 사이트 초안 만들기 |
| [mock-test-generator.md](mock-test-generator.md) | 목 데이터 · 테스트 생성기(5단계): MSW · fetch 대역, Vitest · Jest, 레벨별 출력, 경로 순서 규칙, verify-mock |
| [api-patterns.md](api-patterns.md) | **팀용 API 코드 패턴 가이드** — 레벨 고르기 · queryKey · 무한 스크롤 · 캐시 갱신 · 오류 처리 예제 (앱 메뉴 › 안내와 같은 내용, `npm run docs:patterns` 로 생성) |
| [swagger-gate.md](swagger-gate.md) | 게이트(로컬 중계 서버)와 Swagger → 입력값 변환 규칙 |
| [testing.md](testing.md) | `npm run verify`(FSD 규칙 · 주소 해석 · 타입 · 실행 검사 · 상태 · 폼), API 테스트 페이지, 브라우저 점검 방법 |
| [decisions.md](decisions.md) | 정해진 방향 · 제약 (공개 저장소, sharedUI, 오프라인 …) |
| [changelog.md](changelog.md) | 커밋 단위 변경 이력 |
| [next-steps.md](next-steps.md) | **다음 작업 (이어서 할 일)** — 남은 후보와 순서 |
| [roadmap.md](roadmap.md) | 남은 일 · 알려진 한계 |
| [conditional-branch-patterns.md](conditional-branch-patterns.md) | 조건 분기 · 예외 처리 패턴 조사 (원본 그대로) — 자동화 단계 참고 자료 |

Claude 작업용 절차서는 [`.claude/skills/`](../.claude/skills) 에 있습니다.

| 스킬 | 쓰는 때 |
|---|---|
| `dev-generator` | 이 저장소에서 기능을 고치거나 추가할 때 (명령 · 구조 · 지켜야 할 규칙) |
| `update-docs` | 작업을 마친 뒤 문서를 최신으로 맞출 때 |
| `add-generator` | 새 단계 · 새 생성기를 만들 때 |

## 문서 갱신 규칙

작업(커밋)을 마칠 때마다:

1. [changelog.md](changelog.md) 맨 위에 항목 추가 (커밋 · 날짜 · 무엇을 · 왜 · 검증 결과).
2. 바뀐 영역의 문서를 고친다 — 어느 문서인지는 `update-docs` 스킬의 대응표 참고.
3. 위의 **문서 기준 커밋**을 최신 커밋으로 바꾼다.
4. 사용자가 쓰는 방법이 바뀌었으면 루트 README 도 고친다.
5. 공개 저장소이므로 사내 주소 · 회사명 · 업무 데이터는 문서에도 쓰지 않는다 (예시는 `example.com`, 상품 · 주문).
