/** 예시 입력 — 1단계 API(상품 · 주문)를 폼으로 가져온 모양 (Swagger 에서 가져오면 규칙 · 선택지도 같이 채워진다) */
import { type ApiInput, defaultApiInput, emptyParam, type ValueRules } from '@/entities/api';
import { type FormField, type FormInput, defaultFormInput, formFromApi } from './form';

const api = (p: Partial<ApiInput>): ApiInput => ({ ...defaultApiInput(), ...p });
const json = (v: unknown) => JSON.stringify(v, null, 2);

/** 가져온 필드에 규칙 · 라벨 · 선택지를 덧붙인다 (Swagger 라면 자동으로 채워지는 부분) */
const tune = (input: FormInput, patch: Record<string, Partial<FormField> & { rules?: ValueRules }>): FormInput => ({
  ...input,
  fields: input.fields.map((f) => (patch[f.name] ? { ...f, ...patch[f.name], rules: { ...f.rules, ...(patch[f.name].rules ?? {}) } } : f)),
});

const from = (a: ApiInput): FormInput => ({ ...defaultFormInput(), ...formFromApi(a) });

const createProduct = api({
  url: 'POST https://api.example.com/api/v1/products',
  method: 'POST',
  purpose: 'mutation',
  domain: 'product',
  fnName: 'createProduct',
  description: '상품 등록',
  typeName: 'Product',
  responseExample: json({ id: 1, name: '무선 마우스' }),
  bodyExample: json({
    name: '무선 마우스',
    price: 25000,
    description: '저소음 버튼',
    status: 'ON_SALE',
    sku: 'MS-100',
    contactEmail: 'seller@example.com',
    tags: ['신상품'],
    address: { city: '서울', zipCode: '04524' },
    options: [{ code: 'BLACK', extraPrice: 0 }],
  }),
});

const fetchProducts = api({
  url: 'GET https://api.example.com/api/v1/products?categoryId={categoryId}&keyword={keyword}&statuses={statuses}&inStock={inStock}&sort={sort}&page={page}&size={size}',
  method: 'GET',
  purpose: 'query',
  domain: 'product',
  fnName: 'fetchProducts',
  description: '상품 검색',
  typeName: 'ProductList',
  responseExample: json({ items: [{ id: 1, name: '무선 키보드', price: 39000 }], totalCount: 1 }),
  params: [
    emptyParam({ name: 'categoryId', type: 'number', in: 'query', required: true, desc: '카테고리 ID' }),
    emptyParam({ name: 'keyword', type: 'string', in: 'query', required: false, desc: '검색어', rules: { maxLength: 100 } }),
    emptyParam({ name: 'statuses', type: 'string[]', in: 'query', required: false, desc: '판매 상태', enum: ['ON_SALE', 'SOLD_OUT'] }),
    emptyParam({ name: 'inStock', type: 'boolean', in: 'query', required: false, desc: '재고 있음만' }),
    emptyParam({ name: 'sort', type: 'string', in: 'query', required: false, desc: '정렬', enum: ['latest', 'price'] }),
    emptyParam({ name: 'page', type: 'number', in: 'query', required: false, desc: '페이지', rules: { integer: true, min: 1 } }),
    emptyParam({ name: 'size', type: 'number', in: 'query', required: false, desc: '페이지 크기', rules: { integer: true, min: 1, max: 100 } }),
  ],
});

const createOrder = api({
  url: 'POST https://api.example.com/api/v1/orders',
  method: 'POST',
  purpose: 'mutation',
  domain: 'order',
  fnName: 'createOrder',
  description: '주문 생성',
  typeName: 'Order',
  responseExample: json({ orderId: 'A-1', amount: 25000 }),
  params: [
    emptyParam({ name: 'productId', type: 'number', in: 'body', required: true, desc: '상품 ID' }),
    emptyParam({ name: 'quantity', type: 'number', in: 'body', required: true, desc: '수량', rules: { integer: true, min: 1, max: 99 } }),
    emptyParam({ name: 'couponCode', type: 'string', in: 'body', required: false, desc: '쿠폰 코드' }),
  ],
});

/** 결제 방법 · 영수증 종류에 따라 넣을 값이 달라지는 요청 */
const createPayment = api({
  url: 'POST https://api.example.com/api/v1/payments',
  method: 'POST',
  purpose: 'mutation',
  domain: 'payment',
  fnName: 'createPayment',
  description: '주문 결제',
  typeName: 'Payment',
  responseExample: json({ paymentId: 'P-1', amount: 25000 }),
  params: [
    emptyParam({ name: 'payMethod', in: 'body', required: true, desc: '결제 방법', enum: ['CARD', 'TRANSFER', 'POINT'] }),
    emptyParam({ name: 'installment', type: 'number', in: 'body', required: false, desc: '할부 개월', rules: { integer: true, min: 0, max: 12 } }),
    emptyParam({ name: 'depositorName', in: 'body', required: false, desc: '입금자명', rules: { maxLength: 20 } }),
    emptyParam({ name: 'receiptType', in: 'body', required: true, desc: '현금 영수증', enum: ['NONE', 'PERSONAL', 'BUSINESS'] }),
    emptyParam({ name: 'receiptNumber', in: 'body', required: false, desc: '영수증 번호', rules: { pattern: '^[0-9]+$' } }),
    emptyParam({ name: 'isGift', type: 'boolean', in: 'body', required: false, desc: '선물 포장' }),
    emptyParam({ name: 'giftMessage', in: 'body', required: false, desc: '선물 메시지', rules: { maxLength: 100 } }),
  ],
});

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

const updateProduct = api({
  url: 'PUT https://api.example.com/api/v1/products/{productId}',
  method: 'PUT',
  purpose: 'mutation',
  domain: 'product',
  fnName: 'updateProduct',
  description: '상품 수정',
  typeName: 'ProductDetail',
  responseExample: json({ id: 1, name: '무선 마우스', price: 27000 }),
  params: [emptyParam({ name: 'productId', type: 'number', in: 'path', required: true, desc: '상품 ID' })],
  bodyExample: json({ name: '무선 마우스', price: 27000, onSale: true, address: { city: '서울', zipCode: '04524' } }),
});

/** 경로 파라미터와 본문 필드 이름이 같은 변경 — 경로 쪽은 currentCategoryCode(화면 props), 본문 categoryCode 는 새 값 입력칸 */
const updateCategory = api({
  url: 'PUT https://api.example.com/api/v1/categories/{categoryCode}',
  method: 'PUT',
  purpose: 'mutation',
  domain: 'category',
  fnName: 'updateCategory',
  description: '카테고리 코드 · 이름 변경',
  typeName: 'Category',
  responseExample: json({ categoryCode: 'KEYBOARD', name: '키보드' }),
  params: [emptyParam({ name: 'categoryCode', type: 'string', in: 'path', required: true, desc: '지금 카테고리 코드' })],
  bodyExample: json({ categoryCode: 'KEYBOARD', name: '키보드' }),
});

const fetchCategories = api({
  url: 'GET https://api.example.com/api/v1/categories',
  method: 'GET',
  purpose: 'query',
  domain: 'product',
  fnName: 'fetchCategories',
  description: '카테고리 목록',
  typeName: 'Category',
  responseExample: json([
    { categoryId: 1, name: '마우스' },
    { categoryId: 2, name: '키보드' },
  ]),
});

const fetchOrderStatuses = api({
  url: 'GET https://api.example.com/api/v1/orders/statuses',
  method: 'GET',
  purpose: 'query',
  domain: 'order',
  fnName: 'fetchOrderStatuses',
  description: '주문 상태 목록',
  typeName: 'OrderStatusList',
  responseExample: json({ items: [{ code: 'PAID', label: '결제 완료' }, { code: 'SHIPPED', label: '배송 중' }], totalCount: 2 }),
});

/** 로그인했을 때만 조회 — enabled 조건(accessToken)은 화면 props 로 받는다. 필수(year) · 선택(status · page) 사이에 끼는 자리도 확인 */
const fetchMyOrders = api({
  url: 'GET https://api.example.com/api/v1/orders/me?year={year}&status={status}&page={page}',
  method: 'GET',
  purpose: 'query',
  domain: 'order',
  fnName: 'fetchMyOrders',
  description: '내 주문 검색',
  typeName: 'MyOrderList',
  enabledBy: 'accessToken',
  responseExample: json({ items: [{ orderId: 'A-1', amount: 25000 }], totalCount: 1 }),
  params: [
    emptyParam({ name: 'year', type: 'number', in: 'query', required: true, desc: '주문 연도', rules: { integer: true, min: 2000 } }),
    emptyParam({ name: 'status', type: 'string', in: 'query', required: false, desc: '주문 상태', enum: ['PAID', 'SHIPPED'] }),
    emptyParam({ name: 'page', type: 'number', in: 'query', required: false, desc: '페이지', rules: { integer: true, min: 1 } }),
  ],
});

const getMyCoupons = api({
  url: 'GET https://api.example.com/api/v1/coupons/me',
  method: 'GET',
  purpose: 'query',
  domain: 'order',
  fnName: 'getMyCoupons',
  description: '내 쿠폰 목록',
  typeName: 'Coupon',
  enabledBy: 'accessToken',
  responseExample: json([
    { couponCode: 'WELCOME', name: '가입 쿠폰' },
    { couponCode: 'BIRTHDAY', name: '생일 쿠폰' },
  ]),
});

/** 인증번호 확인 — 1단계 예시 "인증번호 발송" 다음 요청. 응답 본문이 없다 */
const verifyPhoneCode = api({
  url: 'POST https://api.example.com/api/v1/members/phone-codes/verify',
  method: 'POST',
  purpose: 'mutation',
  domain: 'member',
  fnName: 'verifyPhoneCode',
  description: '회원 휴대폰 인증번호 확인',
  params: [emptyParam({ name: 'code', in: 'body', desc: '인증번호', rules: { pattern: '^\\d{6}$' } })],
  responseKind: 'void',
});

export const FORM_SAMPLES: { name: string; input: () => FormInput }[] = [
  {
    name: '입력 폼 │ 상품 등록 (본문 · 규칙 · 선택지 · 중첩 · 고정 값)',
    input: () =>
      tune(from(createProduct), {
        name: { label: '상품명', required: true, rules: { minLength: 1, maxLength: 50 } },
        price: { label: '가격', required: true, rules: { integer: true, min: 0, max: 10000000 } },
        description: { label: '설명', control: 'textarea', rules: { maxLength: 500 } },
        status: { label: '판매 상태', control: 'select', options: 'ON_SALE, SOLD_OUT' },
        sku: { label: '상품 코드', rules: { pattern: '^[A-Z0-9-]+$' } },
        contactEmail: { label: '문의 이메일', rules: { format: 'email' } },
        tags: { label: '태그', rules: { maxItems: 5 } },
        'address.city': { label: '도시' },
        'address.zipCode': { label: '우편번호', rules: { pattern: '^\\d{5}$' } },
      }),
  },
  { name: '검색 조건 │ 상품 검색 (쿼리 · 여러 개 체크 · 체크박스 · 범위)', input: () => from(fetchProducts) },
  { name: '입력 폼 │ 주문 생성 (body 행 · 정수 범위)', input: () => from(createOrder) },
  {
    name: '입력 폼 │ 주문 결제 (입력칸 조건 — 고른 값에 따라 보이기 · 필수)',
    input: () =>
      tune(from(createPayment), {
        payMethod: { control: 'radio' },
        installment: { required: true, when: { act: 'show', field: 'payMethod', values: 'CARD' } },
        depositorName: { required: true, when: { act: 'show', field: 'payMethod', values: 'TRANSFER' } },
        receiptNumber: { when: { act: 'require', field: 'receiptType', values: 'PERSONAL, BUSINESS' } },
        giftMessage: { control: 'text', when: { act: 'show', field: 'isGift', values: 'true' } },
      }),
  },
  { name: '입력 폼 │ 인증번호 확인 (숫자 6자리 형식 검사 · 응답 없음)', input: () => from(verifyPhoneCode) },
  { name: '입력 폼 │ 상품 이미지 등록 (파일 · 형식 · 크기 · 개수 → FormData)', input: () => from(uploadProductImages) },
  { name: '목록 │ 카테고리 목록 (조건 없음 · 배열 응답 · 고르기)', input: () => from(fetchCategories) },
  { name: '목록 │ 주문 상태 목록 (조건 없음 · 응답 안 items 배열)', input: () => from(fetchOrderStatuses) },
  { name: '검색 조건 │ 내 주문 검색 (enabled 조건 accessToken → 화면 props)', input: () => from(fetchMyOrders) },
  { name: '목록 │ 내 쿠폰 목록 (enabled 조건 accessToken → 화면 props)', input: () => from(getMyCoupons) },
  {
    name: '입력 폼 │ 상품 수정 (경로 + 본문 · 체크박스 · 중첩)',
    input: () => tune(from(updateProduct), { name: { label: '상품명', rules: { maxLength: 50 } }, price: { label: '가격', rules: { integer: true, min: 0 } }, onSale: { label: '판매 중' } }),
  },
  {
    name: '입력 폼 │ 카테고리 코드 변경 (경로와 본문 이름이 같음 → 경로는 currentCategoryCode)',
    input: () => tune(from(updateCategory), { categoryCode: { label: '새 카테고리 코드', required: true }, name: { label: '이름', required: true } }),
  },
];
