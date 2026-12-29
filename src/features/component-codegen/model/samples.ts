/**
 * 예시 입력 — 1단계 API(상품 · 주문)를 3단계 화면으로 가져온 모양. 예시 API 는 4단계와 같이 쓴다 (entities/api 의 SCREEN_SAMPLES).
 */
import { type ApiInput, defaultApiInput, defaultFormInput, emptyParam, type FormField, formFromApi, type FormInput, infer, SCREEN_SAMPLES, type Shape } from '@/entities/api';
import { componentFromApi, defaultComponentInput } from './defaults';
import type { ComponentInput } from './types';

const { fetchOrders, fetchProducts, fetchProduct, createProduct, updateProduct, deleteProduct, tuned, from, SORT_LABEL, updateOrdersStatus, fetchOrdersByStatus, fetchSortedProducts, fetchAdminOrders, fetchReviews, fetchOrderDetail, login, fetchMemberPhones, uploadProductImages, createReview, fetchNotice, fetchNotices, fetchDashboardSummary, withStatusLabels, statusTabs, orderConditions, productForm, productEditForm } = SCREEN_SAMPLES;

export const COMPONENT_SAMPLES: { name: string; input: () => ComponentInput; variants?: Record<string, string> }[] = [
  {
    name: '목록 │ 주문 목록 (Swagger 선택지 → 상태 배지 · 날짜 · 메일 · 페이지 번호, 위에 검색 조건)',
    input: () => from(fetchOrders, [fetchOrders], tuned(fetchOrders, { keyword: { label: '검색어', rules: { maxLength: 50 } } })),
  },
  {
    name: '목록 │ 상태별 주문 목록 (탭 + 페이지 번호)',
    input: () => ({ ...withStatusLabels(from(fetchOrdersByStatus, [fetchOrdersByStatus])), name: 'OrderStatusList', tabs: statusTabs, withSearch: false, pageSize: 3 }),
  },
  {
    name: '목록 │ 정렬되는 상품 목록 (최신순 · 가격순 + 페이지 번호)',
    input: () => ({ ...from(fetchSortedProducts, [fetchSortedProducts]), name: 'SortedProductList', sort: { param: 'sort', options: Object.entries(SORT_LABEL).map(([value, label]) => ({ value, label })) }, pageSize: 3 }),
  },
  {
    name: '목록 │ 관리자 주문 목록 (탭 + 기간 · 검색어 + 정렬 + 페이지 번호)',
    input: () => ({
      ...withStatusLabels(from(fetchAdminOrders, [fetchAdminOrders])),
      name: 'AdminOrderList',
      tabs: statusTabs,
      sort: { param: 'sort', options: [{ value: 'orderedAt,desc', label: '최신 주문순' }, { value: 'totalPrice,desc', label: '높은 금액순' }, { value: 'totalPrice,asc', label: '낮은 금액순' }] },
      pageSize: 3,
    }),
  },
  {
    name: '목록 │ 상품 리뷰 목록 (카드 + 더 보기 — 커서, L2 부터)',
    input: () => {
      const v = from(fetchReviews, [fetchReviews]);
      // 상품 상세 안에 놓는 목록 — 상품 ID 는 검색 조건이 아니라 props 로 받는다
      return { ...v, name: 'ReviewList', withSearch: false, columns: v.columns.map((c) => (c.key === 'comment' ? { ...c, show: true } : c)) };
    },
    variants: { shape: 'cards' },
  },
  {
    name: '목록 │ 상품 관리 (체크박스 → 선택 삭제)',
    input: () => ({ ...from(fetchProducts, [fetchProducts, fetchProduct]), name: 'ProductManageList', withSearch: false, bulk: deleteProduct, pageSize: 3 }),
  },
  {
    name: '목록 │ 주문 관리 (체크박스 → 선택한 주문 상태 변경 + 탭)',
    input: () => ({ ...withStatusLabels(from(fetchOrdersByStatus, [fetchOrdersByStatus])), name: 'OrderManageList', tabs: statusTabs, withSearch: false, bulk: updateOrdersStatus, pageSize: 3 }),
  },
  {
    name: '목록 │ 주문 관리 + 조건 (배송이 시작된 주문은 체크할 수 없음)',
    input: () => ({ ...withStatusLabels(from(fetchOrdersByStatus, [fetchOrdersByStatus])), name: 'OrderShippingList', tabs: statusTabs, withSearch: false, bulk: updateOrdersStatus, pageSize: 3, rules: { bulk: { field: 'status', values: 'SHIPPING, DELIVERED, CANCELLED', reason: '배송이 시작됐거나 취소된 주문은 상태를 바꿀 수 없습니다.' } } }),
  },
  { name: '목록 │ 상품 목록 (예시 JSON → 썸네일 · 금액 · 품절 · 개수 ÷ 크기 페이지, 상세로 이어짐)', input: () => from(fetchProducts, [fetchProducts, fetchProduct]) },
  {
    name: '목록 │ 공지사항 목록 (제목 검색 + 페이지 번호, 상세로 이어짐)',
    input: () => ({ ...from(fetchNotices, [fetchNotices, fetchNotice]), name: 'NoticeList', pageSize: 5 }),
  },
  { name: '목록 │ 내 휴대폰 번호 (가린 번호 · 예 / 아니오 · 서버 페이지가 없는 목록)', input: () => from(fetchMemberPhones, [fetchMemberPhones]) },
  {
    name: '상세 │ 주문 상세 (상태 배지 · 배송 정보 묶음 · 주문 상품 목록)',
    input: () => withStatusLabels(from(fetchOrderDetail, [fetchOrderDetail])),
  },
  {
    name: '상세 │ 주문 상세 + 조건 (상태별 안내 · 버튼 막기 · 오류 번호별 안내)',
    input: () => ({ ...withStatusLabels(from(fetchOrderDetail, [fetchOrderDetail])), name: 'OrderStatusDetail', ...orderConditions }),
  },
  { name: '상세 │ 상품 상세 (경로 파라미터 → 항목 : 값 · 묶음 · 옵션 목록 · 긴 글)', input: () => from(fetchProduct, [fetchProducts, fetchProduct]) },
  { name: '상세 │ 대시보드 요약 (숫자 카드 + 나머지 항목)', input: () => from(fetchDashboardSummary, [fetchDashboardSummary]) },
  {
    name: '입력 │ 상품 등록 (2단계 입력칸 → 글자 · 숫자 · 선택 · 라디오 · 체크 · 날짜 · 여러 줄)',
    input: () =>
      from(
        createProduct,
        [createProduct],
        productForm(),
      ),
  },
  {
    name: '입력 │ 상품 수정 (상세 조회로 지금 값을 채워서 열기)',
    input: () =>
      from(
        updateProduct,
        [fetchProduct, updateProduct],
        productEditForm(),
      ),
  },
  { name: '입력 │ 상품 삭제 (버튼 → 확인 창)', input: () => from(deleteProduct, [deleteProduct]) },
  {
    name: '입력 │ 리뷰 등록 (상품 ID 는 입력칸 대신 화면 props 로)',
    input: () =>
      from(
        createReview,
        [createReview],
        tuned(createReview, {
          rating: { label: '별점', control: 'select', options: '5, 4, 3, 2, 1' },
          comment: { label: '내용', rules: { minLength: 5, maxLength: 500 } },
        }),
      ),
  },
  { name: '입력 │ 상품 이미지 등록 (파일 고르기 · 형식 · 크기 확인 → FormData)', input: () => from(uploadProductImages, [uploadProductImages]) },
  { name: '입력 │ 로그인 (비밀번호 가림 · 성공 뒤 이동은 props 로)', input: () => from(login, [login]) },
];

/** 검사 · 예시용 API 묶음 (verify-component) */
export const COMPONENT_SAMPLE_APIS = { fetchOrders, fetchProducts, fetchProduct, createProduct, updateProduct, deleteProduct, fetchOrdersByStatus, updateOrdersStatus };
