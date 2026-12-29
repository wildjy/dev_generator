/** 예시 입력 — 3단계 예시와 같은 API(상품 · 주문 · 공지)로 만든 페이지 묶음 */
import { type ApiInput, componentFromApi, type ComponentInput, defaultComponentInput, SCREEN_SAMPLES as S } from '@/entities/api';
import { newBlock } from './blocks';
import { pageFromMain } from './defaults';
import type { PageBlock, PageInput } from './types';

/** 등록한 뒤 목록을 다시 불러오게 (1단계 무효화) */
const createProduct: ApiInput = { ...S.createProduct, invalidateKeys: 'fetchProducts' };
/** 수정하면 목록 · 상세를, 삭제하면 목록만 다시 불러오게 (지운 상세를 다시 부르면 404) */
const updateProduct: ApiInput = { ...S.updateProduct, invalidateKeys: 'fetchProducts, fetchProduct' };
const deleteProduct: ApiInput = { ...S.deleteProduct, invalidateKeys: 'fetchProducts' };
/** 카테고리를 고르지 않아도 처음부터 보이는 상품 목록 */
const fetchProducts: ApiInput = { ...S.fetchProducts, params: S.fetchProducts.params.map((p) => (p.name === 'categoryId' ? { ...p, required: false } : p)) };

/** 탭(카테고리)과 검색어를 함께 받는 상품 목록 */
const boardProducts: ApiInput = {
  ...fetchProducts,
  url: 'GET https://api.example.com/api/v1/products?categoryId={categoryId}&keyword={keyword}&page=1&size=20',
  responseExample: S.json({
    code: 200,
    message: 'OK',
    data: {
      totalCount: 4,
      items: [
        { id: 101, name: '무선 키보드', price: 39000, soldOut: false, category: { id: 10, name: '키보드' } },
        { id: 102, name: 'USB-C 허브', price: 25000, soldOut: true, category: { id: 20, name: '주변기기' } },
        { id: 103, name: '기계식 키보드', price: 89000, soldOut: false, category: { id: 10, name: '키보드' } },
        { id: 104, name: '무선 마우스', price: 32000, soldOut: false, category: { id: 20, name: '주변기기' } },
      ],
    },
  }),
  params: [...fetchProducts.params, { ...fetchProducts.params[0], id: 'p-keyword', name: 'keyword', type: 'string', desc: '상품명', required: false }],
};

/** 저장된 3단계 입력을 읽지 않고 예시 API 로만 만든다. 검색 조건은 주소(URL)에 — 상세에서 뒤로 와도 조건이 남는다 */
const page = (stack: ApiInput[]) => (): PageInput => {
  const screen = (a: ApiInput): ComponentInput => {
    const form = a === createProduct ? S.productForm() : a === updateProduct ? S.productEditForm() : undefined;
    return { ...defaultComponentInput(), ...componentFromApi(a, stack, form && { ...form, api: a }), store: 'query' };
  };
  return pageFromMain(stack[0], stack, screen);
};

/** 블록 조립 — 슬라이더 + 탭 · 검색 목록 + 팝업 상세 + 자주 묻는 질문 */
const board = (): PageInput => {
  const v = page([boardProducts, S.fetchProduct])();
  const slider: PageBlock = { ...newBlock('slider', 'top'), on: true };
  return {
    ...v,
    main: {
      ...v.main!,
      tabs: {
        param: 'categoryId',
        options: [
          { value: '10', label: '키보드' },
          { value: '20', label: '주변기기' },
        ],
      },
    },
    detailAs: 'popup',
    blocks: { main: [slider, newBlock('accordion', 'bottom', [slider])], detail: [newBlock('toggle', 'bottom')] },
    tips: { main: { title: '상품 목록', text: '행을 누르면 상세가 팝업으로 열립니다.' } },
  };
};

/** 주문 관리 — 상태에 따라 수정 · 삭제 버튼을 막고, 상태 · 오류마다 다른 안내 */
const updateOrder: ApiInput = { ...S.updateProduct, url: 'PUT https://api.example.com/api/v1/orders/{orderId}', domain: 'order', fnName: 'updateOrder', description: '주문 수정', typeName: 'OrderUpdated', params: [{ ...S.updateProduct.params[0], id: 'p-order', name: 'orderId', type: 'string', desc: '주문번호' }], bodyExample: S.json({ ordererName: '홍길동', ordererPhone: '010-0000-0000' }), responseExample: S.json({ orderId: 'O-20261220-0001' }), invalidateKeys: 'fetchOrders, fetchOrderDetail' };
const deleteOrder: ApiInput = { ...updateOrder, url: 'DELETE https://api.example.com/api/v1/orders/{orderId}', method: 'DELETE', fnName: 'deleteOrder', description: '주문 삭제', typeName: 'OrderDeleted', bodyExample: '', invalidateKeys: 'fetchOrders' };
const guarded = (): PageInput => {
  const v = page([S.fetchOrders, S.fetchOrderDetail, updateOrder, deleteOrder])();
  return { ...v, detail: { ...S.withStatusLabels(v.detail!), ...S.orderConditions } };
};

export const PAGE_SAMPLES: { name: string; input: () => PageInput }[] = [
  { name: '묶음 │ 상품 목록 + 상세 + 등록 (행 → 상세, 등록한 뒤 목록으로)', input: page([fetchProducts, S.fetchProduct, createProduct]) },
  { name: '묶음 │ 상품 관리 (목록 · 상세 · 등록 · 수정 · 삭제)', input: page([fetchProducts, S.fetchProduct, createProduct, updateProduct, deleteProduct]) },
  { name: '블록 │ 상품 목록 조립 (슬라이더 · 탭 · 검색 · 팝업 상세 · 자주 묻는 질문)', input: board },
  { name: '묶음 │ 주문 목록 + 상세 (주문번호가 글자인 주소)', input: page([S.fetchOrders, S.fetchOrderDetail]) },
  { name: '묶음 │ 주문 관리 + 조건 (배송이 시작되면 수정 · 삭제 막기 · 오류 번호별 안내)', input: guarded },
  { name: '묶음 │ 공지사항 목록 + 상세 (제목 검색)', input: page([S.fetchNotices, S.fetchNotice]) },
  { name: '한 장 │ 대시보드 요약 (숫자 카드)', input: page([S.fetchDashboardSummary]) },
];
