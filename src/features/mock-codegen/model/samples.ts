/** 예시 입력 — 3단계 예시와 같은 API(상품 · 주문) */
import { type ApiInput, SCREEN_SAMPLES as S } from '@/entities/api';
import type { MockInput } from './types';

const of = (...apis: ApiInput[]) => (): MockInput => ({ apis });

export const MOCK_SAMPLES: { name: string; input: () => MockInput }[] = [
  { name: '묶음 │ 상품 관리 (목록 · 상세 · 등록 · 수정 · 삭제)', input: of(S.fetchProducts, S.fetchProduct, S.createProduct, S.updateProduct, S.deleteProduct) },
  { name: '묶음 │ 주문 목록 + 상세 (조회만)', input: of(S.fetchOrders, S.fetchOrderDetail) },
  { name: '한 개 │ 대시보드 요약 (보낼 값 없음)', input: of(S.fetchDashboardSummary) },
];
