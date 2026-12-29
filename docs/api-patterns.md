# API 코드 패턴 가이드

> 이 문서는 `npm run docs:patterns` 가 화면의 **메뉴 › 안내 › API 코드 패턴 가이드**(`src/pages/api-patterns/model/content.ts`)에서 만듭니다. 직접 고치지 말고 content.ts 를 고친 뒤 다시 만드세요.
> 생성 코드 예제는 생성기를 실제로 돌린 결과입니다 (대상: `@tanstack/react-query` 5.90 · `ky` 1.14).

## 목차

1. [한눈에 보기](#1-한눈에-보기) — 생성 코드의 4개 층과 이 가이드를 읽는 순서
2. [레벨 고르기 (L1~L5)](#2-레벨-고르기-l1l5) — 같은 API 를 레벨마다 어떻게 만드는지, 팀은 무엇을 쓰면 되는지
3. [파일 구조와 쌓기](#3-파일-구조와-쌓기) — 생성 파일을 프로젝트 어디에 두고, 여러 API 를 어떻게 한 파일로 모으는지
4. [queryKey 설계](#4-querykey-설계) — 키 방식 6가지, 계층형 키로 범위별 무효화
5. [조회 훅 쓰기](#5-조회-훅-쓰기) — enabled · select · staleTime · 이전 데이터 유지 · Suspense · prefetch
6. [무한 스크롤 · 더보기](#6-무한-스크롤-더보기) — useInfiniteQuery — 페이지 번호 / 커서 방식, 다음 페이지 판단식
7. [변경 훅과 캐시 갱신](#7-변경-훅과-캐시-갱신) — mutationOptions · 무효화 / 응답으로 덮어쓰기 / 낙관적 업데이트 고르기
8. [오류 처리](#8-오류-처리) — 오류 타입 정하기(Register) · 서버 메시지 · 재시도 · 전역 알림 · ErrorBoundary
9. [프로젝트에 처음 붙일 때](#9-프로젝트에-처음-붙일-때) — Provider · 공통 apiClient · 생성기 설정을 한 번에
10. [실무 체크리스트 · 자주 하는 실수](#10-실무-체크리스트-자주-하는-실수) — 리뷰할 때 보는 것
11. [이 프레임으로 작업하는 순서](#11-이-프레임으로-작업하는-순서) — Swagger 연결부터 붙여 넣기 · 실행 확인까지

## 1. 한눈에 보기

_생성 코드의 4개 층과 이 가이드를 읽는 순서_

이 프레임이 만드는 API 코드는 **타입 → API 함수 → queryKey · queryOptions → 훅** 의 4개 층으로 나뉩니다. 화면(컴포넌트)은 맨 위의 **훅만** 쓰고, 캐시를 직접 다룰 때(무효화 · 미리 불러오기 · 캐시 갱신)는 **queryKey · queryOptions** 를 씁니다. 층을 나누면 API 주소가 바뀌어도 API 함수만, 캐시 정책이 바뀌어도 queryOptions 만 고치면 됩니다.

| 층 | 파일 (도메인 = product) | 하는 일 | 누가 쓰나 |
| --- | --- | --- | --- |
| 타입 | `model/product.types.ts` | 요청 파라미터(`GetProductsParams`) · 응답(`ProductList`) 타입 | 전부 |
| API 함수 | `api/index.ts` → `productApi` | ky 로 요청 · 공통 래퍼(`data`) 벗기기 · 취소 시그널 | 훅 · 테스트 · 서버 컴포넌트 |
| queryKey · queryOptions | `queries/product.queries.ts` → `productQueries`(키) · `productOptions` | 캐시 주소(키)와 조회 방법을 **한곳에서** 정의 | 훅 · 무효화 · prefetch · getQueryData |
| 훅 | `useProducts` · `useProductsInfinite` · `useUpdateProductStockMutation` | 컴포넌트가 부르는 입구 (enabled · select · 캐시 갱신 포함) | 화면 |

- 처음이라면 **2장(레벨 고르기)** 에서 팀 레벨을 정하고, **4장(queryKey 설계)** 까지 읽으면 생성 코드를 그대로 붙여 쓸 수 있습니다.
- 목록 화면은 **6장(무한 스크롤)**, 저장 · 수정 화면은 **7장(변경 훅과 캐시 갱신)**, 공통 설정은 **8~9장** 을 보세요.
- 이 가이드의 생성 코드 예제는 **생성기를 실제로 돌린 결과**입니다. 화면의 "예시 불러오기"로 같은 입력을 불러와 직접 비교할 수 있습니다.

> 💡 대상 버전: `@tanstack/react-query` 5.90 · `ky` 1.14. 생성 코드는 `npm run verify` 로 이 버전의 실제 타입 검사와 목 서버 실행 검사를 통과한 것만 나옵니다.

## 2. 레벨 고르기 (L1~L5)

_같은 API 를 레벨마다 어떻게 만드는지, 팀은 무엇을 쓰면 되는지_

| 레벨 | 모양 | 언제 쓰나 | 실무에서의 위치 |
| --- | --- | --- | --- |
| L1 기본 | `fetch` 직접 호출 + 예시 컴포넌트 안의 `useQuery` | 처음 배울 때 · 프로토타입 | 실무에서 그대로 쓰지 않음 |
| L2 분리 | 공통 `apiClient`(ky) + 함수 + 커스텀 훅 | 작은 화면 · 혼자 쓰는 코드 | 작은 프로젝트에서 흔함 |
| L3 팀 표준 | 도메인 객체 `productApi` + `createQueryKeys` 키 · `queryOptions` 객체 + 훅 | 팀 표준을 그대로 따를 때 | 국내 팀에서 가장 흔한 모양 |
| L4 타입 안전 | `Params` 객체 하나 · v5 `queryOptions()` · key factory · `select` 제네릭 · `mutationOptions()` | **새 프로젝트 기본값으로 권장** | TanStack 공식 문서 · 커뮤니티 권장 모양 |
| L5 고급 | L4 + 런타임 응답 검사 · Suspense 훅 · prefetch · invalidate 헬퍼 · `keepPreviousData` | 응답 구조가 자주 바뀌는 API · SSR · 큰 팀 | 프로젝트마다 쓰임이 갈림 |

### 같은 API(상품 목록)를 레벨별로

L2 는 인자를 하나씩 받고, L3 는 키 · 옵션을 객체로 모으고, L4 는 파라미터를 객체 하나로 받아 v5 `queryOptions()` 로 타입을 이어 줍니다.

**L2 — 커스텀 훅**

```tsx
/** 카테고리별 상품 목록 조회 */
export const useProducts = (categoryId: number, page?: number, size?: number, sort?: string) => {
  return useQuery({
    queryKey: ['product', 'products', categoryId, page, size, sort],
    queryFn: () => fetchProducts(categoryId, page, size, sort),
    enabled: categoryId != null, // 필수 값이 있을 때만 요청
    staleTime: 1000 * 60, // 1분 동안 fresh
  });
};
```

**L3 — createQueryKeys · queryOptions 객체 + 훅 (팀 표준)**

```tsx
// ※ 기존 파일에 추가할 때는 productQueries / queryOptions 객체에 항목만 추가하세요.

/** queryKey 모음 — 키는 여기서만 만든다. 도메인 전체 무효화: productQueries._def (패키지: @lukemorales/query-key-factory) */
export const productQueries = createQueryKeys('product', {
  products: (categoryId: number, page?: number, size?: number, sort?: string) => [categoryId, page, size, sort],
});

const queryOptions = {
  fetchProducts: (categoryId: number, page?: number, size?: number, sort?: string) => ({
    queryKey: productQueries.products(categoryId, page, size, sort).queryKey,
    queryFn: () => productApi.fetchProducts(categoryId, page, size, sort),
    enabled: categoryId != null, // 필수 값이 있을 때만 실행
    staleTime: 1000 * 60, // 1분 동안 fresh
  }),
};

// 카테고리별 상품 목록 조회
export const useProducts = (categoryId: number, page?: number, size?: number, sort?: string) => {
  return useQuery({
    ...queryOptions.fetchProducts(categoryId, page, size, sort),
  });
};

export default queryOptions;
```

**L4 — createQueryKeys + v5 queryOptions() + select 제네릭**

```tsx
/** queryKey 모음 — 키는 여기서만 만든다. 도메인 전체 무효화: productQueries._def (패키지: @lukemorales/query-key-factory) */
export const productQueries = createQueryKeys('product', {
  products: (params: FetchProductsParams) => [params],
});

/** queryOptions 모음 — useQuery / useSuspenseQuery / prefetchQuery / getQueryData 에서 공통 사용 */
export const productOptions = {
  fetchProducts: (params: FetchProductsParams) =>
    queryOptions({
      queryKey: productQueries.products(params).queryKey,
      queryFn: ({ signal }) => productApi.fetchProducts(params, signal),
      staleTime: 1000 * 60, // 1분 동안 fresh
    }),
};

/**
 * 카테고리별 상품 목록 조회
 * select 로 필요한 형태만 골라 쓸 수 있다: useX(params, { select: (d) => d.length })
 */
export const useProducts = <TData = ProductList>(
  params: FetchProductsParams,
  options?: Omit<UseQueryOptions<ProductList, Error, TData, ReturnType<typeof productQueries.products>['queryKey']>, 'queryKey' | 'queryFn'>,
) =>
  useQuery({
    ...productOptions.fetchProducts(params),
    ...options,
    select: options?.select, // select 제네릭(TData) 을 살리기 위해 명시
    enabled: params.categoryId != null && (options?.enabled ?? true),
  });
```

### 팀 레벨 정하기

- **기존 프로젝트**: 지금 코드와 같은 레벨(대개 L3)을 고르고, 새로 만드는 도메인부터 L4 로 옮깁니다. 같은 도메인 안에서는 레벨을 섞지 않습니다.
- **새 프로젝트**: L4 를 기본으로 하고, 응답 구조 검사 · Suspense · prefetch 가 필요한 도메인만 L5 로 만듭니다.
- L4 로 옮길 때 가장 큰 차이는 **인자가 객체 하나(`params`)** 가 된다는 점입니다. 호출부가 `useProducts(3, 1, 20)` → `useProducts({ categoryId: 3, page: 1, size: 20 })` 로 바뀝니다. 인자 순서 실수가 없어지고 키도 안정적입니다.

> ⚠️ L3 의 `const queryOptions = {...}` 는 TanStack 의 `queryOptions()` 함수와 이름이 같습니다. L3 파일에서 v5 `queryOptions` 를 함께 import 하면 충돌하므로, L3 와 L4 를 한 파일에 섞지 마세요.

## 3. 파일 구조와 쌓기

_생성 파일을 프로젝트 어디에 두고, 여러 API 를 어떻게 한 파일로 모으는지_

생성 결과는 도메인마다 파일 하나씩 나옵니다. API 를 여러 개 **쌓으면**(출력할 때마다 목록에 추가) 같은 도메인의 API 는 같은 파일의 객체(`productApi` · `productQueries` · `productOptions`)에 항목으로 들어갑니다.

**FSD 프로젝트에 붙일 때 (예: entities/product)**

```text
src/entities/product/
├─ model/product.types.ts        ← 타입 (생성)
├─ api/index.ts                  ← productApi (생성)
├─ queries/product.queries.ts    ← productQueries(키) · productOptions · 조회 훅 (생성)
├─ queries/product.mutations.ts  ← productMutations · 변경 훅 (생성)
└─ index.ts                      ← 밖에 보여 줄 것만 export

// index.ts
export { useProducts, useProductsInfinite, useProduct, productQueries, productOptions } from './queries/product.queries';
export { useUpdateProductStockMutation } from './queries/product.mutations';
export type { ProductList, ProductDetail } from './model/product.types';
```

- import 경로는 ⚙ **프로젝트 설정**(apiClient import 문 · 타입 파일 경로 · api 파일 경로 · 제거할 prefix)에서 팀 구조에 맞춥니다. 한 번 맞추면 브라우저에 저장됩니다.
- 이미 있는 파일에 붙일 때는 **객체 안의 항목만** 옮깁니다. 생성 코드의 주석(`※ 기존 파일에 추가할 때는 …`)이 위치를 알려 줍니다.
- 쌓을 때 이름이 같은 타입은 **구조가 같으면 하나로**, 다르면 `ProductDetail2` 처럼 다른 이름으로 만들고 경고를 띄웁니다. 예시값(주석)만 다른 것은 같은 구조로 봅니다.
- 캐시 무효화 · 캐시 직접 갱신은 **대상 조회 API 가 함께 쌓여 있을 때** 그 API 의 키 방식에 정확히 맞춰 만들어집니다. 변경 API 만 따로 만들면 키를 짐작해야 하므로, 관련 조회도 함께 쌓으세요 (순서는 상관없음 — 빠진 대상은 API 연동의 쌓인 목록 아래 **함께 쌓을 API** 에 필수 · 권장으로 나오고 바로 불러올 수 있습니다).

## 4. queryKey 설계

_키 방식 6가지, 계층형 키로 범위별 무효화_

queryKey 는 **캐시의 주소**입니다. 규칙은 두 가지뿐입니다. ① 요청에 영향을 주는 값(파라미터)은 **전부** 키에 들어가야 하고, ② 키는 **손으로 만들지 않고** 키 모음(`productQueries` — `createQueryKeys`)으로만 만듭니다. 그래야 무효화 · prefetch · 캐시 갱신이 훅과 같은 키를 가리킵니다.

| 방식 (⑤ queryKey) | 키 모양 | 장점 | 쓰는 때 |
| --- | --- | --- | --- |
| createQueryKeys (기본) | `['product', 'products', categoryId, page]` | 도메인 · 항목 단위로 무효화 (`productQueries._def` · `productQueries.products._def`) | 대부분. `@lukemorales/query-key-factory` 설치 필요 (L3 이상) |
| 함수명 기반 | `['fetchProducts', categoryId, page]` | 단순하다 | 도메인 묶음 무효화가 필요 없을 때 |
| 도메인 prefix | `['product', 'fetchProducts', …]` | `['product']` 로 도메인 전체 무효화 | 저장 후 도메인 전체를 새로 불러올 때 |
| 파라미터 객체 | `['fetchProducts', { categoryId, page }]` | 인자 순서와 무관 · 선택 파라미터에 강함 | 검색 조건이 많은 목록 |
| 고정 키 | `['fetchProducts']` | — | **파라미터가 없는 API 만** (있으면 경고) |
| **계층형 (권장)** | `['product', 'list', 'fetchProducts', params]` | 도메인 › 목록/상세 › 함수 단위로 **범위를 골라** 무효화 | 목록 · 상세가 함께 있는 도메인 |

### 계층형 키

계층형은 TanStack 커뮤니티에서 가장 많이 쓰는 key factory 모양입니다. 생성기는 응답 구조로 **목록(list)** 인지 **상세(detail)** 인지 고릅니다. 무한 스크롤이거나 응답이 배열 · `items` 같은 목록 필드를 가지면 목록, 아니면서 경로 파라미터(`{productId}`)가 있으면 상세입니다.

**생성 결과 (L4 · 목록 · 상세 · 리뷰를 계층형으로 쌓음)**

```tsx
const productKeysRoot = ['product'] as const;

/** queryKey 팩토리 — 키는 반드시 여기서만 만든다 (무효화/프리페치 시 재사용) */
export const productKeys = {
  all: productKeysRoot,
  details: () => [...productKeysRoot, 'detail'] as const, // 상세 조회 전체
  lists: () => [...productKeysRoot, 'list'] as const, // 목록 조회 전체
  fetchProducts: (params: FetchProductsParams) => [...productKeysRoot, 'list', 'fetchProducts', params] as const,
  fetchProduct: (params: FetchProductParams) => [...productKeysRoot, 'detail', 'fetchProduct', params] as const,
  fetchProductReviews: (params: FetchProductReviewsParams) => [...productKeysRoot, 'list', 'fetchProductReviews', params] as const,
  fetchProductReviewsInfinite: (params: Omit<FetchProductReviewsParams, 'cursor'>) => [...productKeysRoot, 'list', 'fetchProductReviews', 'infinite', params] as const,
};
```

**범위를 골라 무효화하기**

```tsx
import { useQueryClient } from '@tanstack/react-query';
import { productKeys } from '@/entities/product';

const queryClient = useQueryClient();

queryClient.invalidateQueries({ queryKey: productKeys.all });       // 상품 도메인 전부
queryClient.invalidateQueries({ queryKey: productKeys.lists() });   // 목록 전부 (검색 조건 · 페이지 · 무한 스크롤 모두)
queryClient.invalidateQueries({ queryKey: productKeys.details() }); // 상세 전부
queryClient.invalidateQueries({ queryKey: productKeys.fetchProduct({ productId: 101 }) }); // 상세 하나

// 접두 키로 지운다: ['product', 'list'] 는 ['product', 'list', 'fetchProducts', { … }] 를 모두 포함
```

> ⚠️ 무한 스크롤 키는 일반 키 뒤에 `'infinite'` 가 붙습니다(`[…, 'fetchProducts', 'infinite', params]`). 같은 API 의 일반 · 무한 스크롤 캐시는 서로 다른 데이터 모양이라 키가 달라야 하고, 접두 키 무효화에는 둘 다 걸립니다.
>
> ⚠️ 한 도메인 안에서는 **키 방식을 하나로** 통일하세요. 섞어도 동작하지만 무효화 범위를 헷갈리기 쉽습니다.

## 5. 조회 훅 쓰기

_enabled · select · staleTime · 이전 데이터 유지 · Suspense · prefetch_

**생성 결과 (L4 · 상품 상세)**

```tsx
/**
 * 상품 상세 조회
 * select 로 필요한 형태만 골라 쓸 수 있다: useX(params, { select: (d) => d.length })
 */
export const useProduct = <TData = ProductDetail>(
  params: FetchProductParams,
  options?: Omit<UseQueryOptions<ProductDetail, Error, TData, ReturnType<typeof productQueries.product>['queryKey']>, 'queryKey' | 'queryFn'>,
) =>
  useQuery({
    ...productOptions.fetchProduct(params),
    ...options,
    select: options?.select, // select 제네릭(TData) 을 살리기 위해 명시
    enabled: params.productId != null && (options?.enabled ?? true),
  });
```

**화면에서 쓰기 — 로딩 · 오류 · 데이터**

```tsx
function ProductDetailPage({ productId }: { productId?: number }) {
  // productId 가 아직 없으면(라우트 파라미터 대기) enabled 조건 때문에 요청하지 않는다
  const { data, isPending, isError, error, refetch } = useProduct({ productId: productId! });

  if (isPending) return <Spinner />;
  if (isError) return <ErrorBox message={error.message} onRetry={refetch} />;
  return <ProductView product={data} />;
}
```

| 옵션 | 생성기에서 | 실무 기준 |
| --- | --- | --- |
| `enabled` | 필수 파라미터가 있을 때만 요청 (자동) + ⑤ "추가 enabled 조건" | 로그인 사용자 · 선택된 탭처럼 **값이 생긴 뒤에**, 또는 팝업이 열렸을 때처럼 **참일 때만**(조건 타입 boolean) 요청할 때 |
| `staleTime` | ⑤ staleTime 선택 | 잘 안 바뀌는 코드표 · 설정은 길게(10분~), 재고 · 가격은 짧게(0~1분). 탭 복귀 · 재연결 · 재마운트의 재조회를 모두 정한다. 전역 기본값은 9장 |
| `gcTime` | ⑤ gcTime 선택 | 화면을 떠난 뒤 캐시 보관(기본 5분). `staleTime` 이 더 길면 **같거나 길게** — 아니면 캐시가 먼저 지워져 다시 요청한다. 서버 컴포넌트에서 prefetch 하는 조회에는 `0` 을 쓰지 않는다 |
| `retry` | ⑤ retry 선택 | 기본 3번. 호출할 때마다 기록 · 차감되는 API 는 `false` — ky 도 GET · PUT · DELETE 를 스스로 재시도하므로(POST · PATCH 는 안 함) apiClient 의 `retry: 0`(9장)과 함께 |
| `refetchInterval` | ⑤ 선택 | 대시보드 · 처리 상태처럼 화면이 열린 동안 계속 바뀌는 값. 탭이 가려지면 멈춘다 |
| `select` | L4+ 훅의 `options.select` | 화면에 필요한 모양만 꺼낼 때. 원본 캐시는 그대로 두고 **구독하는 컴포넌트마다** 다르게 고를 수 있다 |
| `placeholderData: keepPreviousData` | L5 자동 (파라미터가 있는 조회) · ⑤ "이전 데이터 유지" 로 L2+ 에서 켜고 끔 | 페이지 · 검색 조건이 바뀌는 동안 이전 목록을 보여 줘 깜빡임 방지 (`isPlaceholderData` 로 흐리게). 상세 화면은 다른 항목이 잠깐 보이므로 끈다 |
| `refetchOnWindowFocus` | ⑤ 선택 | 폼을 입력 중인 화면 · 비싼 API 는 `false` |

**select — 필요한 모양만 (L4+)**

```tsx
// 품절이 아닌 상품 이름만 — data 타입이 string[] 로 바뀐다
const { data: names } = useProducts(
  { categoryId: 3 },
  { select: (list) => list.items.filter((p) => !p.soldOut).map((p) => p.name) },
);
```

### Suspense · 미리 불러오기 (L5)

**생성 결과 (L5)**

```tsx
/** Suspense 버전 — <Suspense> 경계 안에서 사용. data 가 항상 정의되어 있다. */
export const useProductSuspense = (params: FetchProductParams) =>
  useSuspenseQuery(productOptions.fetchProduct(params));

/** 페이지 진입 전 미리 불러오기 (라우트 로더, 서버 컴포넌트, 마우스 hover 등) */
export const prefetchProduct = (queryClient: QueryClient, params: FetchProductParams) =>
  queryClient.prefetchQuery(productOptions.fetchProduct(params));

/** 캐시 무효화 — 파라미터 없이 호출하면 이 API 의 모든 캐시를 무효화 */
export const invalidateProduct = (queryClient: QueryClient, params?: FetchProductParams) =>
  queryClient.invalidateQueries({ queryKey: params ? productQueries.product(params).queryKey : productQueries.product._def });
```

**화면에서 쓰기**

```tsx
// Suspense: 로딩 · 오류를 바깥 경계에 맡기고, 안에서는 data 가 항상 있다
<ErrorBoundary fallback={<ErrorBox />}>
  <Suspense fallback={<Spinner />}>
    <ProductTitle productId={id} />
  </Suspense>
</ErrorBoundary>

function ProductTitle({ productId }: { productId: number }) {
  const { data } = useProductSuspense({ productId });
  return <h1>{data.name}</h1>;
}

// prefetch: 목록에서 마우스를 올리면 상세를 미리 받아 둔다
const queryClient = useQueryClient();
<Link to={`/products/${p.id}`} onMouseEnter={() => prefetchProduct(queryClient, { productId: p.id })}>

// 캐시에서 바로 읽기 (타입이 붙는다 — queryOptions 의 키에 응답 타입이 실려 있음)
const cached = queryClient.getQueryData(productOptions.fetchProduct({ productId: 101 }).queryKey); // ProductDetail | undefined
```

## 6. 무한 스크롤 · 더보기

_useInfiniteQuery — 페이지 번호 / 커서 방식, 다음 페이지 판단식_

목록 조회(GET)의 ⑤ **무한 스크롤**에서 방식을 고르면 일반 훅과 함께 `useXxxInfinite` 훅이 만들어집니다(L2 이상). 페이지 번호 · 커서를 보내는 쿼리 파라미터는 훅 인자에서 빠지고, React Query 가 `pageParam` 으로 채워 보냅니다.

| 방식 | API 모양 | 첫 요청 | 다음 요청 |
| --- | --- | --- | --- |
| 페이지 번호 | `?page=1&size=20` → `{ items, totalCount }` | `page` = 첫 페이지 번호(기본 1, 0부터면 0) | `page` + 1 |
| 커서 | `?cursor=…&size=20` → `{ items, nextCursor }` | 커서 없이 (선택 파라미터로 바뀜) | 응답의 `nextCursor` |

### 다음 페이지 판단식 (자동)

"다음 페이지 판단식"을 비우면 응답 구조(공통 래퍼를 벗긴 뒤)를 보고 아래 순서로 고릅니다. 못 고르면 첫 페이지만 불러오고 경고를 띄우니, 그때는 식을 직접 적으세요. 식에서는 `lastPage`(마지막 응답) · `allPages`(지금까지의 응답 전부) · `lastPageParam`(마지막 페이지 번호/커서)을 쓸 수 있고, `undefined` 를 돌려주면 끝입니다.

| 응답에 있는 것 | 만들어지는 식 |
| --- | --- |
| 커서 방식 · `nextCursor` (또는 `cursor` · `next` · `nextToken` · `lastId`) | `lastPage.nextCursor \|\| undefined` |
| 응답이 배열 | `lastPage.length > 0 ? lastPageParam + 1 : undefined` |
| `hasNext` · `hasMore` (boolean) | `lastPage.hasNext ? lastPageParam + 1 : undefined` |
| `last` · `isLast` (Spring Page) | `lastPage.last ? undefined : lastPageParam + 1` |
| `totalPages` | `lastPageParam < lastPage.totalPages ? lastPageParam + 1 : undefined` |
| `totalCount` · `total` · `totalElements` + 목록 필드 | `allPages.reduce((n, p) => n + p.items.length, 0) < lastPage.totalCount ? … : undefined` |
| 목록 필드(`items` · `content` · `list` …)만 | `lastPage.items.length > 0 ? lastPageParam + 1 : undefined` (빈 페이지를 한 번 더 요청) |

**생성 결과 (L4 · 페이지 번호 · 상품 목록)**

```tsx
/** queryOptions 모음 — useQuery / useSuspenseQuery / prefetchQuery / getQueryData 에서 공통 사용 */
export const productOptions = {
  fetchProducts: (params: FetchProductsParams) =>
    queryOptions({
      queryKey: productQueries.products(params).queryKey,
      queryFn: ({ signal }) => productApi.fetchProducts(params, signal),
      staleTime: 1000 * 60, // 1분 동안 fresh
    }),
  fetchProductsInfinite: (params: Omit<FetchProductsParams, 'page'>) =>
    infiniteQueryOptions({
      queryKey: [...productQueries.products._def, 'infinite', params],
      queryFn: ({ pageParam, signal }) => productApi.fetchProducts({ ...params, page: pageParam }, signal),
      initialPageParam: 1,
      getNextPageParam: (lastPage, allPages, lastPageParam) => allPages.reduce((n, p) => n + p.items.length, 0) < lastPage.totalCount ? lastPageParam + 1 : undefined,
      staleTime: 1000 * 60, // 1분 동안 fresh
    }),
};

/**
 * 카테고리별 상품 목록 조회 — 무한 스크롤 (다음 페이지: 받은 items 개수가 totalCount 에 닿으면 끝)
 * 화면: const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useProductsInfinite(params);
 *       data?.pages 에 페이지별 응답이 차례로 쌓인다 → data?.pages.flatMap((page) => …)
 */
export const useProductsInfinite = (params: Omit<FetchProductsParams, 'page'>) =>
  useInfiniteQuery({
    ...productOptions.fetchProductsInfinite(params),
    enabled: params.categoryId != null,
  });
```

**생성 결과 (L4 · 커서 · 상품 리뷰)**

```tsx
/** queryKey 팩토리 — 키는 반드시 여기서만 만든다 (무효화/프리페치 시 재사용) */
export const productKeys = {
  all: productKeysRoot,
  lists: () => [...productKeysRoot, 'list'] as const, // 목록 조회 전체
  fetchProductReviews: (params: FetchProductReviewsParams) => [...productKeysRoot, 'list', 'fetchProductReviews', params] as const,
  fetchProductReviewsInfinite: (params: Omit<FetchProductReviewsParams, 'cursor'>) => [...productKeysRoot, 'list', 'fetchProductReviews', 'infinite', params] as const,
};

/** queryOptions 모음 — useQuery / useSuspenseQuery / prefetchQuery / getQueryData 에서 공통 사용 */
export const productQueries = {
  fetchProductReviews: (params: FetchProductReviewsParams) =>
    queryOptions({
      queryKey: productKeys.fetchProductReviews(params),
      queryFn: ({ signal }) => productApi.fetchProductReviews(params, signal),
    }),
  fetchProductReviewsInfinite: (params: Omit<FetchProductReviewsParams, 'cursor'>) =>
    infiniteQueryOptions({
      queryKey: productKeys.fetchProductReviewsInfinite(params),
      queryFn: ({ pageParam, signal }) => productApi.fetchProductReviews({ ...params, cursor: pageParam }, signal),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
    }),
};

/**
 * 상품 리뷰 목록 (커서 기반) — 무한 스크롤 (다음 페이지: 응답의 nextCursor 가 비면 끝)
 * 화면: const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useProductReviewsInfinite(params);
 *       data?.pages 에 페이지별 응답이 차례로 쌓인다 → data?.pages.flatMap((page) => …)
 */
export const useProductReviewsInfinite = (params: Omit<FetchProductReviewsParams, 'cursor'>) =>
  useInfiniteQuery({
    ...productQueries.fetchProductReviewsInfinite(params),
    enabled: params.productId != null,
  });
```

**화면에서 쓰기 — 스크롤 끝에서 자동으로 / 더보기 버튼**

```tsx
import { useEffect, useRef } from 'react';

function ReviewList({ productId }: { productId: number }) {
  const { data, isPending, isError, fetchNextPage, hasNextPage, isFetchingNextPage } = useProductReviewsInfinite({ productId, size: 20 });
  // 페이지별 응답을 한 목록으로
  const reviews = data?.pages.flatMap((page) => page.items) ?? [];

  // 목록 끝의 빈 div 가 화면에 보이면 다음 페이지 요청
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bottomRef.current;
    if (!el || !hasNextPage) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !isFetchingNextPage) fetchNextPage();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isPending) return <Spinner />;
  if (isError) return <ErrorBox />;
  return (
    <>
      {reviews.map((r) => <ReviewItem key={r.reviewId} review={r} />)}
      <div ref={bottomRef} />
      {/* 더보기 버튼 방식이면 IntersectionObserver 대신: */}
      {hasNextPage && (
        <button type="button" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
          {isFetchingNextPage ? '불러오는 중…' : '더보기'}
        </button>
      )}
    </>
  );
}
```

> ⚠️ 무한 스크롤 캐시를 **무효화하면 받은 페이지를 처음부터 다시 차례로** 요청합니다(10페이지를 봤다면 10번). 저장 후에는 목록 전체 무효화보다 **보고 있는 항목만 캐시 직접 갱신**(7장)이 가벼울 수 있습니다.
>
> ⚠️ 아주 긴 목록은 `maxPages` 로 메모리에 두는 페이지 수를 제한할 수 있습니다. 이때는 위로 스크롤할 때를 위해 `getPreviousPageParam` 도 직접 넣어야 합니다.
>
> ⚠️ 페이지 번호 방식에서 목록이 자주 바뀌면(새 글이 계속 올라오는 피드) 같은 항목이 두 페이지에 걸쳐 보일 수 있습니다. 그런 API 는 커서 방식이 맞습니다.

## 7. 변경 훅과 캐시 갱신

_mutationOptions · 무효화 / 응답으로 덮어쓰기 / 낙관적 업데이트 고르기_

저장 · 수정 · 삭제는 `useMutation` 훅으로 만듭니다. L4 이상은 변경 정의를 `productMutations` 객체(`mutationOptions()`)에 모으고, 훅은 그 정의에 캐시 처리를 더합니다. 변경 뒤 화면을 맞추는 방법은 세 가지입니다.

| 방법 (⑤ 캐시 직접 갱신) | 동작 | 언제 | 주의 |
| --- | --- | --- | --- |
| 무효화 (기본) | 성공하면 관련 조회 캐시를 무효화 → 보고 있는 화면은 다시 요청 | 대부분의 저장 · 삭제. **가장 안전** | 요청이 한 번 더 나간다 |
| 응답으로 덮어쓰기 (`setData`) | 응답(수정된 상품)을 상세 캐시에 바로 넣는다 (`setQueryData`) | 수정 API 가 **수정된 전체 객체**를 돌려줄 때 | 응답 타입이 그 조회와 같아야 함 (다르면 경고 · TODO) |
| 낙관적 업데이트 (`optimistic`) | 요청과 **동시에** 보낸 값을 캐시에 합치고, 실패하면 되돌린다. 끝나면 서버 값으로 다시 맞춘다 | 좋아요 · 토글 · 수량 변경처럼 **즉시 반응**해야 하는 작은 변경 | 실패 시 화면이 되돌아가는 것을 사용자에게 알려야 함 |

> 💡 **요청 본문 ≠ 응답**: 요청 본문은 "무엇을 바꿀지"(일부), 응답은 서버가 처리한 "뒤의 결과"입니다. 예) 주문 상태 변경은 `{ status, reason }` 만 보내고, 응답은 바뀐 주문 상세 전체(`orderId` · `status` · `ordererName` · `totalPrice` · `updatedAt`)를 받습니다 — `reason` 은 응답에 없고, `updatedAt` 은 서버가 찍습니다.
>
> 💡 **응답으로 덮어쓰기** 는 그 **응답**을 상세 캐시에 넣고, **낙관적 업데이트** 는 응답을 기다리지 않고 **보낸 요청 값**을 상세 캐시에 먼저 합칩니다.

### mutationOptions + 무효화 (L4)

**생성 결과 (L4 · 상품 삭제)**

```tsx
/**
 * 변경 정의 모음 — 훅 · useMutationState · useIsMutating · queryClient.setMutationDefaults 에서 공통 사용
 * 진행 중인지 다른 컴포넌트에서: useIsMutating({ mutationKey: ['product'] })
 */
export const productMutations = {
  deleteProduct: () =>
    mutationOptions<void, Error, DeleteProductParams>({
      mutationKey: ['product', 'deleteProduct'],
      mutationFn: (params: DeleteProductParams) => productApi.deleteProduct(params),
    }),
};

/** 상품 삭제 */
export const useDeleteProductMutation = (
  options?: Omit<UseMutationOptions<void, Error, DeleteProductParams>, 'mutationFn' | 'mutationKey'>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...productMutations.deleteProduct(),
    ...options,
    onSuccess: async (...args) => {
      // 변경된 데이터를 보여주는 조회 캐시 무효화 → 자동 재요청
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['product', 'products'] }),
      ]);
      await options?.onSuccess?.(...args);
    },
  });
};
```

### 응답으로 덮어쓰기 (setData)

**생성 결과 (L4 · 상세를 쌓고, 수정 API 가 같은 상세 객체를 돌려줄 때)**

```tsx
/**
 * 상품 정보 전체 수정
 * 성공하면 응답으로 fetchProduct 캐시를 바로 바꾼다 (setQueryData)
 */
export const useUpdateProductMutation = (
  options?: Omit<UseMutationOptions<ProductDetail, Error, UpdateProductParams>, 'mutationFn' | 'mutationKey'>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...productMutations.updateProduct(),
    ...options,
    onSuccess: async (...args) => {
      const [data, params] = args;
      // 응답으로 fetchProduct 캐시를 바로 바꾼다 — 다시 요청하지 않아도 화면이 바뀐다
      queryClient.setQueryData(productQueries.product({ productId: params.productId }).queryKey, data);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['product', 'products'] }),
      ]);
      await options?.onSuccess?.(...args);
    },
  });
};
```

### 낙관적 업데이트 (optimistic)

**생성 결과 (L4 · 재고 수정 → 상품 상세 캐시)**

```tsx
/**
 * 재고 수량만 수정
 * 낙관적 업데이트: 요청과 동시에 fetchProduct 캐시를 바꾸고, 실패하면 되돌린다
 */
export const useUpdateProductStockMutation = (
  options?: Omit<UseMutationOptions<void, Error, UpdateProductStockParams>, 'mutationFn' | 'mutationKey'>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...productMutations.updateProductStock(),
    ...options,
    onMutate: async (params, context) => {
      const key = productQueries.product({ productId: params.productId }).queryKey;
      // 진행 중인 조회가 끝나면서 낙관적 값을 덮어쓰지 않게 멈춘다
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData(key);
      // 서버 응답 전에 화면부터 바꾼다 (보낸 값으로 캐시를 덮어씀)
      queryClient.setQueryData(key, (old) => (old ? { ...old, ...params } : old));
      await options?.onMutate?.(params, context);
      return { previous };
    },
    onError: async (...args) => {
      const [, params, onMutateResult] = args;
      // 실패하면 바꾸기 전 값으로 되돌린다
      if (onMutateResult?.previous !== undefined) queryClient.setQueryData(productQueries.product({ productId: params.productId }).queryKey, onMutateResult.previous);
      await options?.onError?.(...args);
    },
    onSettled: async (...args) => {
      // 성공/실패와 관계없이 서버 상태와 다시 맞춘다
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['product', 'product'] }),
      ]);
      await options?.onSettled?.(...args);
    },
  });
};
```

**화면에서 쓰기**

```tsx
const { mutate, isPending } = useUpdateProductStockMutation({
  onError: () => toast.error('재고를 바꾸지 못해 이전 값으로 되돌렸습니다.'),
});

// 이 호출에만 필요한 처리는 mutate 의 두 번째 인자로 (컴포넌트가 사라지면 실행되지 않음)
mutate({ productId, stock: 30 }, { onSuccess: () => closeDialog() });

// await 가 필요하면 mutateAsync + try/catch
try {
  await mutateAsync({ productId, stock: 30 });
  navigate(-1);
} catch {
  /* 오류 메시지는 전역 MutationCache onError 가 띄운다 (9장) */
}

// 다른 컴포넌트에서 저장 중인지 (버튼 막기 · 이탈 경고)
const savingCount = useIsMutating({ mutationKey: ['product'] });

// 진행 중인 변경의 보낸 값 (목록에 "저장 중" 표시)
const pending = useMutationState({
  filters: { mutationKey: ['product', 'updateProductStock'], status: 'pending' },
  select: (m) => m.state.variables,
});
```

- 훅에 넘긴 `onSuccess` · `onError` · `onSettled` 는 생성 코드의 캐시 처리 **뒤에** 이어서 실행됩니다(덮어쓰지 않음).
- L5 와 낙관적 업데이트는 무효화를 `onSettled`(성공 · 실패 모두)에서 합니다. 실패해도 서버 값과 다시 맞추기 위해서입니다.
- 캐시 직접 갱신은 **대상 조회 API 를 함께 쌓아야** 만들어집니다. 대상 키에 필요한 값(예: `productId`)이 변경 요청 값에 없거나 타입이 맞지 않으면, 출력 패널 경고와 코드의 `TODO` 주석으로 이유를 알려 줍니다.

## 8. 오류 처리

_오류 타입 정하기(Register) · 서버 메시지 · 재시도 · 전역 알림 · ErrorBoundary_

ky 는 응답이 2xx 가 아니면 `HTTPError` 를 던지고, React Query 는 그것을 훅의 `error` 로 돌려줍니다. 팀이 정할 것은 **error 의 타입**과 **어디서 사용자에게 보여 줄지** 두 가지입니다.

| ⚙ 설정 › 훅 오류 타입 | 생성 코드 | 언제 |
| --- | --- | --- |
| `Error` (기본) | `UseQueryOptions<T, Error, …>` | 오류 타입을 아직 정하지 않았을 때 |
| **`DefaultError` (권장)** | `UseQueryOptions<T, DefaultError, …>` — 아래 Register 로 정한 타입을 따른다 | 팀 전체에서 한 번에 정할 때. 생성 코드를 고칠 필요가 없다 |
| `HTTPError` | `import type { HTTPError } from 'ky';` | Register 없이 ky 오류를 그대로 쓸 때 |
| 직접 만든 타입 (예: `ApiError`) | 설정한 import 문 + 그 타입 | 서버 오류 본문(code · message)을 담는 클래스를 쓸 때 |

**1) 전역 오류 타입 정하기 — 프로젝트에 한 번 (예: src/shared/api/react-query.d.ts)**

```tsx
import type { HTTPError } from 'ky';

declare module '@tanstack/react-query' {
  interface Register {
    // 모든 useQuery · useMutation 의 error 가 HTTPError 가 된다
    defaultError: HTTPError;
  }
}
```

**2) 서버 오류 메시지를 error.message 로 — 공통 apiClient**

```tsx
import ky from 'ky';

interface ServerError {
  code?: string;
  message?: string;
}

const instance = ky.create({
  prefixUrl: '/api/v1',
  timeout: 10_000,
  retry: 0, // 재시도는 React Query 에 맡긴다 (두 번 재시도되지 않게)
  hooks: {
    beforeError: [
      async (error) => {
        // 서버가 { code, message } 를 주면 그 메시지를 오류 메시지로
        const body = (await error.response.clone().json().catch(() => undefined)) as ServerError | undefined;
        if (body?.message) error.message = body.message;
        return error;
      },
    ],
  },
});

export default function apiClient() {
  return instance;
}
```

**3) 재시도 · 전역 알림 — QueryClient 를 만드는 곳에서 한 번**

```tsx
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { HTTPError } from 'ky';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      // 4xx(잘못된 요청 · 권한 없음 · 없음)는 다시 해도 같으므로 재시도하지 않는다
      retry: (failureCount, error) => !(error instanceof HTTPError && error.response.status < 500) && failureCount < 2,
    },
  },
  // 조회 실패: 이미 화면에 데이터가 있을 때(백그라운드 재요청 실패)만 알림 — 첫 로딩 실패는 화면이 보여 준다
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (query.state.data !== undefined) toast.error(error.message);
    },
  }),
  // 변경 실패: 기본으로 알림 (훅에서 meta: { silent: true } 를 주면 생략)
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (!mutation.meta?.silent) toast.error(error.message);
    },
  }),
});
```

- 401(로그인 만료)은 위 `beforeError` 나 `QueryCache.onError` 에서 한곳에 모아 로그인 화면으로 보냅니다. 화면마다 처리하지 않습니다.
- 화면 전체를 오류 화면으로 바꿔야 하는 조회는 `throwOnError: true`(L4+ 훅의 options)로 가장 가까운 `ErrorBoundary` 에 넘깁니다. Suspense 훅(L5)은 항상 ErrorBoundary 로 갑니다.
- 응답 구조가 타입과 다른지 개발 중에 알고 싶으면 L5 를 씁니다. 개발 환경에서만 콘솔 경고를 띄웁니다(`warnShape`).

## 9. 프로젝트에 처음 붙일 때

_Provider · 공통 apiClient · 생성기 설정을 한 번에_

1. 패키지: `npm install @tanstack/react-query ky @lukemorales/query-key-factory` (개발 중 캐시 확인은 `@tanstack/react-query-devtools`).
2. 공통 apiClient 를 만듭니다 — 위 **8장 2)** 의 코드를 `src/shared/api/index.ts` 에. 생성 코드는 `apiClient()` 를 불러 ky 인스턴스를 받습니다.
3. QueryClient 와 Provider — 8장 3) 의 `queryClient` 를 앱 최상단에서 `<QueryClientProvider client={queryClient}>` 로 감쌉니다.
4. 전역 오류 타입 — 8장 1) 의 `Register` 를 추가하고, 생성기 ⚙ **프로젝트 설정 › 훅 오류 타입**을 `DefaultError` 로 바꿉니다.
5. 생성기 ⚙ 설정의 **apiClient import 문 · 타입 파일 경로 · api 파일 경로 · 제거할 prefix** 를 팀 구조에 맞추고, 상단 **내보내기**로 설정 파일을 만들어 팀원에게 나눠 줍니다.

**Provider (예: src/app/providers.tsx)**

```tsx
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { queryClient } from '@/shared/api/queryClient';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
```

> 💡 Next.js(App Router)에서 서버 컴포넌트가 미리 불러온 데이터를 넘길 때는 `queryClient.prefetchQuery(productOptions.fetchProduct(params))` → `dehydrate` → `<HydrationBoundary>` 순서입니다. 생성된 `productOptions` 를 서버 · 클라이언트가 함께 쓰므로 키가 어긋나지 않습니다.

## 10. 실무 체크리스트 · 자주 하는 실수

_리뷰할 때 보는 것_

### 리뷰 체크리스트

- 요청에 쓰는 값이 **모두 queryKey 에 들어 있는가** (페이지 · 정렬 · 필터 · 로그인 사용자 구분 값).
- queryKey 를 **문자열 배열로 직접 쓰지 않고** 키 모음(`productQueries`)으로 만들었는가.
- 저장 · 삭제 뒤 **어떤 화면이 바뀌어야 하는지** 정하고, 그 조회를 무효화 / 캐시 갱신하는가.
- `enabled` 없이 `undefined` 파라미터로 요청이 나가지 않는가 (`/products/undefined`).
- 목록 · 검색은 `staleTime` 을 정했는가 — 기본값 0 이면 화면에 돌아올 때마다 다시 요청한다.
- 같은 데이터를 두 화면이 다른 모양으로 쓰면 API 를 둘로 만들지 말고 `select` 로 고른다.
- 서버 상태(조회 결과)를 `useState` · 전역 상태로 **복사하지 않는다**. 필요한 곳에서 훅을 다시 부르면 캐시를 같이 쓴다.

### 자주 하는 실수

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 파라미터를 바꿔도 이전 데이터가 보인다 | 키에 파라미터가 빠짐 (고정 키 · 직접 쓴 키) | 파라미터가 있는 API 는 고정 키를 쓰지 않는다 — 생성기가 경고함 |
| 저장했는데 목록이 그대로 | 무효화 키가 조회 키와 다름 | 조회 API 를 **함께 쌓고** ⑤ 무효화 함수명을 적는다 (키 방식이 자동으로 맞춰짐) |
| 조회 결과가 undefined 라는 오류 | 응답이 없는 API 를 useQuery 로 만듦 | 변경용(useMutation)으로 바꾼다 — 생성기는 null 을 돌려주고 경고함 |
| 무한 스크롤이 끝없이 같은 페이지를 부른다 | 다음 페이지 판단식이 끝을 모름 | ⑤ 판단식을 확인 (응답의 hasNext · totalCount 이름이 다르면 직접 입력) |
| 낙관적 업데이트 후 값이 잠깐 튄다 | 진행 중이던 조회가 덮어씀 | 생성 코드는 `cancelQueries` 로 막는다 — 손으로 고칠 때 지우지 않는다 |
| 오류 타입 때문에 타입 오류 | 직접 만든 오류 타입을 Register 와 섞음 | 팀 규칙을 하나로: Register + `DefaultError` 권장 |

## 11. 이 프레임으로 작업하는 순서

_Swagger 연결부터 붙여 넣기 · 실행 확인까지_

1. **Swagger 연결**에서 이번 화면에 필요한 API 를 골라 쌓습니다. 조회 → 변경 순서로 쌓으면 무효화 · 캐시 갱신 대상이 자동으로 맞춰집니다.
2. **API 연동**에서 API 마다 ⑤ 키 방식(계층형 권장) · staleTime · 무한 스크롤 · 캐시 직접 갱신을 고르고 **출력** 으로 다시 쌓습니다.
3. 출력 패널에서 팀 레벨(L3 / L4) 탭을 고르고, **경고**가 있으면 먼저 해결합니다 (키 · 타입 · 캐시 갱신 대상).
4. **API 테스트**(실행 테스트)에서 목 서버 · 실제 서버로 실행해 요청 주소 · 응답 · 타입이 맞는지 확인하고, **실사용 화면** 탭에서 훅을 쓰는 화면(Tailwind · sharedUI)을 그려 보고 코드를 가져옵니다.
5. **모두 저장** 또는 복사로 프로젝트에 붙이고, 이 가이드의 "화면에서 쓰기" 예제처럼 컴포넌트에서 훅을 씁니다.

> 💡 입력 화면의 각 항목 설명과 화면 이미지는 **사용 설명서**(헤더의 "설명서")에 있습니다.
