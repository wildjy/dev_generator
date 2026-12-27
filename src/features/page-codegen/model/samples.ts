/** 예시 입력 — 3단계 예시와 같은 API(상품 · 주문 · 공지)로 만든 페이지 묶음 */
import { type ApiInput, componentFromApi, type ComponentInput, defaultComponentInput, SCREEN_SAMPLES as S } from '@/entities/api';
import { pageFromMain } from './defaults';
import type { PageInput } from './types';

/** 등록한 뒤 목록을 다시 불러오게 (1단계 무효화) */
const createProduct: ApiInput = { ...S.createProduct, invalidateKeys: 'getProducts' };
/** 카테고리를 고르지 않아도 처음부터 보이는 상품 목록 */
const getProducts: ApiInput = { ...S.getProducts, params: S.getProducts.params.map((p) => (p.name === 'categoryId' ? { ...p, required: false } : p)) };

/** 저장된 3단계 입력을 읽지 않고 예시 API 로만 만든다. 검색 조건은 주소(URL)에 — 상세에서 뒤로 와도 조건이 남는다 */
const page = (stack: ApiInput[]) => (): PageInput => {
  const screen = (a: ApiInput): ComponentInput => {
    const form = a === createProduct ? S.productForm() : undefined;
    return { ...defaultComponentInput(), ...componentFromApi(a, stack, form && { ...form, api: a }), store: 'query' };
  };
  return pageFromMain(stack[0], stack, screen);
};

export const PAGE_SAMPLES: { name: string; input: () => PageInput }[] = [
  { name: '묶음 │ 상품 목록 + 상세 + 등록 (행 → 상세, 등록한 뒤 목록으로)', input: page([getProducts, S.getProduct, createProduct]) },
  { name: '묶음 │ 주문 목록 + 상세 (주문번호가 글자인 주소)', input: page([S.getOrders, S.getOrderDetail]) },
  { name: '묶음 │ 공지사항 목록 + 상세 (제목 검색)', input: page([S.getNotices, S.getNotice]) },
  { name: '한 장 │ 대시보드 요약 (숫자 카드)', input: page([S.getDashboardSummary]) },
];
