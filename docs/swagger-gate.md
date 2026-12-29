# Swagger 연결 · 게이트

목표: **어떤 Swagger(OpenAPI) 서버든 연결 정보만 넣으면, API 를 골라 "API 연동" 입력값을 자동으로 채우고 같은 방식으로 생성**한다.

```
브라우저 (http://127.0.0.1:5180, window.__GATE__ = { token })
   │  /__gate/proxy  (x-gate-token, x-gate-url)
   ▼
게이트 scripts/gate.mjs  ── 쿠키 보관 (호스트별, 메모리)
   │  일반 HTTP 요청 (CORS 없음)
   ▼
Swagger 문서 · 실제 API 서버
```

## 게이트 (`scripts/gate.mjs` · `scripts/gate-core.mjs`)

```bash
npm run gate                       # 빌드(pregate) 후 게이트 시작 · 브라우저 자동 열기 (--open) — 실사용
GATE_PORT=5190 npm run gate        # 포트 변경
npm run dev                        # 개발 서버(http://127.0.0.1:5181 고정, gate(5180) 와 동시 실행 가능)에도 같은 중계가 붙음 — 프레임 개발용, 저장하면 바로 반영(HMR)
```

| 상황 | 쓰는 것 | 반영 |
|---|---|---|
| 실사용 (API 연동 · 테스트 · Swagger) | `npm run gate` — 빌드한 `dist/index.html` | 소스를 고쳐도 자동 반영 안 됨. 게이트를 켠 채 `npm run build` 후 새로고침 (요청마다 `dist/index.html` 을 새로 읽음) |
| 프레임 개발 | `npm run dev` — Vite 개발 서버 + 게이트 중계(`vite.config.ts` 의 `devGate`) | 저장하면 바로 반영, 화면 상태 유지. 마무리 전에 `npm run build` 결과(게이트)로 한 번 확인 |

- 중계 · 토큰 · 쿠키 보관은 `gate-core.mjs` 의 `createGate({ port })` 하나 — `handle(req, res)`(`/__gate/*` 처리, 아니면 false), `inject(html)`(`window.__GATE__` 넣기). `gate.mjs` 는 정적 파일 제공 + 이것, 개발 서버는 미들웨어 + `transformIndexHtml` 로 같은 것을 쓴다 (`apply: 'serve'` 라 빌드에는 안 들어감). 개발 서버는 `127.0.0.1` 에만 열린다.
- Node 기본 모듈만 쓴다 (의존성 없음, Node 18+ 의 `fetch`).
- `GET /` → `dist/index.html` 에 `<script>window.__GATE__={token,port,version}</script>` 를 넣어 준다. 그 밖의 경로는 `dist/` 정적 파일 (상위 폴더 접근 차단).
- 게이트 API (모두 `x-gate-token` 필요, Origin 이 있으면 `http://127.0.0.1:<port>` · `http://localhost:<port>` 만):

| 경로 | 동작 |
|---|---|
| `ANY /__gate/proxy` | `x-gate-url` 의 주소로 같은 메서드 · 헤더 · 본문을 보내고 응답을 그대로 돌려준다. 보관한 쿠키 + `x-gate-cookie` 를 붙인다. 응답의 `Set-Cookie` 는 보관하고 `x-gate-stored-cookies` 로 이름을 알려 준다. `x-gate-ms` = 걸린 시간. 리다이렉트는 따라가지 않음, 30초 제한. 주소가 하나라 응답은 늘 `cache-control: no-store` (원래 서버의 캐시 헤더를 넘기면 다른 서버 응답이 섞임) |
| `GET /__gate/status` | `{ ok, cookies: [{ host, names }] }` |
| `POST /__gate/cookie` | `{ url, cookie }` — 그 호스트의 쿠키를 `a=1; b=2` 로 통째로 지정, 빈 값이면 삭제 |

- 연결 실패는 `502 { gateError, code }`. 프런트의 `gateFetch` 가 게이트 자체 오류(토큰 만료 403 등 포함 — 중계한 응답에 붙는 `x-gate-ms` 가 없음)를 브라우저 fetch 처럼 `TypeError('게이트: …')` 로 바꾼다 → API 테스트에서 "네트워크 오류" 로 분류.
- **보안**: `127.0.0.1` 에만 열림 / 실행마다 새 토큰 → 다른 사이트에서 게이트를 이용할 수 없음 / 쿠키는 메모리에만, 게이트를 끄면 사라짐 / `hop-by-hop` · `cookie` · `origin` · `referer` · `sec-*` 헤더는 전달하지 않음.

## 프런트 (`src/shared/api/gate.ts`)

- `hasGate()` — `window.__GATE__` 가 있는지 (= 게이트로 열었는지). `file://` 이면 false → 기존처럼 오프라인 동작.
- `gateFetch(input, init)` — fetch 와 같은 모양. API 테스트의 "실제 서버" 모드는 게이트가 있으면 이것으로 호출한다.
- `gateStatus()`, `gateSetCookie(url, cookie)`.

## Swagger 연결 페이지 (`src/pages/swagger/ui/SwaggerPage.tsx`)

0. **공개 예시로 해 보기** (`model/publicSwaggers.ts`) — DummyJSON(OpenAPI 3.0, 등록 · 수정 · 삭제까지 정상 응답 — 저장은 안 함) · FakeRESTApi(.NET, prefix `/api/v1`) · Petstore v2(Swagger 2.0) 버튼. 누르면 새 연결 정보(`공개 예시 · 이름`, 같은 주소로 저장한 연결이 있으면 그것)로 바로 연결 (게이트가 있으면 늘 새로 받음), API 목록 위에 해 볼 API · 넣을 값 · 알아 둘 점(데모 서버 500 · 404 등). 공개 예시로 문서를 바꾸거나 쌓으면 프로젝트 prefix · API 테스트 서버 주소를 그 예시 값으로 덮어쓴다 (다른 연결 값이 남아 엉뚱한 곳으로 요청하지 않게).
1. **연결 정보 (프로필)** — 이 PC 의 localStorage 에만 저장, 여러 개를 바꿔 가며 사용.
   - Swagger 주소: 화면 주소 그대로 넣으면 문서 위치를 차례로 찾는다 — 입력값, `…-json`(NestJS), `/swagger-json`, `/v3/api-docs`(Spring), `/swagger/v1/swagger.json`(.NET), `/openapi.json`, `/swagger.json`, `/api-docs`, `/api-json`, origin 기준 `/v3/api-docs` …
   - API 서버 주소 (비우면 Swagger 주소의 origin + 문서 `servers[0]` 의 경로 — Petstore v3 `/api/v3` → `…/api/v3`, `{변수}` 가 있으면 경로 생략, `defaultServerUrl`), 공통 prefix (비우면 문서 경로들의 공통 앞부분), 공통 응답 래퍼 키.
   - **Swagger 주소 여러 개**: 한 서버에 문서가 여러 개면(서비스 · 그룹별 `/v3/api-docs/…`) 하나씩 넣고 "주소 추가" 또는 "연결". 연결 정보의 `specUrls` 에 쌓이고 2개부터 드롭다운(문서 제목 · 주소)이 생긴다. 드롭다운에서 고르면 받아 둔 문서를 바로 보여 준다. 보이는 문서가 지금 입력한 주소의 것이면(`connected`) "연결" 자리에 "연결 끊기"(받아 둔 문서만 지움 — 주소 · 연결 정보 · 쌓은 API 는 그대로) → 다시 "연결" 으로 새로 불러온다. 주소를 새로 입력하면 다시 "연결". "+ 새 Swagger 주소" 로 입력, "목록에서 빼기" 로 삭제(받아 둔 문서도 지움).
   - 연결에 성공하면 프로필과 문서를 자동 저장 — 문서는 주소별 `swagger:doc:<id>:<주소>` (예전 저장 `swagger:doc:<id>` 도 읽는다, 파일로 불러온 문서는 주소가 없으면 이 키).
   - 게이트 없이: 문서 JSON 을 **파일로 불러오기**.
   - **프로젝트 설정에 반영**: `api-query:settings.stripPrefix` 와 API 테스트 서버 주소를 바꾼다.
2. **인증** — 로그인 요청(`GET /…/login?userId=…`)을 게이트로 실행해 받은 쿠키를 보관하거나, 브라우저에서 복사한 쿠키를 직접 넣는다. 보관 중인 쿠키 이름 표시.
3. **API 목록** — 검색(경로 · 요약 · operationId, 여러 단어), 태그 · 메서드 필터, `인증` · `쌓임` 표시, deprecated 는 취소선. 누르면 오른쪽에 변환 결과 + 생성될 L3 타입 미리보기.
4. **쌓기** — 선택한 API 를 `api-query:stack` 에 넣는다. 같은 Swagger API(`schema.from` = `METHOD path`)는 갱신(사용자가 바꾼 함수명 · 도메인 · 타입 이름 유지). 마지막 API 를 입력창(`api-query:input`)에 띄우고, prefix · 테스트 서버 주소가 비어 있으면 채운다. "쌓고 API 연동으로 ▶" 는 페이지 이동까지.

5. **API 연동 화면에서 다른 API 고르기** — 연결한 문서가 바뀔 때 출처(`swagger:source`)를 남겨 (쌓지 않아도) API 연동의 ① API 주소 위에 **Swagger API 에서 고르기** 가 생긴다 (`widgets/swagger-api-picker`, 조립은 `app/ApiFormWithSwagger`). 검색(경로 · 설명 · 태그) → 드롭다운(공통 `ApiSelect` — 메서드 · 경로 + 배지 ⚠ 필요/권장 · ✓ 쌓임 · deprecated, 고른 API 의 summary 는 아래) → 고르는 즉시 입력창(주소 · 메서드 · 용도 · 파라미터 …)이 그 API 로 바뀐다. 쌓지 않은 입력이 덮였으면 아래에 **이전 입력으로 되돌리기**. 이미 쌓인 API(✓)는 쌓인 값(고친 함수명 등)을, 아니면 Swagger 연결과 같은 변환(`toApiInput` + 함수명 중복 처리)을 불러온다. **출력 ▶** 으로 쌓기 목록에 추가 · 갱신. 변환 안내(헤더 파라미터 등)는 드롭다운 아래 표시.
6. **응답 정의가 빠진 API** (문서에 `200: Success` 설명만 — FakeRESTApi 27개 중 10개 등) — API 연동 ⑥ "예시 모양 넣기" 에 연결한 문서의 이름 붙은 스키마(OpenAPI 3 `components.schemas` · 2.0 `definitions`)가 나온다 (`swagger-import/lib/catalog.ts` `responseSchemaSuggestions` → 위젯 `useResponseShapes` → `ApiForm responseShapes`). 추천 = API 태그 → 뒤쪽 경로 조각과 이름이 같은 스키마(단수 · 대소문자 · 구분자 · Dto 무시), `{id}` 로 끝나면 단건 먼저 · 모음 GET 은 목록 먼저, 나머지 객체 스키마는 이름순. 고르면 예시 + 구조(nullable · 선택 필드 반영) + 비어 있으면 타입 이름.

## 변환 규칙 (`src/features/swagger-import`)

| 파일 | 역할 |
|---|---|
| `lib/readDoc.ts` | `readOpenApi` · `commonPrefix` — 문서 해석, API 목록 |
| `lib/schema.ts` | `schemaToShape` · `exampleFromShape` · `typeNameOf` — 스키마 → 구조 · 예시 값 |
| `lib/convert.ts` | `toApiInput` — API 하나 → 입력값 |
| `lib/uniqueNames.ts` | `uniqueFnNames` — 여러 API 를 쌓을 때 함수명 겹침 해결 |
| `model/types.ts` · `constants.ts` | `OpenApiDoc` · `Operation` · `ConvertResult` · `ConvertOptions` / `MAX_DEPTH` · `JS_RESERVED` |

쌓을 때 "API 연동" 프로젝트 설정의 prefix 가 비어 있으면 이 Swagger 의 공통 prefix 로 채운다. 이 값은 다른 API(예시 등)에도 그대로 남으므로, 주소에 없는 prefix 가 설정돼 있으면 API 연동 ① · API 테스트 ③ 에 경고와 "prefix 비우기" 버튼이 나온다.

화면 쪽 상태 · 동작은 `src/pages/swagger/model/useSwaggerConnect.ts`, 연결 정보 도우미는 `lib/profile.ts`.

`readOpenApi(raw)` → `{ version, title, serverUrl, ops, commonPrefix }`, `toApiInput(doc, op, base, { unwrapKey })` → `{ input, notes }`.

| 항목 | 규칙 |
|---|---|
| 지원 형식 | OpenAPI 3.x, Swagger 2.0 (`definitions`, `in: body`, `host + basePath`) |
| 메서드 · 용도 | GET → 조회, PUT/PATCH/DELETE → 변경. POST 는 1단계와 같은 `suggestPurpose` — 함수명 → 요약 → 경로 순서로 조회 단서를 찾고 없으면 변경 (`createUsersWithListInput` · "검색어 저장" 은 변경) |
| 함수명 | `operationId` 의 `_` 뒤 (`ProductController_updateStock` → `updateStock`). 조회의 `get…` 은 `fetch…` 로(`getList` → `fetchList`). 없거나 `get` 뿐이거나 JS 예약어(`delete` 등)면 경로로 제안 |
| 도메인 | `operationId` 의 컨트롤러 이름 (`ProductController` → `product`), 없으면 prefix 뒤 첫 경로 |
| 파라미터 | path-level + operation-level 병합. path/query 만 생성 대상 (header · cookie 는 안내). 타입: integer/number → `number`, boolean, 배열 → `number[]`/`string[]`, `oneOf` 는 함께 적힌 `type` 우선. 필수 · 설명 그대로 |
| 주소 | `METHOD path?q={q}` |
| 요청 본문 | `requestBody` 의 JSON 스키마 → 구조 + 예시. 파일(`format: binary` · 3.1 `contentMediaType` · 2.0 `type: file`)이 있는 multipart 는 속성마다 body 행으로 (`formRows`, `encoding.contentType` → `accept`). 객체 속성과 파일 없는 폼 형식은 안내만 |
| 응답 | 200 · 201 · 2xx · default 중 첫 번째의 JSON 스키마 → 구조 + 예시, `typeName` = `$ref` 이름에서 `DTO`/`Dto` 제거 (배열이면 요소 이름, 인라인 객체면 `XxxResponse`). text → `text`. 스키마 없음: 변경용은 `void`, 조회용은 안내 |
| 래퍼 | 프로필의 래퍼 키가 응답 스키마 최상위에 있을 때만 `unwrapKey` 설정 (타입 이름은 안쪽 스키마 이름). 칸을 비우면 `detectWrapper` — 객체 응답의 절반 이상이 `{ success · code · message …, data }` 꼴(`wrapperKeyOf`)이면 그 키, `-` 는 풀지 않음 (`resolveUnwrapKey`) |
| 본문 없는 응답 | 응답 코드(200 · 204 · default …)는 있는데 content · schema 가 없으면 `responseKind: 'void'` (조회는 `null`), 응답 정의 자체가 없으면 `auto` + 안내 |
| 파일 · 이미지 응답 | 3.x 미디어 형식(`image/*` · `application/pdf` · `octet-stream` …) · `string/binary` 스키마, 2.0 `type: file` · `produces` → `responseKind: 'blob'`. JSON 과 함께 정의되면 JSON (판단 `shared/lib/media.ts`) |
| 설명 | `summary — description` |

스키마 → 구조 (`schemaToShape`):

| 스키마 | 결과 |
|---|---|
| `$ref` | 따라가서 변환, 객체에 스키마 이름(`name`) 부여. 같은 경로에서 다시 만나면(순환) `unknown` |
| `allOf` | 객체 필드 합치기 + required 합치기. 제약만 적은 조각(`{ required }` · 설명)은 모양에서 빼고 required 만 씀. 하나뿐이면 그것 (nullable 래핑 패턴) |
| `oneOf` / `anyOf` | `type` 이 함께 있으면 그 타입, 아니면 유니온 (같은 원시 타입 중복 제거) |
| `nullable: true`, `type: [..., 'null']` | `| null` |
| `enum` | 원시 + `enum` (리터럴 유니온), `null` 포함이면 `| null` |
| `required` 에 없는 속성 | `?` |
| 속성 없이 `additionalProperties` 스키마 | `Record<string, T>` (Shape `record` — L5 검사 · 응답 화면 "키 : 값" 목록) |
| 속성 없는 객체 · `additionalProperties: true` | `unknown` |
| `description` | 필드 JSDoc |

예시 값(`exampleFromShape`): `example` → `default` → `enum[0]` → 타입 기본값(0 · true · 키 이름, 날짜 같은 키는 ISO 문자열). 배열은 요소 1개, 유니온은 null 이 아닌 첫 선택지.

스키마 `example` 로 구조 채우기(`fillFromExample`, `schemaToShape` 안에서): 배열 · 객체 스키마에 붙은 `example` 도 쓴다 — 원시 값 배열은 첫 요소를 예시로(`["서울", …]` → `["서울"]`, 예전엔 `["regions"]`), 속성이 정의되지 않은 객체 · 항목 타입이 없는 배열은 example 에서 구조를 추론(예전엔 `{}`), 타입은 object 인데 example 이 원시 값이면 그 타입. 항목 속성을 배열 쪽에 적은 스키마(`items: { type: object }` + 배열에 `properties`)는 그 속성을 항목 속성으로 읽는다. 요청 본문 예시가 `[{}]` 처럼 비어 서버가 500 을 내던 문제.

값 제약(`rulesOf` → `Shape` 원시 값 · 배열의 `rules`, 파라미터는 `ParamRow.rules` · `enum`): `minimum` · `maximum`(3.0 의 boolean `exclusiveMinimum` 과 3.1 의 숫자 둘 다) · `type: integer` · `minLength` · `maxLength` · `pattern` · `format` · `minItems` · `maxItems`. 타입 출력에는 쓰지 않고(`signature` 에도 없음 — 같은 모양이면 제약이 달라도 같은 타입), 상태 · 폼 단계의 검증 규칙이 쓴다. 파라미터 `enum` 은 `ParamRow.enum` 으로 보관(선택 상자용, API 함수 타입은 아직 `string` / `number`).

함수명 충돌 (`uniqueFnNames(inputs, taken)`): L1/L2 는 api 파일에 함수가 나란히 export 되고 훅 이름도 겹치므로 **도메인이 달라도 전체에서 유일**해야 한다. 겹치면 도메인 이름을 붙이고(`fetchGrade` → `fetchGradeRegularTest`), 그래도 겹치면 번호.

## 알려진 한계

- 순환 참조 스키마의 안쪽은 `unknown` (예: 트리의 `children`).
- 파라미터 `enum` 은 타입에 반영하지 않음 (`string` / `number`).
- 헤더 · 쿠키 파라미터, 파일 없는 폼 형식 본문, 업로드 본문의 객체 속성은 생성 코드에 넣지 않음.
- 실제 응답에만 있는 공통 래퍼(인터셉터)는 스키마에 없으면 알 수 없다 → 래퍼 키 지정 또는 예시를 실제 응답으로 교체.
- 게이트 쿠키는 경로 · 만료 세부 규칙 없이 호스트 단위로만 보관.

## 검증

- 예시 문서 `scripts/fixtures/openapi-sample.json` (allOf · oneOf · nullable · enum · 배열 쿼리 · 순환 · 래퍼 · text · 204 · 예약어 · 헤더 파라미터 · 스키마 example 로 구조 채우기 · 값 제약)이 `npm run verify` 에 항상 포함된다.
- 실제 문서 전체 검사: `npm run verify -- --openapi <문서.json> [--unwrap data] [--singles]` — 모든 API 를 쌓아 L1~L5 생성 → 타입 검사 → 목 서버 실행 검사. 사내 문서는 저장소 밖(임시 폴더)에 두고 이 옵션으로만 쓴다.
