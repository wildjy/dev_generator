import type { GenerateResult, Level, LevelInfo, OutputFile } from '../../framework/types';
import { assembleApi, groupByDomain, type TypeSource } from './genApi';
import { assembleQuery } from './genQuery';
import { declaredGuardNames, declaredTypeNames, genTypes } from './genTypes';
import type { ApiInput, ApiSettings } from './model';
import { emptyParam } from './model';
import { camelCase } from './naming';
import { buildSpec, type Spec } from './spec';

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

/* ───────────────────────────── 타입 쌓기 ───────────────────────────── */

interface TypeChunk {
  name: string;
  code: string;
}
interface TypeSection {
  header: string;
  chunks: TypeChunk[];
}

const EMPTY_TYPES = 'export {};';

/** 타입 파일 텍스트 → 섹션(// ── 제목) · 선언 단위로 분해 */
function parseTypes(code: string): TypeSection[] {
  const sections: TypeSection[] = [];
  for (const raw of code.trimEnd().split('\n\n')) {
    let text = raw;
    if (text.startsWith('// ── ')) {
      const nl = text.indexOf('\n');
      sections.push({ header: text.slice(0, nl), chunks: [] });
      text = text.slice(nl + 1);
    }
    if (!sections.length) sections.push({ header: '', chunks: [] });
    const m = /^(?:export )?(?:interface|type|const|function) ([A-Za-z_$][\w$]*)/m.exec(text);
    sections[sections.length - 1].chunks.push({ name: m ? m[1] : '', code: text });
  }
  return sections;
}

const printTypes = (sections: TypeSection[]) =>
  sections
    .filter((s) => s.chunks.length)
    .map((s) => [s.header, s.chunks.map((c) => c.code).join('\n\n')].filter(Boolean).join('\n'))
    .join('\n\n');

const isEmptyTypes = (code: string) => code.trimEnd().endsWith(EMPTY_TYPES) && !/export (interface|type) /.test(code);

/**
 * 여러 API 를 한 번에 생성. 같은 도메인끼리 파일을 합친다.
 *   - types : 도메인별 한 파일에 API 별 타입이 차례로 쌓인다. 똑같은 선언은 한 번만,
 *             이름이 같은데 모양이 다르면 그 API 의 타입을 다른 이름으로 다시 만든다.
 *   - api   : 도메인 객체(xxxApi) / 엔드포인트 상수에 항목 추가
 *   - query : queryKeys · queryOptions 객체에 항목 추가 + 훅 추가
 *   - mutation : 훅 추가. 무효화 키는 함께 쌓인 조회 API 의 queryKey 방식을 따른다.
 */
export function generateApiStack(inputs: ApiInput[], settings: ApiSettings, level: Level): GenerateResult {
  const warnings: string[] = [];
  const specs: Spec[] = [];
  const typeCodes: string[] = [];
  /** 이름 → 처음 선언한 코드 (모양 비교용) */
  const registry = new Map<string, string>();

  for (const input of inputs) {
    let taken: string[] = [];
    let spec = buildSpec(input, settings, level);
    let types = genTypes(spec);
    for (let tries = 0; tries < 4; tries++) {
      const clash = parseTypes(types)
        .flatMap((sec) => sec.chunks)
        .filter((c) => c.name && c.name !== 'ApiResponse' && c.name !== 'isRecord' && registry.has(c.name) && registry.get(c.name) !== c.code)
        .map((c) => c.name);
      if (!clash.length) break;
      taken = [...new Set([...taken, ...clash])];
      spec = buildSpec(input, settings, level, taken);
      types = genTypes(spec);
    }
    if (taken.length) warnings.push(`[${spec.fnName}] 타입 이름 ${taken.join(', ')} 이(가) 먼저 쌓인 API 와 모양이 달라 다른 이름으로 만들었습니다.`);
    for (const c of parseTypes(types).flatMap((sec) => sec.chunks)) if (c.name && !registry.has(c.name)) registry.set(c.name, c.code);
    if (inputs.length > 1) warnings.push(...spec.warnings.map((w) => `[${spec.fnName}] ${w}`));
    else warnings.push(...spec.warnings);
    specs.push(spec);
    typeCodes.push(types);
  }

  const groups = groupByDomain(specs.map((s, i) => ({ domain: s.domain, spec: s, types: typeCodes[i] })));
  const multiDomain = groups.length > 1;
  const typeFiles: { domain: string; code: string; from: string; typeNames: string[]; guardNames: string[] }[] = [];

  for (const g of groups) {
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const item of g) {
      if (isEmptyTypes(item.types)) continue;
      const sections = parseTypes(item.types).map((sec) => ({
        header: sec.header,
        chunks: sec.chunks.filter((c) => {
          if (!c.name) return true;
          if (seen.has(c.name)) return false; // 같은 파일에 이미 있는 선언
          seen.add(c.name);
          return true;
        }),
      }));
      const text = printTypes(sections);
      if (text.trim()) merged.push(text);
    }
    const code = merged.length
      ? `${merged.join('\n\n')}\n`
      : `// 이 API 는 별도로 선언할 타입이 없습니다. (응답이 원시값/void, 파라미터가 원시값)\n${EMPTY_TYPES}\n`;
    typeFiles.push({ domain: g[0].domain, code, from: g[0].spec.typesImport, typeNames: declaredTypeNames(code), guardNames: declaredGuardNames(code) });
  }

  // api 파일에서 같은 이름을 두 도메인에서 import 하지 않도록 (처음 선언한 도메인에서만)
  const owner = new Map<string, string>();
  for (const f of typeFiles) for (const n of [...f.typeNames, ...f.guardNames]) if (!owner.has(n)) owner.set(n, f.domain);
  const sources: TypeSource[] = typeFiles.map((f) => ({
    from: f.from,
    typeNames: f.typeNames.filter((n) => owner.get(n) === f.domain),
    guardNames: f.guardNames.filter((n) => owner.get(n) === f.domain),
  }));

  const files: OutputFile[] = [];
  const label = (base: string, domain: string) => (multiDomain ? `${domain}.${base}` : base);
  for (const f of typeFiles) files.push({ label: label('types.ts', f.domain), path: `model/${f.domain}.types.ts`, code: f.code });
  files.push({ label: 'api.ts', path: 'api/index.ts', code: assembleApi(specs, sources) });

  const allQueries = specs.filter((s) => !s.isMutation);
  for (const g of groups) {
    const domSpecs = g.map((x) => x.spec);
    const typeNames = typeFiles.find((f) => f.domain === g[0].domain)!.typeNames;
    for (const kind of ['queries', 'mutations'] as const) {
      const part = domSpecs.filter((s) => (kind === 'mutations') === s.isMutation);
      if (!part.length) continue;
      const q = assembleQuery(part, typeNames, allQueries);
      const ext = q.tsx ? 'tsx' : 'ts';
      files.push({ label: label(`${kind}.${ext}`, g[0].domain), path: `${q.tsx ? 'ui' : 'queries'}/${g[0].domain}.${kind}.${ext}`, code: q.code });
    }
  }

  // 함수명이 겹치면 (도메인이 달라도 훅 이름이 겹친다) 경고
  const names = specs.map((s) => s.hookName);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) warnings.push(`훅 이름이 겹칩니다: ${[...new Set(dup)].join(', ')} — 함수명을 다르게 지정하세요.`);

  return { warnings, files };
}

export function generateApi(input: ApiInput, settings: ApiSettings, level: Level): GenerateResult {
  return generateApiStack([input], settings, level);
}

/** 쌓기 목록에서 같은 API 로 보는 기준 (도메인 + 함수명) */
export const apiItemKey = (input: ApiInput) => `${camelCase(input.domain) || 'common'}.${camelCase(input.fnName) || 'callApi'}`;
export const apiItemLabel = (input: ApiInput) => `${input.method} ${camelCase(input.fnName) || 'callApi'}`;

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
