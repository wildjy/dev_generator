# 개발 자동화 프레임 (dev-generator)

인터넷이 없는 폐쇄망에서도 쓸 수 있는 **규칙 기반 코드 생성기**입니다. AI 없이 동작하며, 같은 입력을 넣으면 항상 같은 코드가 나옵니다.
첫 번째 생성기는 **API → 타입 · API 호출 함수 · useQuery/useMutation** 이고, 결과를 레벨 1~5 중에서 골라 쓸 수 있습니다.

## 실행

| 상황 | 방법 |
|---|---|
| 개발 PC (인터넷 O) | `npm install` → `npm run dev` |
| 배포용 빌드 | `npm run build` → `dist/` 생성 |
| **폐쇄망 PC** | `dist/` 폴더(`index.html` + `fonts/`)만 복사 → `index.html` 더블클릭 |

- `dist/index.html` 에 JS/CSS 가 모두 들어 있어 서버나 Node.js 가 필요 없습니다. (`vite-plugin-singlefile`)
- 입력값, 설정, 프리셋은 브라우저 localStorage 에 자동 저장됩니다.
- 팀원과 공유할 때는 상단 **내보내기/가져오기**(JSON 파일)를 사용합니다.
- `file://` 환경에서 클립보드 접근이 막히면 `execCommand` 방식으로 복사합니다. 그래도 실패하면 코드를 직접 선택해서 복사하세요.

## 사용 순서

1. API 주소를 붙여넣고 **URL 분석**을 누릅니다. Swagger 의 `GET /path?x={x}` 형태 그대로 붙여넣어도 됩니다. 메서드, path/query 파라미터, 함수명이 자동으로 채워집니다.
2. 메서드와 용도를 고릅니다. GET 은 조회용만 가능하고, POST 이상은 **조회용(useQuery)** 과 **변경용(useMutation)** 중에서 고릅니다. 고른 메서드 · 용도에 맞춰 입력칸의 예시(placeholder)가 바뀝니다.
3. 파라미터를 추가하거나 수정합니다. 각 행에 이름, 타입, 위치(path/query/body), 필수 여부, 설명을 입력합니다.
4. queryKey 방식을 고릅니다: 함수명 기반 / 도메인 prefix / 파라미터 객체 / 고정 키. 선택지마다 미리보기가 표시됩니다.
5. 응답 Example Value 를 붙여넣고 타입 이름을 정합니다. 공통 래퍼가 있으면 래퍼 해제 키(예: `data`)를 입력합니다.
6. **출력**을 누른 뒤 L1~L5 를 바꿔 보며 필요한 탭(types / api / queries)을 복사하거나 저장합니다.

⚙ **프로젝트 설정**에서 다음 관례를 바꿀 수 있습니다: apiClient import 문, 호출식, 타입·api import 경로, URL 에서 제거할 prefix(예: `/api/v1`).

## 예시 (상단 "예시 불러오기")

메서드 × 용도 조합마다 하나씩, 일반적인 상품 · 주문 API 로 구성했습니다.

| 메서드 · 용도 | 예시 | 보여주는 것 |
|---|---|---|
| GET · 조회 | 상품 목록 `GET /api/v1/products?categoryId=…` | query 파라미터 4개(선택 포함), 공통 래퍼 `data` 해제, 파라미터 객체 키 |
| GET · 조회 | 상품 상세 `GET /api/v1/products/{productId}` | path 파라미터, 중첩 객체 · 배열 타입, 도메인 prefix 키 |
| POST · 조회 | 상품 검색 `POST /api/v1/products/search` | body 예시로 요청 타입 생성, POST 인데 `useQuery` |
| POST · 변경 | 주문 생성 `POST /api/v1/orders` | body 파라미터 행, `useMutation` + 조회 캐시 무효화 |
| PUT · 변경 | 상품 전체 수정 `PUT /api/v1/products/{productId}` | path + body 예시 |
| PATCH · 변경 | 재고 수정 `PATCH /api/v1/products/{productId}/stock` | path + body 1개, 응답 없음 |
| DELETE · 변경 | 상품 삭제 `DELETE /api/v1/products/{productId}` | path 만, 응답 없음(void) |

## 레벨

| Lv | 타입 | API 함수 | Query / Mutation |
|---|---|---|---|
| 1 기본 | 인라인 `type` 하나 | `fetch` 직접 호출 | 컴포넌트 안에서 바로 사용하는 예시 |
| 2 분리 | 중첩 객체를 `interface` 로 분리 | 공통 `apiClient()`(ky) | 커스텀 훅 + `enabled` |
| 3 팀 표준 | 예시값 JSDoc, 같은 구조 중복 제거 | 도메인 객체 `xxxApi` | `queryKeys` + `queryOptions` 객체 + 훅, mutation options |
| 4 타입 안전 | `Params` 단일 객체, `ApiResponse<T>` | `searchParams`, `AbortSignal` | Key Factory + v5 `queryOptions()`, `select` 제네릭, `UseMutationOptions` + invalidate |
| 5 고급 | 런타임 타입 가드 `isXxx()` | 엔드포인트 상수, 응답 구조 경고 | Suspense / prefetch / invalidate 헬퍼, `keepPreviousData`, `mutationKey` + `onSettled` |

## 검증

```bash
npm run verify            # 22개 입력 × 레벨 5 = 110개 조합을 실제 ky / @tanstack/react-query 타입으로 tsc 검사
npm run verify -- --print # 생성된 코드도 함께 출력
```

생성 규칙(`src/generators/**`)을 수정한 뒤에는 반드시 실행하세요.

## 구조

```
scripts/
└─ verify.mjs            # 생성 코드 컴파일 검증
public/
└─ fonts/                # Pretendard (SIL OFL 1.1)
src/
├─ framework/            # 생성기에 상관없는 공통 틀
│  ├─ types.ts           # Generator 인터페이스 (플러그인 규격)
│  ├─ registry.ts        # 생성기 등록
│  ├─ OutputPanel.tsx    # 레벨 선택 · 탭 · 복사/저장
│  ├─ CodeBlock.tsx      # 외부 의존성 없는 하이라이터
│  ├─ ui.tsx             # 화면 공통 컴포넌트 (버튼 · 입력 · 탭 · 모달 · 토스트 등)
│  ├─ cn.ts              # 클래스 결합 (clsx + tailwind-merge)
│  └─ io.ts              # 클립보드 · 파일 · localStorage
├─ generators/apiQuery/  # 첫 번째 생성기
│  ├─ parseUrl.ts        # URL → 메서드/파라미터/함수명
│  ├─ inferType.ts       # JSON → 구조 추론 (배열 병합, optional, null)
│  ├─ printType.ts       # 구조 → interface / 타입 가드
│  ├─ spec.ts            # 입력 정규화
│  ├─ genTypes.ts · genApi.ts · genQuery.ts   # 레벨별 코드 생성
│  ├─ generate.ts        # 레벨 설명 · 검증 · 예시 입력
│  └─ Form.tsx           # 입력 화면
└─ styles.css            # Tailwind + 레이아웃 · 코드 뷰어 스타일
```

### 새 생성기 추가

`src/generators/<이름>/index.ts` 에서 `Generator<Input, Settings>` 를 구현해 export 하고, `framework/registry.ts` 에 추가하면 상단 탭에 나타납니다.

## 화면 구성

- 화면 컴포넌트는 `src/framework/ui.tsx` 에 Tailwind 로 직접 만들었습니다. 외부 UI 라이브러리 · 이미지 · CDN 을 쓰지 않고, 아이콘도 인라인 SVG 라 폐쇄망에서 그대로 보입니다.
- Tailwind 는 기본 팔레트를 쓰고, 글자 크기 `3xs` · `2xs` · `md` 와 굵기 `md` · `semi` 만 추가했습니다. (`tailwind.config.ts`, `src/framework/cn.ts`)
- 모달은 우상단 X · ESC · 바깥 클릭 · 하단 버튼으로 닫힙니다.
