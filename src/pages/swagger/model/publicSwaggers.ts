/**
 * 공개 Swagger 예시 — 사내 서버 없이 연결 → 쌓기 → API 테스트(실제 서버)를 해 볼 수 있는 공개 데모 문서.
 * 모두 인증 없이 조회되는 공개 데모 서버다 (데이터를 바꾸지 않도록 조회 API 로 해 보기를 권한다).
 * 게이트(npm run gate · npm run dev)로 연 페이지에서만 연결된다.
 */
export interface PublicSwagger {
  id: string;
  name: string;
  /** 문서(JSON) 주소 */
  specUrl: string;
  /** 문서 형식 */
  format: string;
  /** 이 예시로 확인할 수 있는 것 · 알아 둘 점 */
  note: string;
  /** 해 볼 API 와 넣을 값 */
  tryThis: { api: string; values?: string; what: string }[];
}

export const PUBLIC_SWAGGERS: PublicSwagger[] = [
  {
    id: 'petstore3',
    name: 'Petstore v3',
    specUrl: 'https://petstore3.swagger.io/api/v3/openapi.json',
    format: 'OpenAPI 3.0',
    note: 'Swagger 공식 데모. 서버 주소가 상대 경로(/api/v3)라 API 서버 주소가 자동으로 …/api/v3 가 됩니다. pet 조회는 데모 서버가 자주 500 을 돌려줍니다 (오류 처리 확인용).',
    tryThis: [
      { api: 'GET /store/order/{orderId}', values: 'orderId = 1', what: '경로 파라미터 · 객체 응답' },
      { api: 'GET /store/inventory', what: '키가 자유로운 객체 → Record<string, number>' },
      { api: 'GET /user/{username}', values: 'username = user1', what: '경로 파라미터 (같은 이름이 본문에도 있는 PUT 은 본문을 body 키로)' },
      { api: 'GET /pet/{petId}', values: 'petId = 1', what: '데모 서버 500 → HTTPError 분류' },
    ],
  },
  {
    id: 'fakerest',
    name: 'FakeRESTApi',
    specUrl: 'https://fakerestapi.azurewebsites.net/swagger/v1/swagger.json',
    format: 'OpenAPI 3.0 (.NET)',
    note: '책 · 저자 · 활동 등 가짜 데이터. 공통 경로 /api/v1 이 prefix 로 잡힙니다. 등록 · 수정 · 삭제도 응답만 하고 저장하지 않습니다.',
    tryThis: [
      { api: 'GET /api/v1/Books', what: '배열 응답 (책 200권)' },
      { api: 'GET /api/v1/Books/{id}', values: 'id = 1', what: '경로 파라미터 · 날짜 문자열' },
      { api: 'GET /api/v1/Authors/authors/books/{idBook}', values: 'idBook = 1', what: '경로가 긴 조회 · 배열 응답' },
    ],
  },
  {
    id: 'petstore2',
    name: 'Petstore v2',
    specUrl: 'https://petstore.swagger.io/v2/swagger.json',
    format: 'Swagger 2.0',
    note: '예전 형식(host · basePath). 서버 주소가 https://petstore.swagger.io/v2 로 잡힙니다.',
    tryThis: [
      { api: 'GET /pet/findByStatus', values: 'status = available', what: '배열 쿼리(enum) · 배열 응답 — 데모 데이터에 필수 값이 빠진 항목이 섞여 "응답 타입이 다릅니다" 경고가 날 수 있음 (타입 검사 확인용)' },
      { api: 'GET /store/inventory', what: '키가 자유로운 객체' },
      { api: 'GET /store/order/{orderId}', values: 'orderId = 1', what: '없는 주문이면 404 → HTTPError' },
    ],
  },
];

export const publicSwaggerOf = (specUrl: string) => PUBLIC_SWAGGERS.find((s) => s.specUrl === specUrl.trim());
