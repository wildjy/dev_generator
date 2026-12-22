# 결정 사항 · 제약

작업 전에 확인할 것. 바뀌면 날짜와 함께 고친다.

## 목적

- 인터넷 · AI 도구를 쓸 수 없는 **폐쇄망에서 쓰는 규칙 기반 코드 생성기**.
- 최종 목표: **실제 Swagger 에 연결해 API 코드를 자동 생성**하고, 이어서 화면(상태 · 폼 → UI 컴포넌트 → 페이지 조립 → 목 데이터 · 테스트)까지 단계별로 만든다.

## 결정 (2026-12-14 기준)

| 항목 | 결정 |
|---|---|
| 실행 형태 | `dist/index.html` 한 파일 (`file://` 더블클릭). 외부 CDN · 이미지 없음. 게이트는 선택 기능 |
| 저장소 | GitHub **공개** 저장소, `main` 브랜치 |
| 공통 요소 (2026-12-17) | UI · 레이아웃 · 훅 · 쿼리 · 상수는 공통 요소(`@/shared/ui` kit · `shared/lib` · `shared/config` · `entities/api`)를 먼저 찾아 쓰고, 같은 기능 · 형태를 따로 만들지 않는다. 없으면 FSD 상 가장 낮은 알맞은 계층에 만들어 같이 쓴다 (목록: `docs/architecture.md` "공통 요소") |
| 공통 UI 변형 (2026-12-17) | kit 컴포넌트의 크기 · 색 · 상태는 `cva` 변형 + `VariantProps` 로 관리한다 (화면 파일에서 같은 클래스 묶음을 다시 적지 않음) |
| 모바일 기준 (2026-12-17) | md(768px) 미만을 모바일로 본다 — 폴더블 · 큰 휴대폰 대응 (전: sm 480px) |
| 실사용 화면 모양 (2026-12-17) | 조회 화면은 값이 많아도 표 대신 카드("항목 : 값", JSON 을 읽듯). 다음 단계(UI 컴포넌트 · 페이지 조립)의 실사용 화면도 이것을 따른다 |
| 사내 코드 | 넣지 않는다. 사내 주소 · 회사명 · 업무 전용 컴포넌트 · 사내 도메인 예시 금지. 예시는 상품 · 주문, 주소는 `example.com` |
| UI | `src/shared/ui/sharedUI` 공통 컴포넌트를 **그대로** 사용. 사내 전용 부분만 대체 |
| sharedUI · kit 나누기 (2026-12-22) | 범용 컴포넌트는 `shared/ui/sharedUI` 에 두고 우리가 만든 것도 여기에 더한다. `shared/ui/kit` 에는 이 도구 전용(API 표시 · 화면 틀)과 이 도구 크기로 맞춘 얇은 래퍼만. sharedUI → kit import 금지 (`check:fsd`) |
| 레벨 3 | 팀 표준: `import apiClient from '@/shared/api'`, 도메인 `xxxApi` 객체, `queryKeys` / `queryOptions` 객체 + 훅 |
| 메서드 · 용도 (2026-12-23) | GET 은 조회용만, PUT · PATCH · DELETE 는 변경용만, POST 만 조회용(useQuery) / 변경용(useMutation) 선택. POST 의 처음 값은 변경용, 이름 · 설명 · 주소가 검색 · 조회면 조회용 |
| 생성 코드 대상 버전 | ky 1.14.3, @tanstack/react-query 5.90.20 |
| 쌓기 | 출력할 때마다 누적, 도메인별 한 파일, queryKey · 타입도 같이 늘어난다 |
| 폴더 구조 | **FSD** (app › pages › widgets › features › entities › shared). 다른 슬라이스는 공개 API(`index.ts`)로만, 규칙은 `npm run check:fsd` 로 강제 (2026-12-14) |
| 다크모드 | 전체 페이지 · 모든 컴포넌트 (PostCSS 자동 + 수동 보정) |
| 선택 쿼리 | 값이 없으면 요청에서 뺀다 (모든 레벨) |
| Swagger 연결 | **게이트 방식** (내 PC 의 로컬 중계 서버). 어떤 Swagger 든 연결 정보만 넣으면 같은 방식으로 생성 |
| 타입 출처 | Swagger 로 가져온 API 는 스키마 그대로, 예시를 고치면 예시 추론 |
| 인증 | 게이트가 쿠키 보관. 실제 계정 로그인은 사용자가 직접 실행 |
| push | 사용자 승인 후에만. 로컬 백업 브랜치는 올리지 않는다 |
| 언어 | 화면 · 문서 · 커밋 메시지 한국어 |
| 문서 | 작업마다 `docs/` 갱신 (docs/README.md 갱신 규칙) |
| 상태 · 폼 (2단계, 2026-12-15) | 1단계에서 쌓은 API 의 요청 값으로 **입력 폼(변경) · 검색 조건 폼(조회) 둘 다**. 폼 방식은 **직접 useState · react-hook-form + zod** 두 가지를 탭으로 고른다. 화면 상태 관리는 **createSlice · create(zustand) · createContext + useContext · Redux Toolkit + React Query · useQuery(React Query 만)** 다섯 가지를 모두 만들어 탭으로 고른다. URL 쿼리 동기화는 **Next.js**(`next/navigation`). 서버 검증 오류는 일반 예시 `{ errors: [{ field, message }] }` 모양, 키 이름은 설정에서 바꾼다. 값 제약은 Swagger 검증 키워드에서 가져온다 |
| 상태 · 폼 폴더 구조 (C단계, 2026-12-21) | 1단계와 같은 구조를 따른다. FSD 는 폼마다 `features/{폼}` 슬라이스(+ `index.ts`), 도메인 폴더형은 1단계 `features/{도메인}/` 의 `forms` · `hooks` · `stores` · `components`(index.ts 는 새로 만들지 않고 더할 줄을 안내), 레이어형은 `src/forms` · `src/hooks/forms` · `src/stores` · `src/components/{도메인}`. `app/store.ts` 는 모든 구조에서 `src/app/store.ts` |
| UI 컴포넌트 3-A (2026-12-22) | API 를 규칙으로 분석해 화면 종류 · 열을 정하고, 사용자는 화면 설계표에서 고친다 (판단 근거를 보여 줌). 순서는 3-A 목록 · 상세 → 3-B 입력 · 검색 → 3-C 미리 보기. 목록 모양은 표(기본) · 카드 탭으로 고른다 — 위 "실사용 화면 모양"(카드)은 API 테스트 실사용 화면에만 적용. FSD 는 화면마다 `widgets/{화면}` 슬라이스, 실사용 화면 부품은 `entities/api` 로 내려 같이 쓴다. sharedUI 경로는 3단계 ⚙ 설정에 따로 둔다 |
| UI 컴포넌트 3-B (2026-12-22) | 입력 · 검색 화면은 2단계 폼 훅 · 화면 상태 훅을 가져와 그린다 (폼 로직을 3단계에 다시 만들지 않음). 2단계 폼 바탕은 `entities/api` 로 내려 두 단계가 같은 화면 코드(`formViewParts`)를 쓰고 3단계는 부품만 sharedUI 로. 입력칸은 3단계에서 고치지 않고 2단계 저장 입력을 읽는다. 목록 위 검색 조건은 목록 화면을 그대로 두고 `{목록}WithSearch` 를 따로 둔다 |
| 폴더 구조 고르기 (D단계, 2026-12-21) | **처음 열 때 창으로 한 번** 고르고(이미 설정을 저장한 사용자도 한 번), 값은 **프레임 공통 키** `project:structure` 하나 — 모든 단계가 따른다. 바꾸는 곳: 헤더 "구조" 버튼(같은 창) · 각 단계 출력 패널 칩 · 1단계 ⚙ |

## 하지 않기로 한 것

- 외부 UI 라이브러리 · 아이콘 CDN · 웹폰트 CDN.
- 사내 Swagger 문서 · 응답 데이터를 저장소(예시 · 테스트 픽스처 포함)에 넣기.
- 게이트를 외부에 여는 것 (127.0.0.1 전용).
