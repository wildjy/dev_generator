/**
 * 예시 API · 화면 재료 (상품 · 주문 · 공지) — 3단계 UI 컴포넌트와 4단계 페이지 조립의 예시가 같이 쓴다.
 * 주문 목록은 Swagger 에서 가져온 것처럼 응답 스키마(enum · format · 설명)를 붙여, 상태 배지 맵 · 날짜 표기까지 나온다.
 */
import { defaultApiInput, emptyParam } from '../../model/defaults';
import { defaultFormInput } from '../../model/form.defaults';
import type { FormField, FormInput } from '../../model/form.types';
import type { ComponentInput } from '../../model/screen.types';
import type { ApiInput } from '../../model/types';
import { formFromApi } from '../form';
import { infer } from '../../lib/inferType';
import type { Shape } from '../../model/shape';
import { analyzeScreen } from '../uiPlan';
import { componentFromApi, defaultComponentInput, rowPlan } from './fromApi';

const api = (p: Partial<ApiInput>): ApiInput => ({ ...defaultApiInput(), ...p });
const json = (v: unknown) => JSON.stringify(v, null, 2);

/** 예시 값에서 만든 구조에 Swagger 정보(enum · format · 설명)를 덧붙인다 — path = 'data.items[].status' */
function withSchema(a: ApiInput, patch: Record<string, { enum?: string[]; format?: string; desc?: string }>): ApiInput {
  const shape = infer(JSON.parse(a.responseExample));
  const walk = (sh: Shape, path: string): Shape => {
    if (sh.kind === 'array') return { ...sh, item: walk(sh.item, `${path}[]`) };
    if (sh.kind !== 'object') {
      const p = patch[path];
      return p && sh.kind === 'prim' ? { ...sh, ...(p.enum ? { enum: p.enum } : {}), ...(p.format ? { rules: { ...(sh.rules ?? {}), format: p.format } } : {}) } : sh;
    }
    return { ...sh, fields: sh.fields.map((f) => ({ ...f, shape: walk(f.shape, path ? `${path}.${f.key}` : f.key), desc: patch[path ? `${path}.${f.key}` : f.key]?.desc ?? f.desc })) };
  };
  return { ...a, schema: { response: { example: a.responseExample, shape: walk(shape, '') }, from: '예시 (Swagger 처럼)' } };
}

const fetchOrders = withSchema(
  api({
    url: 'GET https://api.example.com/api/v1/orders?keyword={keyword}&page={page}&size={size}',
    method: 'GET',
    purpose: 'query',
    domain: 'order',
    fnName: 'fetchOrders',
    description: '주문 목록',
    typeName: 'OrderPage',
    unwrapKey: 'data',
    keyStyle: 'factory',
    params: [
      emptyParam({ name: 'keyword', in: 'query', required: false, desc: '주문번호 · 주문자 검색어' }),
      emptyParam({ name: 'page', type: 'number', in: 'query', required: false, desc: '페이지 (1부터)' }),
      emptyParam({ name: 'size', type: 'number', in: 'query', required: false, desc: '페이지 크기' }),
    ],
    responseExample: json({
      code: 200,
      message: 'OK',
      data: {
        totalCount: 3,
        totalPages: 1,
        items: [
          { orderId: 'O-20261214-0001', status: 'PAID', ordererName: '홍길동', ordererEmail: 'hong@example.com', totalPrice: 39000, itemCount: 2, orderedAt: '2026-12-14T10:00:00', memo: null },
          { orderId: 'O-20261213-0007', status: 'SHIPPED', ordererName: '김철수', ordererEmail: 'kim@example.com', totalPrice: 0, itemCount: 1, orderedAt: '2026-12-13T15:20:00', memo: '문 앞에 두세요' },
        ],
      },
    }),
  }),
  {
    'data.items[].orderId': { desc: '주문번호' },
    'data.items[].status': { enum: ['PENDING', 'PAID', 'SHIPPED', 'CANCELLED'], desc: '주문 상태' },
    'data.items[].ordererName': { desc: '주문자' },
    'data.items[].ordererEmail': { format: 'email', desc: '주문자 메일' },
    'data.items[].totalPrice': { desc: '결제 금액' },
    'data.items[].itemCount': { desc: '상품 수' },
    'data.items[].orderedAt': { format: 'date-time', desc: '주문 일시' },
    'data.items[].memo': { desc: '배송 메모' },
  },
);

const fetchProducts = api({
  url: 'GET https://api.example.com/api/v1/products?categoryId={categoryId}&page=1&size=20',
  method: 'GET',
  purpose: 'query',
  domain: 'product',
  fnName: 'fetchProducts',
  description: '카테고리별 상품 목록',
  typeName: 'ProductList',
  unwrapKey: 'data',
  keyStyle: 'factory',
  params: [
    emptyParam({ name: 'categoryId', type: 'number', in: 'query', desc: '카테고리 ID' }),
    emptyParam({ name: 'page', type: 'number', in: 'query', required: false, desc: '페이지 (1부터)' }),
    emptyParam({ name: 'size', type: 'number', in: 'query', required: false, desc: '페이지 크기' }),
  ],
  responseExample: json({
    code: 200,
    message: 'OK',
    data: {
      totalCount: 2,
      items: [
        { id: 101, name: '무선 키보드', thumbnailUrl: 'https://example.com/101.png', price: 39000, soldOut: false, category: { id: 3, name: '주변기기' }, tags: ['신상품'] },
        { id: 102, name: 'USB-C 허브', thumbnailUrl: null, price: 25000, soldOut: true, category: { id: 3, name: '주변기기' }, tags: [] },
      ],
    },
  }),
});

const fetchProduct = api({
  url: 'GET https://api.example.com/api/v1/products/{productId}',
  method: 'GET',
  purpose: 'query',
  domain: 'product',
  fnName: 'fetchProduct',
  description: '상품 상세',
  typeName: 'ProductDetail',
  params: [emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' })],
  responseExample: json({
    id: 101,
    name: '무선 키보드',
    price: 39000,
    stock: 0,
    homepage: 'https://example.com/products/101',
    description: '저소음 무선 키보드\n배터리 6개월',
    category: { id: 3, name: '주변기기' },
    options: [
      { optionId: 1, label: '화이트', extraPrice: 0 },
      { optionId: 2, label: '블랙', extraPrice: 1000 },
    ],
    createdAt: '2026-12-01T09:00:00',
  }),
});

const createProduct = api({
  url: 'POST https://api.example.com/api/v1/products',
  method: 'POST',
  purpose: 'mutation',
  domain: 'product',
  fnName: 'createProduct',
  description: '상품 등록',
  typeName: 'Product',
  responseExample: json({ id: 1, name: '무선 마우스' }),
  bodyExample: json({ name: '무선 마우스', price: 25000, description: '저소음 버튼', status: 'ON_SALE', onSale: true, tags: ['신상품'], releaseDate: '2026-12-24' }),
});

const updateProduct = api({
  url: 'PUT https://api.example.com/api/v1/products/{productId}',
  method: 'PUT',
  purpose: 'mutation',
  domain: 'product',
  fnName: 'updateProduct',
  description: '상품 수정',
  typeName: 'ProductUpdated',
  params: [emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' })],
  bodyExample: json({ name: '무선 키보드', price: 39000, stock: 0, homepage: 'https://example.com/products/101', description: '저소음 무선 키보드' }),
  responseExample: json({ id: 101 }),
});

const deleteProduct = api({
  url: 'DELETE https://api.example.com/api/v1/products/{productId}',
  method: 'DELETE',
  purpose: 'mutation',
  domain: 'product',
  fnName: 'deleteProduct',
  description: '상품 삭제',
  typeName: 'ProductDeleted',
  params: [emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' })],
  responseExample: json({ id: 101 }),
});

/** 2단계에서 다듬은 입력칸처럼 — 이름별 라벨 · 입력칸 종류 · 규칙 */
const tuned = (a: ApiInput, patch: Record<string, Partial<FormField>>): FormInput => {
  const f = { ...defaultFormInput(), ...formFromApi(a) };
  return { ...f, fields: f.fields.map((x) => (patch[x.name] ? { ...x, ...patch[x.name], rules: { ...x.rules, ...(patch[x.name].rules ?? {}) } } : x)) };
};

const from = (a: ApiInput, stack: ApiInput[], form?: FormInput): ComponentInput => ({ ...defaultComponentInput(), ...componentFromApi(a, stack, form), ...rowPlan(analyzeScreen(a, stack), false) });

/* ───────── 실무에서 자주 쓰는 목록 — 탭 · 정렬 · 더 보기 ───────── */

const STATUS_LABEL: Record<string, string> = { PAID: '결제완료', SHIPPING: '배송중', DELIVERED: '배송완료', CANCELLED: '취소' };
const STATUSES = Object.keys(STATUS_LABEL);
const SORT_LABEL: Record<string, string> = { latest: '최신순', priceAsc: '낮은 가격순', priceDesc: '높은 가격순' };
const pageParams = [emptyParam({ name: 'page', type: 'number', in: 'query', required: false, desc: '페이지 (1부터)' }), emptyParam({ name: 'size', type: 'number', in: 'query', required: false, desc: '페이지 크기' })];
const statusParam = emptyParam({ name: 'status', in: 'query', required: false, desc: '주문 상태', enum: STATUSES });

const orderRows = ['PAID', 'SHIPPING', 'DELIVERED', 'PAID', 'CANCELLED', 'SHIPPING', 'PAID', 'DELIVERED'].map((status, i) => ({
  orderId: `O-202612${20 - i}-000${i + 1}`,
  status,
  ordererName: ['홍길동', '김철수', '이영희', '박민수'][i % 4],
  totalPrice: [39000, 128000, 9900, 54000][i % 4] + i * 1000,
  orderedAt: `2026-12-${20 - i}T10:${10 + i}:00`,
}));
const orderSchema = {
  'data.items[].orderId': { desc: '주문번호' },
  'data.items[].status': { enum: STATUSES, desc: '주문 상태' },
  'data.items[].ordererName': { desc: '주문자' },
  'data.items[].totalPrice': { desc: '결제 금액' },
  'data.items[].orderedAt': { format: 'date-time', desc: '주문 일시' },
};
const orderPage = json({ code: 200, message: 'OK', data: { totalCount: orderRows.length, items: orderRows } });

const updateOrdersStatus = api({
  url: 'PATCH https://api.example.com/api/v1/orders/status',
  method: 'PATCH',
  purpose: 'mutation',
  domain: 'order',
  fnName: 'updateOrdersStatus',
  description: '주문 상태 변경',
  typeName: 'OrdersStatusUpdated',
  params: [emptyParam({ name: 'orderIds', type: 'string[]', in: 'body', desc: '주문번호 목록' }), emptyParam({ name: 'status', in: 'body', desc: '주문 상태', enum: STATUSES })],
  responseExample: json({ updatedCount: 2 }),
});

const fetchOrdersByStatus = withSchema(
  api({
    url: 'GET https://api.example.com/api/v1/orders/by-status?status={status}&page={page}&size={size}',
    method: 'GET',
    purpose: 'query',
    domain: 'order',
    fnName: 'fetchOrdersByStatus',
    description: '상태별 주문 목록',
    typeName: 'OrderStatusPage',
    unwrapKey: 'data',
    keyStyle: 'factory',
    params: [statusParam, ...pageParams],
    responseExample: orderPage,
  }),
  orderSchema,
);

const fetchSortedProducts = withSchema(
  api({
    url: 'GET https://api.example.com/api/v1/products/sorted?sort={sort}&page={page}&size={size}',
    method: 'GET',
    purpose: 'query',
    domain: 'product',
    fnName: 'fetchSortedProducts',
    description: '정렬되는 상품 목록',
    typeName: 'SortedProductPage',
    unwrapKey: 'data',
    keyStyle: 'factory',
    params: [emptyParam({ name: 'sort', in: 'query', required: false, desc: '정렬', enum: Object.keys(SORT_LABEL) }), ...pageParams],
    responseExample: json({
      code: 200,
      message: 'OK',
      data: {
        totalCount: 7,
        items: ['무선 키보드', 'USB-C 허브', '무선 마우스', '모니터 받침대', '웹캠', '노트북 파우치', '블루투스 스피커'].map((name, i) => ({ id: 101 + i, name, price: [39000, 25000, 19000, 32000, 57000, 15000, 89000][i], soldOut: i === 1, createdAt: `2026-12-${String(10 + ((i * 5) % 9)).padStart(2, '0')}T09:00:00` })),
      },
    }),
  }),
  { 'data.items[].name': { desc: '상품명' }, 'data.items[].price': { desc: '가격' }, 'data.items[].soldOut': { desc: '품절' }, 'data.items[].createdAt': { format: 'date-time', desc: '등록일' } },
);

const fetchAdminOrders = withSchema(
  api({
    url: 'GET https://api.example.com/api/v1/admin/orders?status={status}&from={from}&to={to}&keyword={keyword}&sort={sort}&page={page}&size={size}',
    method: 'GET',
    purpose: 'query',
    domain: 'order',
    fnName: 'fetchAdminOrders',
    description: '관리자 주문 목록',
    typeName: 'AdminOrderPage',
    unwrapKey: 'data',
    keyStyle: 'factory',
    params: [
      statusParam,
      emptyParam({ name: 'from', in: 'query', required: false, desc: '시작일', rules: { format: 'date' } }),
      emptyParam({ name: 'to', in: 'query', required: false, desc: '종료일', rules: { format: 'date' } }),
      emptyParam({ name: 'keyword', in: 'query', required: false, desc: '검색어 (주문번호 · 주문자)' }),
      emptyParam({ name: 'sort', in: 'query', required: false, desc: '정렬', enum: ['orderedAt,desc', 'totalPrice,desc', 'totalPrice,asc'] }),
      ...pageParams,
    ],
    responseExample: orderPage,
  }),
  orderSchema,
);

const fetchReviews = withSchema(
  api({
    url: 'GET https://api.example.com/api/v1/products/{productId}/reviews?cursor={cursor}&size={size}',
    method: 'GET',
    purpose: 'query',
    domain: 'review',
    fnName: 'fetchReviews',
    description: '상품 리뷰 목록',
    typeName: 'ReviewPage',
    params: [
      emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' }),
      emptyParam({ name: 'cursor', in: 'query', required: false, desc: '다음 페이지 커서' }),
      emptyParam({ name: 'size', type: 'number', in: 'query', required: false, desc: '한 번에 받을 개수' }),
    ],
    infinite: 'cursor',
    infiniteParam: 'cursor',
    responseExample: json({
      items: [
        { reviewId: 1, writer: '홍길동', rating: 5, comment: '조용하고 가벼워요.', createdAt: '2026-12-20T09:00:00' },
        { reviewId: 2, writer: '김철수', rating: 4, comment: '배송이 빨랐습니다.', createdAt: '2026-12-19T18:30:00' },
        { reviewId: 3, writer: '이영희', rating: 3, comment: '키감은 보통이에요.', createdAt: '2026-12-18T12:10:00' },
      ],
      nextCursor: 'c-3',
    }),
  }),
  { 'items[].writer': { desc: '작성자' }, 'items[].rating': { desc: '별점' }, 'items[].comment': { desc: '내용' }, 'items[].createdAt': { format: 'date-time', desc: '작성일' } },
);

/* ───────── 상세 안의 목록 · 로그인 · 공지사항 ───────── */

const fetchOrderDetail = withSchema(
  api({
    url: 'GET https://api.example.com/api/v1/orders/{orderId}/detail',
    method: 'GET',
    purpose: 'query',
    domain: 'order',
    fnName: 'fetchOrderDetail',
    description: '주문 상세',
    typeName: 'OrderDetailResult',
    unwrapKey: 'data',
    params: [emptyParam({ name: 'orderId', in: 'path', desc: '주문번호' })],
    responseExample: json({
      code: 200,
      message: 'OK',
      data: {
        orderId: 'O-20261220-0001',
        status: 'PAID',
        orderedAt: '2026-12-20T10:10:00',
        ordererName: '홍길동',
        ordererPhone: '010-0000-0000',
        delivery: { receiver: '홍길동', address: '서울시 예시구 예시로 1', memo: '문 앞에 놓아 주세요.' },
        items: [
          { productId: 101, productName: '무선 키보드', quantity: 1, price: 39000 },
          { productId: 103, productName: '무선 마우스', quantity: 2, price: 19000 },
        ],
        deliveryFee: 3000,
        totalPrice: 80000,
      },
    }),
  }),
  {
    'data.orderId': { desc: '주문번호' },
    'data.status': { enum: STATUSES, desc: '주문 상태' },
    'data.orderedAt': { format: 'date-time', desc: '주문 일시' },
    'data.ordererName': { desc: '주문자' },
    'data.ordererPhone': { desc: '연락처' },
    'data.delivery': { desc: '배송 정보' },
    'data.delivery.receiver': { desc: '받는 사람' },
    'data.delivery.address': { desc: '주소' },
    'data.delivery.memo': { desc: '배송 메모' },
    'data.items': { desc: '주문 상품' },
    'data.items[].productId': { desc: '상품 ID' },
    'data.items[].productName': { desc: '상품명' },
    'data.items[].quantity': { desc: '수량' },
    'data.items[].price': { desc: '가격' },
    'data.deliveryFee': { desc: '배송비' },
    'data.totalPrice': { desc: '결제 금액' },
  },
);

const login = api({
  url: 'POST https://api.example.com/api/v1/auth/login',
  method: 'POST',
  purpose: 'mutation',
  domain: 'member',
  fnName: 'login',
  description: '로그인',
  typeName: 'LoginResult',
  params: [emptyParam({ name: 'loginId', in: 'body', desc: '아이디' }), emptyParam({ name: 'password', in: 'body', desc: '비밀번호' })],
  responseExample: json({ accessToken: 'example-access-token', expiresIn: 3600, member: { id: 7, name: '홍길동' } }),
});

/** 등록된 휴대폰 번호 — 번호는 서버가 가려서 준다. 건수가 적어 페이지 파라미터가 없다 */
const fetchMemberPhones = withSchema(
  api({
    url: 'GET https://api.example.com/api/v1/members/me/phones',
    method: 'GET',
    purpose: 'query',
    domain: 'member',
    fnName: 'fetchMemberPhones',
    description: '내 휴대폰 번호 목록',
    typeName: 'MemberPhones',
    responseExample: json({
      phones: [
        { phoneId: 11, maskedNumber: '010-****-5678', isCurrentBrowser: true, registeredAt: '2026-12-14T10:00:00' },
        { phoneId: 12, maskedNumber: '010-****-4321', isCurrentBrowser: false, registeredAt: '2026-12-10T09:30:00' },
        { phoneId: 13, maskedNumber: '010-****-8765', isCurrentBrowser: false, registeredAt: '2026-12-01T18:20:00' },
      ],
    }),
  }),
  { 'phones[].maskedNumber': { desc: '휴대폰 번호' }, 'phones[].isCurrentBrowser': { desc: '이 브라우저에서 인증' }, 'phones[].registeredAt': { format: 'date-time', desc: '등록 일시' } },
);

const uploadProductImages = api({
  url: 'POST https://api.example.com/api/v1/products/{productId}/images',
  method: 'POST',
  purpose: 'mutation',
  domain: 'product',
  fnName: 'uploadProductImages',
  description: '상품 이미지 등록',
  typeName: 'ProductImages',
  params: [
    emptyParam({ name: 'productId', type: 'number', in: 'path', required: true, desc: '상품 ID' }),
    emptyParam({ name: 'thumbnail', type: 'File', in: 'body', required: true, desc: '대표 이미지', rules: { accept: '.png,.jpg,.jpeg,.webp', maxMb: 5 } }),
    emptyParam({ name: 'images', type: 'File[]', in: 'body', required: false, desc: '상세 이미지', rules: { accept: 'image/*', maxMb: 10, maxItems: 5 } }),
    emptyParam({ name: 'altText', in: 'body', required: false, desc: '이미지 설명', rules: { maxLength: 100 } }),
  ],
  responseExample: json({ thumbnailUrl: 'https://example.com/images/101.png', imageCount: 2 }),
});

const createReview = api({
  url: 'POST https://api.example.com/api/v1/products/{productId}/reviews',
  method: 'POST',
  purpose: 'mutation',
  domain: 'review',
  fnName: 'createReview',
  description: '리뷰 등록',
  typeName: 'ReviewCreated',
  params: [emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' })],
  bodyExample: json({ rating: 5, comment: '조용하고 가벼워요.' }),
  responseExample: json({ reviewId: 4 }),
});

const fetchNotice = api({
  url: 'GET https://api.example.com/api/v1/notices/{noticeId}',
  method: 'GET',
  purpose: 'query',
  domain: 'notice',
  fnName: 'fetchNotice',
  description: '공지사항 상세',
  typeName: 'NoticeDetail',
  params: [emptyParam({ name: 'noticeId', type: 'number', in: 'path', desc: '공지 ID' })],
  responseExample: json({ noticeId: 12, title: '연말 배송 안내', content: '12월 31일 주문은 1월 2일에 발송합니다.', pinned: true, viewCount: 1280, createdAt: '2026-12-20T09:00:00' }),
});

const fetchNotices = withSchema(
  api({
    url: 'GET https://api.example.com/api/v1/notices?keyword={keyword}&page={page}&size={size}',
    method: 'GET',
    purpose: 'query',
    domain: 'notice',
    fnName: 'fetchNotices',
    description: '공지사항 목록',
    typeName: 'NoticePage',
    keyStyle: 'factory',
    params: [emptyParam({ name: 'keyword', in: 'query', required: false, desc: '검색어 (제목)' }), ...pageParams],
    responseExample: json({
      totalCount: 7,
      items: ['연말 배송 안내', '서비스 점검 안내', '개인정보 처리방침 변경 안내', '새 상품 입고 안내', '반품 절차 변경 안내', '고객센터 운영 시간 안내', '앱 업데이트 안내'].map((title, i) => ({ noticeId: 12 - i, pinned: i < 2, title, viewCount: [1280, 940, 655, 412, 388, 271, 96][i], createdAt: `2026-12-${20 - i * 2}T09:00:00` })),
    }),
  }),
  { 'items[].pinned': { desc: '고정' }, 'items[].title': { desc: '제목' }, 'items[].viewCount': { desc: '조회수' }, 'items[].createdAt': { format: 'date-time', desc: '등록일' } },
);

const fetchDashboardSummary = withSchema(
  api({
    url: 'GET https://api.example.com/api/v1/dashboard/summary',
    method: 'GET',
    purpose: 'query',
    domain: 'dashboard',
    fnName: 'fetchDashboardSummary',
    description: '오늘의 판매 현황',
    typeName: 'DashboardSummary',
    responseExample: json({ orderCount: 128, salesAmount: 4520000, cancelCount: 3, newMemberCount: 37, waitingShipment: 12, soldOutCount: 0, bestProduct: '무선 키보드', updatedAt: '2026-12-27T09:30:00' }),
  }),
  {
    orderCount: { desc: '오늘 주문' },
    salesAmount: { desc: '오늘 매출' },
    cancelCount: { desc: '취소 요청' },
    newMemberCount: { desc: '새 회원' },
    waitingShipment: { desc: '배송 대기' },
    soldOutCount: { desc: '품절 상품' },
    bestProduct: { desc: '가장 많이 팔린 상품' },
    updatedAt: { format: 'date-time', desc: '집계 시각' },
  },
);

/** 상태 열 · 탭에 사람이 읽을 라벨 (설계표에서 고친 것처럼) */
const withStatusLabels = (v: ComponentInput): ComponentInput => ({ ...v, columns: v.columns.map((c) => (c.key === 'status' ? { ...c, options: c.options.map((o) => ({ ...o, label: STATUS_LABEL[String(o.value)] ?? o.label })) } : c)) });
const statusTabs = { param: 'status', options: STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] })) };

/** 상품 등록 입력칸 — 2단계에서 다듬은 것처럼 */
const productForm = () =>
  tuned(createProduct, {
          name: { label: '상품명', required: true, rules: { minLength: 1, maxLength: 50 } },
          price: { label: '가격', required: true, rules: { integer: true, min: 0 } },
          description: { label: '설명', control: 'textarea', rules: { maxLength: 500 } },
          status: { label: '판매 상태', control: 'radio', options: 'ON_SALE, SOLD_OUT' },
          onSale: { label: '바로 판매' },
          tags: { label: '태그', control: 'checks', options: '신상품, 할인, 한정' },
          releaseDate: { label: '출시일', control: 'date' },
        });

/** 상품 수정 입력칸 */
const productEditForm = () =>
  tuned(updateProduct, {
    name: { label: '상품명', rules: { maxLength: 50 } },
    price: { label: '가격', rules: { integer: true, min: 0 } },
    stock: { label: '재고', rules: { integer: true, min: 0 } },
    homepage: { label: '상품 주소' },
    description: { label: '설명', control: 'textarea', rules: { maxLength: 500 } },
  });

/** 주문 상세의 조건 — 상태별 안내, 배송이 시작되면 수정 · 삭제 막기, 오류 번호별 안내 */
const orderConditions: Pick<ComponentInput, 'rules' | 'notice' | 'errors'> = {
  rules: {
    edit: { field: 'status', values: 'SHIPPING, DELIVERED, CANCELLED', reason: '배송이 시작됐거나 취소된 주문은 고칠 수 없습니다.' },
    remove: { field: 'status', values: 'SHIPPING, DELIVERED', reason: '배송이 시작된 주문은 삭제할 수 없습니다.' },
  },
  notice: {
    field: 'status',
    items: [
      { value: 'PAID', text: '결제가 끝났습니다. 배송을 준비하고 있습니다.', tone: 'info' },
      { value: 'SHIPPING', text: '배송이 시작되어 받는 곳을 바꿀 수 없습니다.', tone: 'warn' },
      { value: 'CANCELLED', text: '취소된 주문입니다.', tone: 'error' },
    ],
  },
  errors: [
    { status: 404, text: '없는 주문입니다. 지워졌거나 주소가 잘못되었을 수 있습니다.', server: false, act: 'back' },
    { status: 403, text: '이 주문을 볼 권한이 없습니다.', server: false, act: 'none' },
    { status: 422, text: '지금은 주문을 볼 수 없습니다.', server: true, act: 'none' },
  ],
};
export const SCREEN_SAMPLES = { orderConditions, api, json, fetchOrders, fetchProducts, fetchProduct, createProduct, updateProduct, deleteProduct, tuned, from, STATUS_LABEL, STATUSES, SORT_LABEL, pageParams, statusParam, orderRows, orderSchema, orderPage, updateOrdersStatus, fetchOrdersByStatus, fetchSortedProducts, fetchAdminOrders, fetchReviews, fetchOrderDetail, login, fetchMemberPhones, uploadProductImages, createReview, fetchNotice, fetchNotices, fetchDashboardSummary, withStatusLabels, statusTabs, withSchema, productForm, productEditForm };
