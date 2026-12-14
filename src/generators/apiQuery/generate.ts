import type { GenerateResult, Level, LevelInfo } from '../../framework/types';
import { genApi } from './genApi';
import { genQuery } from './genQuery';
import { declaredGuardNames, declaredTypeNames, genTypes } from './genTypes';
import type { ApiInput, ApiSettings } from './model';
import { emptyParam } from './model';
import { buildSpec } from './spec';

export const API_LEVELS: Record<Level, LevelInfo> = {
  1: {
    title: '기본',
    summary: 'fetch 직접 호출 · 인라인 type 하나 · 컴포넌트 안에서 바로 useQuery/useMutation',
  },
  2: {
    title: '분리',
    summary: '공통 apiClient(ky) · 중첩 객체를 interface 로 분리 · 커스텀 훅 + enabled',
  },
  3: {
    title: '팀 표준',
    summary: '도메인 API 객체(xxxApi) · JSDoc/예시 주석 · queryKeys + queryOptions 객체 + 훅',
  },
  4: {
    title: '타입 안전',
    summary: 'Params 단일 객체 · searchParams/AbortSignal · Key Factory + v5 queryOptions() · select 제네릭 · UseMutationOptions',
  },
  5: {
    title: '고급',
    summary: '엔드포인트 상수 · 런타임 타입가드 · Suspense/prefetch/invalidate 헬퍼 · keepPreviousData · mutationKey/onSettled',
  },
};

export function generateApi(input: ApiInput, settings: ApiSettings, level: Level): GenerateResult {
  const spec = buildSpec(input, settings, level);
  const types = genTypes(spec);
  const typeNames = declaredTypeNames(types);
  const guardNames = declaredGuardNames(types);
  const api = genApi(spec, typeNames, guardNames);
  const q = genQuery(spec, typeNames);
  const qFile = spec.isMutation ? 'mutations' : 'queries';

  return {
    warnings: spec.warnings,
    files: [
      { label: 'types.ts', path: `model/${spec.domain}.types.ts`, code: types },
      { label: 'api.ts', path: 'api/index.ts', code: api },
      {
        label: q.tsx ? `${qFile}.tsx` : `${qFile}.ts`,
        path: `${q.tsx ? 'ui' : 'queries'}/${spec.domain}.${qFile}.${q.tsx ? 'tsx' : 'ts'}`,
        code: q.code,
      },
    ],
  };
}

export function validateApi(input: ApiInput): string[] {
  const errors: string[] = [];
  if (!input.url.trim()) errors.push('API 주소를 입력하세요.');
  if (!input.fnName.trim()) errors.push('함수명을 입력하세요. (URL 입력 후 자동 제안 버튼 사용 가능)');
  const names = input.params.map((p) => p.name.trim()).filter(Boolean);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) errors.push(`파라미터 이름이 중복됩니다: ${[...new Set(dup)].join(', ')}`);
  return errors;
}

/* ───────────────────────────── 예시 입력 ───────────────────────────── */
// 메서드 × 용도 조합마다 하나씩. 도메인은 일반적인 "상품(product) · 주문(order)" 예시.

const base = (): Omit<ApiInput, 'url' | 'method' | 'purpose' | 'fnName' | 'description' | 'params'> => ({
  domain: 'product',
  hookName: '',
  keyStyle: 'fnName',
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

export const API_SAMPLES: { name: string; input: () => ApiInput }[] = [
  {
    name: 'GET · 조회 │ 상품 목록 (query + 공통 래퍼 data)',
    input: () => ({
      ...base(),
      url: 'GET /api/v1/products?categoryId={categoryId}&page=1&size=20&sort=latest',
      method: 'GET',
      purpose: 'query',
      fnName: 'getProducts',
      description: '카테고리별 상품 목록 조회',
      params: [
        emptyParam({ name: 'categoryId', type: 'number', in: 'query', desc: '카테고리 ID' }),
        emptyParam({ name: 'page', type: 'number', in: 'query', required: false, desc: '페이지 (1부터)' }),
        emptyParam({ name: 'size', type: 'number', in: 'query', required: false, desc: '페이지 크기' }),
        emptyParam({ name: 'sort', in: 'query', required: false, desc: "정렬 ('latest' | 'price')" }),
      ],
      keyStyle: 'paramsObject',
      staleTime: '1000 * 60',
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
      fnName: 'getProduct',
      description: '상품 상세 조회',
      params: [emptyParam({ name: 'productId', type: 'number', in: 'path', desc: '상품 ID' })],
      keyStyle: 'domainPrefix',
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
      keyStyle: 'paramsObject',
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
      invalidateKeys: 'getOrders, getProduct',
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
      invalidateKeys: 'getProducts, getProduct',
      typeName: 'ProductDetail',
      bodyExample: json({ name: '무선 키보드 v2', price: 42000, stock: 30, description: '저소음 무선 키보드', categoryId: 3 }),
      responseExample: json({ id: 101, name: '무선 키보드 v2', price: 42000, stock: 30, updatedAt: '2026-12-14T10:00:00' }),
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
      invalidateKeys: 'getProduct',
      responseKind: 'void',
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
      invalidateKeys: 'getProducts',
      responseKind: 'void',
    }),
  },
];

export type { ApiInput, ApiSettings };
