/** "예시 불러오기" 입력 — 메서드 × 용도 조합마다 하나씩, 일반 도메인(상품 · 주문) */
import { type ApiInput, type ApiSettings, emptyParam, SCREEN_SAMPLES, type Shape } from '@/entities/api';

const base = (): Omit<ApiInput, 'url' | 'method' | 'purpose' | 'fnName' | 'description' | 'params'> => ({
  domain: 'product',
  hookName: '',
  keyStyle: 'factory',
  staleTime: '',
  refetchOnWindowFocus: 'default',
  enabledBy: '',
  invalidateKeys: '',
  typeName: '',
  responseKind: 'auto',
  unwrapKey: '',
  bodyExample: '',
  responseExample: '',
});

const json = (v: unknown) => JSON.stringify(v, null, 2);

/** 상태 변경 body — enum 은 Swagger 스키마에서만 오므로 스키마 모양을 함께 둔다 (예시를 고치면 예시 추론으로) */
const statusBody = json({ status: 'CANCELED', reason: '고객 요청' });
const statusBodyShape: Shape = {
  kind: 'object',
  fields: [
    { key: 'status', optional: false, desc: '바꿀 주문 상태', shape: { kind: 'prim', t: 'string', example: 'CANCELED', enum: ['PAID', 'SHIPPED', 'DELIVERED', 'CANCELED'] } },
    { key: 'reason', optional: true, desc: '변경 사유 (취소 시)', shape: { kind: 'prim', t: 'string', example: '고객 요청' } },
  ],
};

/** 인증번호 발송 body — 용도는 정해진 값만 (Swagger 의 enum), 번호는 형식 규칙 */
const phoneCodeBody = json({ phoneNumber: '01012345678', purpose: 'SIGN_UP' });
const phoneCodeShape: Shape = {
  kind: 'object',
  fields: [
    { key: 'phoneNumber', optional: false, desc: '휴대폰 번호 (숫자만)', shape: { kind: 'prim', t: 'string', example: '01012345678', rules: { pattern: '^01\\d{8,9}$' } } },
    { key: 'purpose', optional: false, desc: '인증 용도', shape: { kind: 'prim', t: 'string', example: 'SIGN_UP', enum: ['SIGN_UP', 'CHANGE_PHONE'] } },
  ],
};

/**
 * 필수 — 실무에서 거의 매번 만나는 API 8개 (목록 맨 위).
 * 기존 예시가 다루지 않던 기능을 하나씩 맡는다: setData · 고정 키 + enabledBy · 배열 응답 · 배열 쿼리 · 필수 파라미터 enabled · enum · 배열 body · boolean 응답
 */
const ESSENTIAL_SAMPLES: { name: string; input: () => ApiInput }[] = [
  {
    name: '필수 · 로그인 (POST 변경 · 토큰 응답 · 내 정보 캐시 채우기)',
    input: () => ({
      ...base(),
      url: 'POST /api/v1/auth/login',
      method: 'POST',
      purpose: 'mutation',
      domain: 'member',
      fnName: 'login',
      description: '로그인 — 토큰과 회원 정보를 받는다',
      params: [
        emptyParam({ name: 'loginId', in: 'body', desc: '아이디' }),
        emptyParam({ name: 'password', in: 'body', desc: '비밀번호' }),
      ],
      cacheMode: 'setData',
      cacheTarget: 'fetchMe',
      typeName: 'LoginResult',
      responseExample: json({
        accessToken: 'eyJhbGciOiJIUzI1NiJ9.example',
        refreshToken: 'eyJhbGciOiJIUzI1NiJ9.refresh',
        expiresIn: 3600,
        member: { id: 7, name: '홍길동', role: 'ADMIN' },
      }),
    }),
  },
  {
    name: '필수 · 내 정보 (파라미터 없음 · 고정 키 · 토큰 있을 때만 enabledBy)',
    input: () => ({
      ...base(),
      url: 'GET /api/v1/members/me',
      method: 'GET',
      purpose: 'query',
      domain: 'member',
      fnName: 'fetchMe',
      description: '로그인한 회원 정보 (헤더 · 권한 분기)',
      params: [],
      keyStyle: 'factory',
      enabledBy: 'accessToken',
      staleTime: '1000 * 60 * 10',
      refetchOnWindowFocus: 'false',
      typeName: 'Me',
      responseExample: json({ id: 7, name: '홍길동', role: 'ADMIN' }),
    }),
  },
  {
    name: '필수 · 공통 코드 (선택 상자 옵션 · 배열 응답 · 캐시 무기한)',
    input: () => ({
      ...base(),
      url: 'GET /api/v1/codes?group={group}',
      method: 'GET',
      purpose: 'query',
      domain: 'code',
      fnName: 'fetchCodes',
      description: '공통 코드 목록 (select 옵션 — 거의 바뀌지 않는 값)',
      params: [emptyParam({ name: 'group', in: 'query', desc: "코드 그룹 (예: 'ORDER_STATUS')" })],
      staleTime: 'Infinity',
      gcTime: 'Infinity',
      refetchOnWindowFocus: 'false',
      typeName: 'CodeItem',
      responseExample: json([
        { code: 'PAID', label: '결제 완료', sortOrder: 1 },
        { code: 'SHIPPED', label: '배송 중', sortOrder: 2 },
        { code: 'CANCELED', label: '취소', sortOrder: 3 },
      ]),
    }),
  },
  {
    name: '필수 · 관리자 목록 (검색 조건 · 배열 쿼리 · 기간 · 페이지 번호)',
    input: () => ({
      ...base(),
      url: 'GET /api/v1/orders?status=PAID&status=SHIPPED&from={from}&to={to}&keyword={keyword}&page=1&size=20',
      method: 'GET',
      purpose: 'query',
      domain: 'order',
      fnName: 'fetchOrders',
      description: '주문 목록 (검색 조건 + 표 + 페이지 번호)',
      params: [
        emptyParam({ name: 'status', type: 'string[]', in: 'query', required: false, desc: '주문 상태 (여러 개)' }),
        emptyParam({ name: 'from', in: 'query', required: false, desc: '시작일 (YYYY-MM-DD)' }),
        emptyParam({ name: 'to', in: 'query', required: false, desc: '종료일 (YYYY-MM-DD)' }),
        emptyParam({ name: 'keyword', in: 'query', required: false, desc: '주문번호 · 주문자 검색어' }),
        emptyParam({ name: 'page', type: 'number', in: 'query', desc: '페이지 (1부터)' }),
        emptyParam({ name: 'size', type: 'number', in: 'query', required: false, desc: '페이지 크기' }),
      ],
      keyStyle: 'factory',
      staleTime: '1000 * 30',
      typeName: 'OrderPage',
      unwrapKey: 'data',
      responseExample: json({
        code: 200,
        message: 'OK',
        data: {
          totalCount: 2,
          totalPages: 1,
          page: 1,
          items: [
            { orderId: 'O-20261214-0001', status: 'PAID', ordererName: '홍길동', totalPrice: 39000, orderedAt: '2026-12-14T10:00:00' },
            { orderId: 'O-20261213-0007', status: 'SHIPPED', ordererName: '김철수', totalPrice: 25000, orderedAt: '2026-12-13T15:20:00' },
          ],
        },
      }),
    }),
  },
  {
    name: '필수 · 종속 조회 (앞에서 고른 값이 있어야 요청 · 필수 파라미터 enabled)',
    input: () => ({
      ...base(),
      url: 'GET /api/v1/orders/{orderId}/items',
      method: 'GET',
      purpose: 'query',
      domain: 'order',
      fnName: 'fetchOrderItems',
      description: '주문 품목 — 목록에서 주문을 고른 뒤에만 조회',
      params: [emptyParam({ name: 'orderId', in: 'path', desc: '주문 번호 (비면 요청하지 않음)' })],
      keyStyle: 'factory',
      typeName: 'OrderItem',
      responseExample: json([
        { productId: 101, productName: '무선 키보드', quantity: 1, price: 39000 },
        { productId: 102, productName: 'USB-C 허브', quantity: 2, price: 25000 },
      ]),
    }),
  },
  {
    name: '필수 · 상태 변경 (enum body · 응답으로 상세 캐시 갱신)',
    input: () => ({
      ...base(),
      url: 'PATCH /api/v1/orders/{orderId}/status',
      method: 'PATCH',
      purpose: 'mutation',
      domain: 'order',
      fnName: 'updateOrderStatus',
      description: '주문 상태 변경 (승인 · 배송 · 취소 버튼)',
      params: [emptyParam({ name: 'orderId', in: 'path', desc: '주문 번호' })],
      invalidateKeys: 'fetchOrders',
      cacheMode: 'setData',
      cacheTarget: 'fetchOrder',
      typeName: 'OrderDetail',
      bodyExample: statusBody,
      responseExample: json({ orderId: 'O-20261214-0001', status: 'CANCELED', ordererName: '홍길동', totalPrice: 39000, updatedAt: '2026-12-15T09:00:00' }),
      schema: { body: { example: statusBody, shape: statusBodyShape } },
    }),
  },
  {
    name: '필수 · 일괄 삭제 (체크박스 선택 · 배열 body)',
    input: () => ({
      ...base(),
      url: 'POST /api/v1/products/bulk-delete',
      method: 'POST',
      purpose: 'mutation',
      fnName: 'deleteProducts',
      description: '선택한 상품 한 번에 삭제',
      params: [],
      invalidateKeys: 'fetchProducts',
      typeName: 'BulkDeleteResult',
      bodyExample: json({ ids: [101, 102] }),
      responseExample: json({ deletedCount: 2 }),
    }),
  },
  {
    name: '필수 · 중복 확인 (입력값이 있을 때만 요청 · boolean 응답)',
    input: () => ({
      ...base(),
      url: 'GET /api/v1/members/check-id?loginId={loginId}',
      method: 'GET',
      purpose: 'query',
      domain: 'member',
      fnName: 'checkLoginId',
      description: '아이디 중복 확인 (가입 · 등록 폼)',
      params: [emptyParam({ name: 'loginId', in: 'query', desc: '확인할 아이디 (비면 요청하지 않음)' })],
      staleTime: '0',
      refetchOnWindowFocus: 'false',
      typeName: 'IdCheckResult',
      responseExample: json({ available: true }),
    }),
  },
];

/** 메서드 × 용도별 기본 예시 */
export const BASIC_SAMPLES: { name: string; input: () => ApiInput }[] = [
  {
    name: 'GET · 조회 │ 상품 목록 (query + 공통 래퍼 data)',
    input: () => ({
      ...base(),
      url: 'GET /api/v1/products?categoryId={categoryId}&page=1&size=20&sort=latest',
      method: 'GET',
      purpose: 'query',
      fnName: 'fetchProducts',
      description: '카테고리별 상품 목록 조회',
      params: [
        emptyParam({ name: 'categoryId', type: 'number', in: 'query', desc: '카테고리 ID' }),
        emptyParam({ name: 'page', type: 'number', in: 'query', required: false, desc: '페이지 (1부터)' }),
        emptyParam({ name: 'size', type: 'number', in: 'query', required: false, desc: '페이지 크기' }),
        emptyParam({ name: 'sort', in: 'query', required: false, desc: "정렬 ('latest' | 'price')" }),
      ],
      keyStyle: 'factory',
      staleTime: '1000 * 60',
      infinite: 'page',
      typeName: 'ProductList',
      unwrapKey: 'data',
      responseExample: json({
        code: 200,
        message: 'OK',
        data: {
          totalCount: 2,
          page: 1,
          items: [
            { id: 101, name: '무선 키보드', price: 39000, soldOut: false, thumbnail: 'https://example.com/101.png', tags: ['신상품'] },
            { id: 102, name: 'USB-C 허브', price: 25000, soldOut: true, thumbnail: null, tags: [] },
          ],
        },
      }),
    }),
  },
  {
    name: 'GET · 조회 │ 상품 상세 (path)',
    input: () => ({
      ...base(),
      url: 'GET /api/v1/products/{productId}',
      method: 'GET',
      purpose: 'query',
      fnName: 'fetchProduct',
      description: '상품 상세 조회',
      params: [emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' })],
      keyStyle: 'factory',
      staleTime: '1000 * 60 * 5',
      refetchOnWindowFocus: 'false',
      typeName: 'ProductDetail',
      responseExample: json({
        id: 101,
        name: '무선 키보드',
        price: 39000,
        stock: 12,
        description: '저소음 무선 키보드',
        category: { id: 3, name: '주변기기' },
        options: [
          { optionId: 1, label: '화이트', extraPrice: 0 },
          { optionId: 2, label: '블랙', extraPrice: 1000 },
        ],
        createdAt: '2026-12-01T09:00:00',
      }),
    }),
  },
  {
    name: 'POST · 조회 │ 상품 검색 (body 예시 → useQuery)',
    input: () => ({
      ...base(),
      url: 'POST /api/v1/products/search',
      method: 'POST',
      purpose: 'query',
      fnName: 'searchProducts',
      description: '조건 검색 (조건이 많아 POST body 로 받는 조회 API)',
      params: [],
      keyStyle: 'factory',
      staleTime: '1000 * 30',
      typeName: 'ProductSearchResult',
      bodyExample: json({ keyword: '키보드', categoryIds: [3, 7], priceRange: { min: 10000, max: 50000 }, page: 1, size: 20 }),
      responseExample: json({ total: 1, items: [{ id: 101, name: '무선 키보드', price: 39000, highlight: '<em>키보드</em>' }] }),
    }),
  },
  {
    name: 'POST · 변경 │ 주문 생성 (body 행 → useMutation)',
    input: () => ({
      ...base(),
      url: 'POST /api/v1/orders',
      method: 'POST',
      purpose: 'mutation',
      domain: 'order',
      fnName: 'createOrder',
      description: '주문 생성',
      params: [
        emptyParam({ name: 'productId', type: 'number', in: 'body', desc: '상품 ID' }),
        emptyParam({ name: 'quantity', type: 'number', in: 'body', desc: '수량' }),
        emptyParam({ name: 'couponCode', in: 'body', required: false, desc: '쿠폰 코드' }),
      ],
      invalidateKeys: 'fetchOrders, fetchProduct',
      typeName: 'CreateOrderResult',
      responseExample: json({ orderId: 'O-20261214-0001', status: 'PENDING', totalPrice: 39000 }),
    }),
  },
  {
    name: 'PUT · 변경 │ 상품 전체 수정 (path + body 예시)',
    input: () => ({
      ...base(),
      url: 'PUT /api/v1/products/{productId}',
      method: 'PUT',
      purpose: 'mutation',
      fnName: 'updateProduct',
      description: '상품 정보 전체 수정',
      params: [emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' })],
      invalidateKeys: 'fetchProducts, fetchProduct',
      typeName: 'ProductDetail',
      bodyExample: json({ name: '무선 키보드 v2', price: 42000, stock: 30, description: '저소음 무선 키보드', categoryId: 3 }),
      responseExample: json({ id: 101, name: '무선 키보드 v2', price: 42000, stock: 30, updatedAt: '2026-12-14T10:00:00' }),
    }),
  },
  {
    // 경로 {categoryCode} = 지금 코드, 본문 categoryCode = 새 코드 — L4 · L5 에서 한 객체로 펼치면 본문 값이 빠지므로 body 키로 따로
    name: 'PUT · 변경 │ 카테고리 코드 변경 (path 와 이름이 같은 body 필드 → 경로 인자 currentCategoryCode)',
    input: () => ({
      ...base(),
      url: 'PUT /api/v1/categories/{categoryCode}',
      method: 'PUT',
      purpose: 'mutation',
      fnName: 'updateCategory',
      domain: 'category',
      description: '카테고리 코드 · 이름 변경',
      params: [emptyParam({ name: 'categoryCode', in: 'path', desc: '지금 카테고리 코드' })],
      bodyExample: json({ categoryCode: 'KEYBOARD', name: '키보드' }),
      responseExample: json({ categoryCode: 'KEYBOARD', name: '키보드' }),
    }),
  },
  {
    name: 'PATCH · 변경 │ 재고 일부 수정 (path + body 행)',
    input: () => ({
      ...base(),
      url: 'PATCH /api/v1/products/{productId}/stock',
      method: 'PATCH',
      purpose: 'mutation',
      fnName: 'updateProductStock',
      description: '재고 수량만 수정',
      params: [
        emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' }),
        emptyParam({ name: 'stock', type: 'number', in: 'body', desc: '변경할 재고 수량' }),
      ],
      invalidateKeys: 'fetchProduct',
      cacheMode: 'optimistic',
      cacheTarget: 'fetchProduct',
      responseKind: 'void',
    }),
  },
  {
    name: 'POST · 변경 │ 상품 이미지 등록 (파일 업로드 → FormData)',
    input: () => ({
      ...base(),
      url: 'POST /api/v1/products/{productId}/images',
      method: 'POST',
      purpose: 'mutation',
      fnName: 'uploadProductImages',
      description: '상품 이미지 등록',
      typeName: 'ProductImages',
      invalidateKeys: 'fetchProduct',
      params: [
        emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' }),
        emptyParam({ name: 'thumbnail', type: 'File', in: 'body', desc: '대표 이미지', rules: { accept: '.png,.jpg,.jpeg,.webp', maxMb: 5 } }),
        emptyParam({ name: 'images', type: 'File[]', in: 'body', required: false, desc: '상세 이미지', rules: { accept: 'image/*', maxMb: 10, maxItems: 5 } }),
        emptyParam({ name: 'altText', in: 'body', required: false, desc: '이미지 설명', rules: { maxLength: 100 } }),
      ],
      responseExample: json({ thumbnailUrl: 'https://example.com/images/101.png', imageCount: 2 }),
    }),
  },
  {
    name: 'DELETE · 변경 │ 상품 삭제 (path · 응답 없음)',
    input: () => ({
      ...base(),
      url: 'DELETE /api/v1/products/{productId}',
      method: 'DELETE',
      purpose: 'mutation',
      fnName: 'deleteProduct',
      description: '상품 삭제',
      params: [emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' })],
      invalidateKeys: 'fetchProducts',
      responseKind: 'void',
    }),
  },
  {
    name: 'GET · 조회 │ 상품 리뷰 (커서 무한 스크롤 · 계층형 키)',
    input: () => ({
      ...base(),
      url: 'GET /api/v1/products/{productId}/reviews?cursor={cursor}&size=20',
      method: 'GET',
      purpose: 'query',
      fnName: 'fetchProductReviews',
      description: '상품 리뷰 목록 (커서 기반)',
      params: [
        emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' }),
        emptyParam({ name: 'cursor', in: 'query', required: false, desc: '다음 페이지 커서 (첫 페이지는 비움)' }),
        emptyParam({ name: 'size', type: 'number', in: 'query', required: false, desc: '한 번에 받을 개수' }),
      ],
      keyStyle: 'hierarchical',
      infinite: 'cursor',
      typeName: 'ReviewPage',
      responseExample: json({
        items: [
          { reviewId: 9001, rating: 5, content: '타건감이 좋아요', createdAt: '2026-12-10T12:00:00' },
          { reviewId: 9000, rating: 4, content: '배송이 빨라요', createdAt: '2026-12-09T08:30:00' },
        ],
        nextCursor: 'r-9000',
      }),
    }),
  },
  {
    // 필수 "상태 변경"(updateOrderStatus)의 캐시 직접 갱신 대상 — 응답 모양이 상태 변경 응답과 같아 응답으로 바로 덮어쓴다
    name: 'GET · 조회 │ 주문 상세 (path · 상태 변경의 캐시 갱신 대상)',
    input: () => ({
      ...base(),
      url: 'GET /api/v1/orders/{orderId}',
      method: 'GET',
      purpose: 'query',
      domain: 'order',
      fnName: 'fetchOrder',
      description: '주문 상세 (상태 · 주문자 · 금액)',
      params: [emptyParam({ name: 'orderId', in: 'path', desc: '주문 번호' })],
      typeName: 'OrderDetail',
      responseExample: json({ orderId: 'O-20261214-0001', status: 'PAID', ordererName: '홍길동', totalPrice: 39000, updatedAt: '2026-12-14T10:00:00' }),
    }),
  },
  {
    name: 'POST · 변경 │ 인증번호 발송 (용도 선택지 enum body · 유효시간 응답)',
    input: () => ({
      ...base(),
      url: 'POST /api/v1/members/phone-codes',
      method: 'POST',
      purpose: 'mutation',
      domain: 'member',
      fnName: 'sendPhoneCode',
      description: '회원 휴대폰 인증번호 발송 (가입 · 번호 변경)',
      params: [],
      typeName: 'PhoneCodeSent',
      bodyExample: phoneCodeBody,
      responseExample: json({ expiresInSeconds: 300, remainingCount: 4 }),
      schema: { body: { example: phoneCodeBody, shape: phoneCodeShape } },
    }),
  },
  // 아래 "번호 해제" 가 성공한 뒤 다시 받을 목록 — 3단계 화면 예시와 같은 API
  {
    name: 'GET · 조회 │ 내 휴대폰 번호 (번호 해제가 다시 받을 목록)',
    input: () => ({ ...SCREEN_SAMPLES.fetchMemberPhones }),
  },
  {
    name: 'DELETE · 변경 │ 내 휴대폰 번호 해제 (path · 응답 없음)',
    input: () => ({
      ...base(),
      url: 'DELETE /api/v1/members/me/phones/{phoneId}',
      method: 'DELETE',
      purpose: 'mutation',
      domain: 'member',
      fnName: 'deleteMemberPhone',
      description: '내 휴대폰 번호 해제',
      params: [emptyParam({ name: 'phoneId', type: 'number', in: 'path', desc: '휴대폰 번호 ID' })],
      invalidateKeys: 'fetchMemberPhones',
      responseKind: 'void',
    }),
  },
];

/** "예시 불러오기" 목록 — 필수 8개를 맨 위에 */
export const API_SAMPLES = [...ESSENTIAL_SAMPLES, ...BASIC_SAMPLES];

export type { ApiInput, ApiSettings };
