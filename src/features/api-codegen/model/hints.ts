import type { ApiInput } from '@/entities/api';
import type { Hint } from './types';

/** 메서드 · 용도별 입력 예시 (placeholder) */

export const HINTS: Record<string, Hint> = {
  'GET:query': {
    url: 'GET /api/v1/products?categoryId={categoryId}&page=1',
    fn: 'getProducts',
    desc: '상품 목록 조회',
    param: 'categoryId',
    type: 'ProductList',
    invalidate: '',
    body: '',
    response: '[\n  { "id": 101, "name": "무선 키보드", "price": 39000 }\n]',
    note: 'GET 은 조회용만 가능 — 파라미터는 path / query 로 전달',
  },
  'POST:query': {
    url: 'POST /api/v1/products/search',
    fn: 'searchProducts',
    desc: '상품 조건 검색',
    param: 'keyword',
    type: 'ProductSearchResult',
    invalidate: '',
    body: '{\n  "keyword": "키보드",\n  "categoryIds": [3, 7],\n  "page": 1\n}',
    response: '{\n  "total": 1,\n  "items": [{ "id": 101, "name": "무선 키보드" }]\n}',
    note: '검색 조건이 많아 body 로 받는 조회 API — useQuery 로 생성',
  },
  'POST:mutation': {
    url: 'POST /api/v1/orders',
    fn: 'createOrder',
    desc: '주문 생성',
    param: 'productId',
    type: 'CreateOrderResult',
    invalidate: 'getOrders, getProduct',
    body: '{\n  "productId": 101,\n  "quantity": 2\n}',
    response: '{\n  "orderId": "O-0001",\n  "status": "PENDING"\n}',
    note: '새 데이터 생성 — useMutation 으로 생성',
  },
  'PUT:mutation': {
    url: 'PUT /api/v1/products/{productId}',
    fn: 'updateProduct',
    desc: '상품 전체 수정',
    param: 'productId',
    type: 'ProductDetail',
    invalidate: 'getProducts, getProduct',
    body: '{\n  "name": "무선 키보드 v2",\n  "price": 42000,\n  "stock": 30\n}',
    response: '{\n  "id": 101,\n  "name": "무선 키보드 v2"\n}',
    note: '리소스 전체 교체 — 보통 path 로 대상 지정 + body 전체',
  },
  'PATCH:mutation': {
    url: 'PATCH /api/v1/products/{productId}/stock',
    fn: 'updateProductStock',
    desc: '재고만 수정',
    param: 'stock',
    type: '',
    invalidate: 'getProduct',
    body: '{\n  "stock": 30\n}',
    response: '',
    note: '일부 필드만 수정 — 바꿀 값만 body 로 전달',
  },
  'DELETE:mutation': {
    url: 'DELETE /api/v1/products/{productId}',
    fn: 'deleteProduct',
    desc: '상품 삭제',
    param: 'productId',
    type: '',
    invalidate: 'getProducts',
    body: '',
    response: '',
    note: '삭제 — 보통 path 로 대상 지정, 응답 없음(void)',
  },
};
export const hintOf = (v: ApiInput): Hint => HINTS[`${v.method}:${v.purpose}`] ?? HINTS[`${v.method}:mutation`] ?? HINTS['GET:query'];
