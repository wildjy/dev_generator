/**
 * 예시 입력 — 1단계 API(상품 · 주문)를 3단계 화면으로 가져온 모양.
 * 주문 목록은 Swagger 에서 가져온 것처럼 응답 스키마(enum · format · 설명)를 붙여, 상태 배지 맵 · 날짜 표기까지 나온다.
 * 입력 · 검색 화면의 입력칸은 2단계 상태 · 폼에서 다듬은 것처럼 라벨 · 입력칸 종류 · 규칙을 채운다.
 */
import { type ApiInput, defaultApiInput, defaultFormInput, emptyParam, type FormField, formFromApi, type FormInput, infer, type Shape } from '@/entities/api';
import { componentFromApi, defaultComponentInput } from './defaults';
import type { ComponentInput } from './types';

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

const getOrders = withSchema(
  api({
    url: 'GET https://api.example.com/api/v1/orders?keyword={keyword}&page={page}&size={size}',
    method: 'GET',
    purpose: 'query',
    domain: 'order',
    fnName: 'getOrders',
    description: '주문 목록',
    typeName: 'OrderPage',
    unwrapKey: 'data',
    keyStyle: 'paramsObject',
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

const getProducts = api({
  url: 'GET https://api.example.com/api/v1/products?categoryId={categoryId}&page=1&size=20',
  method: 'GET',
  purpose: 'query',
  domain: 'product',
  fnName: 'getProducts',
  description: '카테고리별 상품 목록',
  typeName: 'ProductList',
  unwrapKey: 'data',
  keyStyle: 'paramsObject',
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

const getProduct = api({
  url: 'GET https://api.example.com/api/v1/products/{productId}',
  method: 'GET',
  purpose: 'query',
  domain: 'product',
  fnName: 'getProduct',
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

/** 2단계에서 다듬은 입력칸처럼 — 이름별 라벨 · 입력칸 종류 · 규칙 */
const tuned = (a: ApiInput, patch: Record<string, Partial<FormField>>): FormInput => {
  const f = { ...defaultFormInput(), ...formFromApi(a) };
  return { ...f, fields: f.fields.map((x) => (patch[x.name] ? { ...x, ...patch[x.name], rules: { ...x.rules, ...(patch[x.name].rules ?? {}) } } : x)) };
};

const from = (a: ApiInput, stack: ApiInput[], form?: FormInput): ComponentInput => ({ ...defaultComponentInput(), ...componentFromApi(a, stack, form) });

export const COMPONENT_SAMPLES: { name: string; input: () => ComponentInput }[] = [
  {
    name: '목록 │ 주문 목록 (Swagger 선택지 → 상태 배지 · 날짜 · 메일 · 페이지 번호, 위에 검색 조건)',
    input: () => from(getOrders, [getOrders], tuned(getOrders, { keyword: { label: '검색어', rules: { maxLength: 50 } } })),
  },
  { name: '목록 │ 상품 목록 (예시 JSON → 썸네일 · 금액 · 품절 · 개수 ÷ 크기 페이지, 상세로 이어짐)', input: () => from(getProducts, [getProducts, getProduct]) },
  { name: '상세 │ 상품 상세 (경로 파라미터 → 항목 : 값 · 묶음 · 옵션 목록 · 긴 글)', input: () => from(getProduct, [getProducts, getProduct]) },
  {
    name: '입력 │ 상품 등록 (2단계 입력칸 → 글자 · 숫자 · 선택 · 라디오 · 체크 · 날짜 · 여러 줄)',
    input: () =>
      from(
        createProduct,
        [createProduct],
        tuned(createProduct, {
          name: { label: '상품명', required: true, rules: { minLength: 1, maxLength: 50 } },
          price: { label: '가격', required: true, rules: { integer: true, min: 0 } },
          description: { label: '설명', control: 'textarea', rules: { maxLength: 500 } },
          status: { label: '판매 상태', control: 'radio', options: 'ON_SALE, SOLD_OUT' },
          onSale: { label: '바로 판매' },
          tags: { label: '태그', control: 'checks', options: '신상품, 할인, 한정' },
          releaseDate: { label: '출시일', control: 'date' },
        }),
      ),
  },
];

/** 검사 · 예시용 API 묶음 (verify-component) */
export const COMPONENT_SAMPLE_APIS = { getOrders, getProducts, getProduct, createProduct };
