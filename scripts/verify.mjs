// 생성기 검증: 모든 예시 × 레벨(1~5) × (조회/변경) 조합의 출력 코드를
//   1) 실제 ky / @tanstack/react-query 타입으로 tsc 컴파일하고
//   2) 실제로 실행해 목 서버로 요청을 보내 본다 (scripts/verify-runtime.mjs)
//   npm run verify            → 컴파일 + 실행 검증
//   npm run verify -- --print → 생성된 코드도 출력
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out');
// 자기 결과만 비운다 — 다른 검사(form · component …)의 폴더는 두어 함께 돌릴 수 있다
rmSync(join(out, 'cases'), { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  stdin: {
    // 화면(UI) 없이 생성 규칙만 묶는다 — 슬라이스 index 는 화면까지 끌고 오므로 lib/model 파일을 직접 가리킨다
    contents: [
      "export * from './features/api-codegen/lib/generate';",
      "export { API_SAMPLES, BASIC_SAMPLES } from './features/api-codegen/model/samples';",
      "export { QUERY_PRESETS, queryPresetOf } from './features/api-codegen/model/constants';",
      "export { durationText, kyRetryNote, msOf, queryOptionNotes } from './entities/api/lib/queryOptions';",
      "export { analyzeApiUrl, changeMethod, suggestDomain } from './features/api-codegen/model/analyze';",
      "export { buildSpec, positionalArgs, argsFor, parseUrl, defaultApiInput, allowedPurposes, fixPurpose, suggestPurpose } from './entities/api';",
      "export { detectWrapper, isInputOf, readOpenApi, resolveUnwrapKey, toApiInput, uniqueFnNames, responseSchemaSuggestions } from './features/swagger-import';",
      "export { cachePlan } from './features/api-codegen/lib/query/mutations';",
      "export { exampleFileOf, usageViews } from './features/api-test/lib/usage';",
      "export { buildApiGuide, checkGuideValue, descExample, descOptions, ruleTexts } from './entities/api/lib/guide';",
      "export { resolveSpec, relativeSpec } from './shared/lib/modulePath';",
      "export { stackNeeds } from './features/api-codegen/lib/related';",
      "export { findRoute, routeRegExp } from './features/api-test/lib/mock';",
      "export { checkRequest } from './features/api-test/lib/check';",
      "export { readBody } from './features/api-test/lib/body';",
      "export { defaultValue } from './entities/api/lib/callArgs';",
      "export { validateApi } from './features/api-codegen/lib/validate';",
      "export { traceOrigin, serverMessageOf } from './features/api-test/lib/origin';",
      "export { withTestValues } from './features/form-codegen/model/testValues';",
      "export { queryParts } from './pages/api-test/lib/format';",
      "export { joinExpr, textOf, wrapperKeyOf, listOf, totalOf, rowsOf } from './entities/api/lib/respView';",
    ].join('\n'),
    resolveDir: join(root, 'src'),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: join(out, 'gen.mjs'),
  logLevel: 'error',
});
const { QUERY_PRESETS, queryPresetOf, durationText, msOf, kyRetryNote, queryOptionNotes, exampleFileOf, checkRequest, readBody, defaultValue, validateApi, isInputOf, allowedPurposes, changeMethod, fixPurpose, suggestPurpose, buildApiGuide, checkGuideValue, descExample, descOptions, ruleTexts, usageViews, cachePlan, generateApi, generateApiStack, API_SAMPLES, BASIC_SAMPLES, buildSpec, positionalArgs, argsFor, parseUrl, analyzeApiUrl, suggestDomain, defaultApiInput, readOpenApi, toApiInput, uniqueFnNames, responseSchemaSuggestions, resolveSpec, relativeSpec, stackNeeds, findRoute, routeRegExp, traceOrigin, serverMessageOf, withTestValues, joinExpr, textOf, wrapperKeyOf, listOf, totalOf, rowsOf, detectWrapper, resolveUnwrapKey, queryParts } = await import(pathToFileURL(join(out, 'gen.mjs')).href);

const settings = {
  apiClientImport: "import apiClient from '@/shared/api';",
  apiClientCall: 'apiClient()',
  typesImportPath: '../model/{domain}.types',
  apiImportPath: '../api',
  stripPrefix: '/api/v1',
  structure: 'fsd',
};

const write = (p, c) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, c);
};
/**
 * 케이스 폴더마다 src/ 가 따로라 '@/…' 별칭을 케이스 안 파일로 풀 수 없다 — 케이스에 있는 파일을 가리키는 별칭은 상대경로로 바꿔 쓴다
 * (apiClient '@/shared/api' 처럼 케이스 밖 공통 파일은 그대로 → tsconfig paths)
 */
const localize = (file, files) => {
  const has = (p) => files.some((f) => f.path === p);
  return file.code.replace(/from '(@\/[^']+)'/g, (m, spec) => {
    const t = resolveSpec(file.path, spec, has);
    return t ? `from '${relativeSpec(file.path, t)}'` : m;
  });
};

write(
  join(out, 'cases/shared/api/index.ts'),
  "import ky, { type KyInstance } from 'ky';\nexport default function apiClient(): KyInstance {\n  return ky.create({ prefixUrl: '/' });\n}\n/** 오류 타입 설정 검사용 */\nexport class ApiError extends Error {\n  status = 0;\n}\n",
);

// 변형 케이스: 각 예시를 조회/변경 양쪽으로, keyStyle 전부
const variants = [];
for (const sample of API_SAMPLES) {
  const base = sample.input();
  variants.push({ name: sample.name, input: base });
  // 둘 다 고를 수 있는 메서드(POST)만 반전
  if (allowedPurposes(base.method).length > 1) variants.push({ name: `${sample.name} [purpose 반전]`, input: { ...base, purpose: base.purpose === 'query' ? 'mutation' : 'query' } });
  for (const keyStyle of ['factory', 'fnName', 'domainPrefix', 'paramsObject', 'static', 'hierarchical'])
    if (keyStyle !== base.keyStyle && base.method === 'GET') variants.push({ name: `${sample.name} [${keyStyle}]`, input: { ...base, keyStyle } });
}
// 엣지: 파라미터/응답 없음, text · boolean 응답, body 배열
const GET = () => BASIC_SAMPLES.find((x) => x.input().method === 'GET').input();
const json = (v) => JSON.stringify(v, null, 2);
const POST_Q = () => BASIC_SAMPLES.find((x) => { const i = x.input(); return i.method === 'POST' && i.purpose === 'query'; }).input();
variants.push({ name: '파라미터 없음 + 응답 비어있음', input: { ...GET(), url: 'GET /api/v1/categories', fnName: 'fetchCategories', params: [], responseExample: '', typeName: '', unwrapKey: '' } });
// 파일 · 이미지 응답 (Blob) — 조회(이미지 · path + query) · 변경(내보내기 파일)
variants.push({ name: '파일 · 이미지 응답 (조회)', input: { ...GET(), url: 'GET /api/v1/products/{productId}/image', fnName: 'getProductImage', params: [{ id: 'p', name: 'productId', type: 'number', in: 'path', required: true, desc: '' }, { id: 'w', name: 'width', type: 'number', in: 'query', required: false, desc: '' }], responseKind: 'blob', responseExample: '', typeName: '', unwrapKey: '' } });
variants.push({ name: '파일 · 이미지 응답 (변경)', input: { ...GET(), url: 'POST /api/v1/orders/export', method: 'POST', purpose: 'mutation', fnName: 'exportOrders', params: [], bodyExample: '{"from":"2026-01-01"}', responseKind: 'blob', responseExample: '', typeName: '', unwrapKey: '' } });
variants.push({ name: 'text 응답', input: { ...GET(), url: 'GET /api/v1/health', fnName: 'getHealth', params: [], responseExample: 'OK', typeName: '', unwrapKey: '' } });
variants.push({ name: 'boolean 응답', input: { ...GET(), url: 'GET /api/v1/products/{productId}/in-stock', fnName: 'checkInStock', params: [{ id: 'x', name: 'productId', type: 'number', in: 'path', required: true, desc: '' }], responseExample: 'true', typeName: '', unwrapKey: '', enabledBy: 'userId' } });
variants.push({ name: 'enabled 조건이 파라미터 이름과 같음 (인자 중복 없이)', input: { ...GET(), url: 'GET /api/v1/orders/{orderId}/memo', fnName: 'getOrderMemo', params: [{ id: 'm', name: 'orderId', type: 'string', in: 'path', required: true, desc: '' }], enabledBy: 'orderId', infinite: '', responseExample: '{"memo":"문 앞"}', typeName: '', unwrapKey: '' } });
// 실사용 화면이 응답 값을 빠짐없이 그리는지 (중첩 객체 · 객체 배열 안의 배열 · 원시 값 배열 · null 가능 · 목록 + 함께 온 값)
const NESTED = {
  summary: { productCount: 95, orderCount: 38277, topProducts: [{ productId: 1, productName: '모자', orderCount: 1820 }], memo: null },
  groups: [{ initial: 'ㄱ', products: [{ productName: '가방', options: [{ optionName: '검정', stockText: '재고 134 / 예약 110', tags: ['신상', '할인'] }] }] }],
  tags: ['인기', '추천'],
  extra: { level1: { level2: { level3: { level4: { value: 1 } } } } },
};
variants.push({ name: '실사용 화면: 중첩 응답 전부 표시', input: { ...GET(), url: 'GET /api/v1/products/summary', fnName: 'getProductSummary', params: [], responseExample: JSON.stringify(NESTED), typeName: '', unwrapKey: '' } });
variants.push({ name: '실사용 화면: 목록 + 함께 온 값 + 중첩 행', input: { ...GET(), url: 'GET /api/v1/orders', fnName: 'fetchOrders', params: [], responseExample: JSON.stringify({ items: [{ orderId: 1, lines: [{ productName: '모자', qty: 2 }], memo: null }], totalCount: 1, page: 1, notice: '안내' }), typeName: '', unwrapKey: '' } });
variants.push({ name: 'POST body 배열 + path', input: { ...POST_Q(), url: 'POST /api/v1/carts/{cartId}/items', fnName: 'addCartItems', purpose: 'mutation', params: [{ id: 'z', name: 'cartId', type: 'string', in: 'path', required: true, desc: '' }], bodyExample: '[{"productId":1,"option":null},{"productId":2}]', responseExample: '{"added":2}' } });

// 무한 스크롤: 응답 모양별 자동 판단식 · 직접 입력 · 문자열 페이지 · 페이지 파라미터뿐인 API
{
  const list = GET();
  const pageOf = (data) => json(data);
  const item = { id: 1, name: '상품' };
  const inf = (name, patch) => variants.push({ name: `무한 스크롤: ${name}`, input: { ...list, unwrapKey: '', ...patch } });
  inf('hasNext 필드', { responseExample: pageOf({ items: [item], hasNext: true }) });
  inf('last 필드 (Spring Page)', { responseExample: pageOf({ content: [item], last: false, number: 0 }), infiniteStart: '0' });
  inf('totalPages · 0부터', { responseExample: pageOf({ items: [item], totalPages: 3 }), infiniteStart: '0', keyStyle: 'hierarchical' });
  inf('응답이 배열', { responseExample: pageOf([item]), keyStyle: 'fnName' });
  inf('판단식 직접 입력', { responseExample: pageOf({ items: [item], totalCount: 10 }), infiniteNext: 'lastPageParam < 3 ? lastPageParam + 1 : undefined', keyStyle: 'domainPrefix' });
  inf('판단 불가 (경고)', { responseExample: pageOf({ ok: true }) });
  inf('문자열 페이지 · enabledBy', { params: list.params.map((p) => (p.name === 'page' ? { ...p, type: 'string' } : p)), enabledBy: 'userId', responseExample: pageOf({ items: [item], hasNext: false }) });
  inf('페이지 파라미터뿐', { url: 'GET /api/v1/notices?page=1', fnName: 'fetchNotices', params: [{ id: 'n', name: 'page', type: 'number', in: 'query', required: true, desc: '' }], responseExample: pageOf({ items: [item], hasNext: true }), keyStyle: 'static' });
  inf('커서 · 필수 → 선택', { url: 'GET /api/v1/feeds?after={after}', fnName: 'getFeeds', infinite: 'cursor', infiniteParam: 'after', params: [{ id: 'a', name: 'after', type: 'number', in: 'query', required: true, desc: '' }], responseExample: pageOf({ items: [item], nextCursor: 77 }), keyStyle: 'hierarchical' });
}

// 조회 옵션: 조회 성격(조합)마다 · 참/거짓 조건 · 이전 데이터 유지 켬/끔 · 이유 주석 · 직접 적은 식 — 상세(경로) · 무한 스크롤 목록 · 파라미터 없음 · POST 조회
{
  const detail = { ...GET(), url: 'GET /api/v1/reports/{reportId}', fnName: 'getReport', params: [{ id: 'r', name: 'reportId', type: 'number', in: 'path', required: true, desc: '' }], responseExample: '{"id":1,"title":"보고서"}', typeName: '', unwrapKey: '', infinite: '' };
  const add = (name, input) => variants.push({ name: `조회 옵션: ${name}`, input });
  for (const p of QUERY_PRESETS) {
    add(`${p.label} · 상세`, { ...detail, ...p.set, queryNote: '응답할 때마다 열람 횟수가 1 늘어남' });
    add(`${p.label} · 무한 스크롤 · 유지`, { ...GET(), ...p.set, infinite: 'page', keepPrevious: 'on', enabledBy: 'isOpen', enabledByType: 'boolean' });
  }
  add('파라미터 없음 · 유지 켬(쓸 곳 없음)', { ...detail, url: 'GET /api/v1/reports', fnName: 'getReports', params: [], keepPrevious: 'on', gcTime: '1_000 * 90', refetchInterval: '1500', retry: '5' });
  add('유지 끔 · 참/거짓 조건', { ...detail, keepPrevious: 'off', enabledBy: 'isOpen', enabledByType: 'boolean', refetchOnWindowFocus: 'true' });
  add('POST 조회 · 유지', { ...POST_Q(), ...QUERY_PRESETS[1].set, keepPrevious: 'on' });
}

// curl 입력: 같은 쿼리 키 반복(배열) · 선택 쿼리 · -d 본문. 파라미터는 화면의 "URL 분석"처럼 parseUrl 결과로 채운다
const CURL_GET = `curl -X 'GET' \\
  'https://api.example.com/api/v1/reports/distribution?majorId=76101641&years=2026&years=2025&years=2024&areaCode=1&tags=a&tags=b' \\
  -H 'accept: application/json'`;
const CURL_POST = `curl -X POST "https://api.example.com/api/v1/carts/%7BcartId%7D/coupons" -H "Content-Type: application/json" -d '{"code":"WELCOME","amount":3000}'`;
const parseCases = [];
const fromCurl = (curl, optional = []) => {
  const p = parseUrl(curl);
  const params = [
    ...p.pathParams.map((name) => ({ id: name, name, type: 'string', in: 'path', required: true, desc: '' })),
    ...p.queryParams.map((q) => ({ id: q.name, name: q.name, type: q.type, in: 'query', required: !optional.includes(q.name), desc: '' })),
  ];
  return { p, params };
};
{
  const { p, params } = fromCurl(CURL_GET, ['areaCode', 'tags']);
  parseCases.push(['curl GET 메서드', p.method, 'GET']);
  parseCases.push(['curl GET 경로', p.path, '/api/v1/reports/distribution']);
  parseCases.push(['curl GET 쿼리 타입', p.queryParams.map((q) => `${q.name}:${q.type}`).join(' '), 'majorId:number years:number[] areaCode:number tags:string[]']);
  parseCases.push(['curl GET 정리된 주소', p.normalized, 'GET https://api.example.com/api/v1/reports/distribution?majorId=76101641&years=2026&years=2025&years=2024&areaCode=1&tags=a&tags=b']);
  variants.push({ name: 'curl GET 배열 쿼리 (raw curl 입력)', input: { ...GET(), url: CURL_GET, fnName: 'getDistribution', params, keyStyle: 'fnName', enabledBy: '' } });
  variants.push({ name: 'curl GET 배열 쿼리 [paramsObject]', input: { ...GET(), url: p.normalized, fnName: 'getDistribution', params, keyStyle: 'paramsObject', enabledBy: '' } });
  const req = params.map((r) => ({ ...r, required: true }));
  variants.push({ name: '배열 쿼리 모두 필수', input: { ...GET(), url: p.normalized, fnName: 'getDistribution', params: req, enabledBy: '' } });
}
{
  const { p, params } = fromCurl(CURL_POST);
  parseCases.push(['curl POST 메서드', p.method, 'POST']);
  parseCases.push(['curl POST 경로 파라미터', p.pathParams.join(','), 'cartId']);
  parseCases.push(['curl POST 본문', p.body, '{"code":"WELCOME","amount":3000}']);
  variants.push({ name: 'curl POST -d 본문', input: { ...POST_Q(), url: CURL_POST, fnName: 'applyCoupon', purpose: 'mutation', params, bodyExample: p.body, responseExample: '{"discount":3000}', invalidateKeys: '' } });
}
// 그 밖의 주소 형태
parseCases.push(['줄바꿈 이어쓰기 없는 curl', parseUrl("curl 'https://h/api/v1/x?id=1'").queryParams.map((q) => q.type).join(), 'number']);
parseCases.push(['curl --request=', parseUrl('curl --request=DELETE https://h/api/v1/x/{id}').method, 'DELETE']);
parseCases.push(['curl -d 만 있으면 POST', parseUrl("curl https://h/api/v1/x --data-raw '{\"a\":1}'").method, 'POST']);
parseCases.push(['{x} 형태 쿼리', parseUrl('GET /api/v1/x?ids={ids}&ids={ids}&q={q}').queryParams.map((q) => `${q.name}:${q.type}`).join(' '), 'ids:string[] q:string']);
parseCases.push(['ids[] 형태', parseUrl('GET /api/v1/x?ids[]=1&ids[]=2').queryParams.map((q) => `${q.name}:${q.type}`).join(' '), 'ids:number[]']);
parseCases.push(['콜론 경로 파라미터', parseUrl('GET /api/v1/x/:id').pathParams.join(), 'id']);
// "URL 분석" 규칙 (analyze.ts)
{
  const a1 = analyzeApiUrl(defaultApiInput(), 'GET /api/v1/shops/{shopId}/products?page=1&tags=a');
  parseCases.push(['분석: 새 행', a1.report.added.map((x) => `${x.in}:${x.name}:${x.type}`).join(' '), 'path:shopId:string query:page:number query:tags:string']);
  parseCases.push(['분석: 함수명 · 도메인 제안', `${a1.next.fnName} ${a1.next.domain}`, 'fetchProducts shops']);
  // 주소를 바꿔 다시 분석: 자동 이름은 따라가고, 반복 키는 배열로, 빠진 행은 stale 로 보고만
  const a2 = analyzeApiUrl(a1.next, 'GET /api/v1/orders?tags=a&tags=b&status=paid');
  parseCases.push(['분석: 다시 분석 시 자동 이름 갱신', `${a2.next.fnName} ${a2.next.domain}`, 'fetchOrders orders']);
  parseCases.push(['분석: 단일 → 배열', a2.report.typeChanged.map((c) => `${c.name}:${c.from}>${c.to}`).join(), 'tags:string>string[]']);
  parseCases.push(['분석: 주소에 없는 행 보고', a2.report.stale.map((s) => s.name).join(), 'shopId,page']);
  parseCases.push(['분석: 행은 지우지 않음', a2.next.params.map((r) => r.name).join(), 'shopId,page,tags,status']);
  // 주소 칸을 먼저 고친 뒤 분석 (화면 흐름): 이전 주소를 따로 넘긴다
  const a2b = analyzeApiUrl({ ...a1.next, url: 'GET /api/v1/orders' }, 'GET /api/v1/orders', '', [a1.next.url, 'GET /api/v1/orders']);
  parseCases.push(['분석: 주소 고친 뒤 분석해도 이름 갱신', `${a2b.next.fnName} ${a2b.next.domain}`, 'fetchOrders orders']);
  // 사용자가 고친 이름은 유지
  const a3 = analyzeApiUrl({ ...a1.next, fnName: 'fetchShopItems', domain: 'shop' }, 'GET /api/v1/orders');
  parseCases.push(['분석: 사용자가 고친 이름 유지', `${a3.next.fnName} ${a3.next.domain}`, 'fetchShopItems shop']);
  // query 로 있던 행이 경로에 나오면 path 로
  const a4 = analyzeApiUrl({ ...defaultApiInput(), params: [{ id: 'x', name: 'id', type: 'number', in: 'query', required: false, desc: '' }] }, 'DELETE /api/v1/items/{id}');
  parseCases.push(['분석: query → path 이동', `${a4.report.movedToPath.join()} ${a4.next.params[0].in} ${a4.next.params[0].required} ${a4.next.purpose}`, 'id path true mutation']);
  parseCases.push(['분석: curl 본문 채움', String(analyzeApiUrl(defaultApiInput(), CURL_POST).report.bodyFilled), 'true']);
  // 조회 함수명: fetch + 바로 앞 조각 + 마지막 조각
  const N = (url, exp, prefix = '', base = {}) => parseCases.push([`함수명 제안: ${url}`, analyzeApiUrl({ ...defaultApiInput(), ...base }, url, prefix).next.fnName, exp]);
  N('GET /shop/api/order/order-report/distribution?orderId={orderId}&page={page}', 'fetchOrderReportDistribution', '/shop/api');
  N('GET /shop/notices', 'fetchNotices', '/shop');
  N('GET /api/v1/notices', 'fetchNotices');
  N('GET /api/v1/products/{productId}/reviews', 'fetchReviews');
  N('GET /api/v1/products/product-categories', 'fetchProductCategories');
  N('GET /api/v1/orders/getSummary', 'fetchOrdersSummary');
  N('GET /api/v1/orders/get', 'fetchOrders');
  N('GET /api/v1/{id}', 'fetchData');
  N('POST /api/v1/products/search', 'fetchProductsSearch');
  N('POST /api/v1/orders', 'saveOrders');
  N('DELETE /api/v1/orders/{id}', 'deleteOrders');
  // 예전 버전이 만든 get… 이름은 자동 이름으로 알아보고, 직접 고친 이름은 그대로
  N('GET /api/v1/orders', 'fetchOrders', '', { fnName: 'getNotices', url: 'GET /api/v1/notices' });
  N('GET /api/v1/orders', 'loadNotices', '', { fnName: 'loadNotices', url: 'GET /api/v1/notices' });
  // Swagger operationId
  for (const [id, exp] of [['ProductController_getList', 'fetchList'], ['ProductController_get', 'fetchProducts'], ['listProducts', 'listProducts']]) {
    const d = readOpenApi({ openapi: '3.0.1', info: { title: 't', version: '1' }, paths: { '/products': { get: { operationId: id, responses: { 200: { description: 'ok' } } } } } });
    parseCases.push([`Swagger 함수명: ${id}`, toApiInput(d, d.ops[0]).input.fnName, exp]);
  }
  // createQueryKeys: 항목 이름 · 겹침 · 인자 없음 · 무한 스크롤 · 무효화
  const K = (list, level) => generateApiStack(list.map(([url, o = {}]) => { const n = analyzeApiUrl(defaultApiInput(), url).next; return { ...n, domain: 'shop', responseExample: '{"items":[{"id":1}],"hasNext":true}', ...o }; }), settings, level).files.filter((f) => /queries|mutations/.test(f.path)).map((f) => f.code).join('\n');
  const two = [['GET /api/v1/order-report/distribution?orderId=1&page=1'], ['GET /api/v1/sales-report/distribution?page=1', { infinite: 'page' }], ['GET /api/v1/me'], ['PUT /api/v1/me', { fnName: 'updateMe', invalidateKeys: 'fetchSalesReportDistribution, fetchMe', bodyExample: '{"name":"a"}' }]];
  const C = (name, level, list, want, not = []) => { const code = K(list, level); parseCases.push([`createQueryKeys L${level}: ${name}`, [...want.filter((x) => !code.includes(x)).map((x) => `없음 ${x}`), ...not.filter((x) => code.includes(x)).map((x) => `있음 ${x}`)].join(' / '), '']); };
  C('위치 인자', 3, two, ["import { createQueryKeys } from '@lukemorales/query-key-factory';", "export const shopQueries = createQueryKeys('shop', {", '  distribution: (orderId: number, page: number) => [orderId, page],', '  salesReportDistribution: (page: number) => [page],', '  me: null,', 'queryKey: shopQueries.distribution(orderId, page).queryKey', 'queryKey: shopQueries.me.queryKey', "[...shopQueries.salesReportDistribution._def, 'infinite']", "['shop', 'salesReportDistribution']", "['shop', 'me']"], ['const queryKeys = {']);
  for (const l of [4, 5]) C('객체 인자', l, two, ['  distribution: (params: FetchOrderReportDistributionParams) => [params],', 'export const shopOptions = {', "ReturnType<typeof shopQueries.distribution>['queryKey']", 'typeof shopQueries.me.queryKey'], ['shopKeys']);
  C('예전 방식과 섞임', 4, [two[0], [two[1][0], { keyStyle: 'fnName' }]], ['export const shopQueries = createQueryKeys', 'export const shopKeys = {', 'export const shopOptions = {'], ['export const shopQueries = {']);
  C('패키지 없는 방식', 4, [[two[0][0], { keyStyle: 'fnName' }]], ['export const shopQueries = {'], ['query-key-factory']);
  C('키 객체 없는 레벨은 배열로', 2, [two[0]], ["queryKey: ['shop', 'orderReportDistribution', orderId, page]"], ['query-key-factory']);
  C('함께 쌓지 않은 조회', 3, [['DELETE /api/v1/orders/{id}', { invalidateKeys: 'fetchOrders, fetchProduct' }]], ["invalidateQueries({ queryKey: ['shop'] }); // fetchOrders · fetchProduct: 함께 쌓지 않아"]);
  parseCases.push(['도메인 제안: prefix 제거', suggestDomain('/shop/api/v2/carts/{id}', '/shop'), 'carts']);
}
// allOf 에 제약만 적은 조각이 섞인 본문 · 응답 (본문이 {} 로 비던 문제)
{
  const Base = { type: 'object', properties: { title: { type: 'string', example: '제목' }, userId: { type: 'integer', example: 5 } } };
  const ref = { $ref: '#/components/schemas/Base' };
  const conv = (schema, v2) => {
    const op = v2
      ? { operationId: 'addPost', parameters: [{ in: 'body', name: 'body', schema: JSON.parse(JSON.stringify(schema).replaceAll('#/components/schemas/', '#/definitions/')) }], responses: { 200: { description: 'ok' } } }
      : { operationId: 'addPost', requestBody: { content: { 'application/json': { schema } } }, responses: { 200: { description: 'ok' } } };
    const doc = readOpenApi({ ...(v2 ? { swagger: '2.0', definitions: { Base } } : { openapi: '3.0.3', components: { schemas: { Base, Req: { required: ['title'] } } } }), info: { title: 't', version: '1' }, paths: { '/posts/add': { post: op } } });
    const f = toApiInput(doc, doc.ops[0]).input.schema.body?.shape;
    return f?.kind === 'object' ? f.fields.map((x) => x.key + (x.optional ? '?' : '')).join() : f?.kind;
  };
  const A = (name, schema, exp) => { for (const v2 of [false, true]) parseCases.push([`allOf ${v2 ? '2.0' : '3.x'}: ${name}`, conv(schema, v2), exp]); };
  A('$ref + required', { allOf: [ref, { required: ['userId'] }] }, 'title?,userId');
  A('required 가 먼저', { allOf: [{ required: ['userId'] }, ref] }, 'title?,userId');
  A('type: object + required', { allOf: [ref, { type: 'object', required: ['title', 'userId'] }] }, 'title,userId');
  A('설명만 있는 조각', { allOf: [ref, { description: '안내' }] }, 'title?,userId?');
  A('다른 조각의 필드를 필수로', { allOf: [ref, { type: 'object', properties: { memo: { type: 'string' } }, required: ['memo', 'title'] }] }, 'title,userId?,memo');
  A('배열 항목 안', { type: 'object', properties: { rows: { type: 'array', items: { allOf: [ref, { required: ['title'] }] } } } }, 'rows?');
  A('제약뿐이면 구조 모름', { allOf: [{ required: ['a'] }] }, 'unknown');
  parseCases.push(['allOf 3.x: 제약이 $ref', conv({ allOf: [ref, { $ref: '#/components/schemas/Req' }] }), 'title,userId?']);
}
// 오류가 난 곳 — 코드 · 보낸 값 · 서버 · 연결 (features/api-test/lib/origin.ts)
{
  const row = (name, type, required, extra = {}) => ({ name, in: 'query', type, required, desc: '', ...extra });
  const mk = (method, url, params, extra = {}) => { const input = { ...defaultApiInput(), method, url: `${method} ${url}`, purpose: method === 'GET' ? 'query' : 'mutation', params, responseExample: '{"id":1}', ...extra }; return [input, buildSpec(input, settings, 2)]; };
  const get = mk('GET', '/api/v1/orders/{id}?status={status}', [row('id', 'number', true, { in: 'path' }), row('status', 'string', true, { enum: ['ready', 'done'] })]);
  const post = mk('POST', '/api/v1/orders', [row('title', 'string', true, { in: 'body' }), row('count', 'number', true, { in: 'body' })], { bodyExample: '{"title":"a","count":1}' });
  const G = 'https://example.com/api/v1/orders/1?status=ready';
  const T = (name, [input, spec], err, ex, exp) => {
    const r = traceOrigin({ name: 'Error', message: '', category: 'http', ...err }, ex && { method: spec.method, url: G, reqHeaders: [], reqBody: null, ms: 1, ...ex }, input, spec);
    parseCases.push([`오류가 난 곳: ${name}`, `${r.origin}|${r.issues ? r.issues.map((x) => x.field).join() || '맞음' : '-'}`, exp]);
  };
  for (const [st, o] of [[302, 'request'], [400, 'request'], [401, 'request'], [403, 'request'], [404, 'request'], [405, 'request'], [409, 'request'], [422, 'request'], [408, 'server'], [429, 'server'], [500, 'server'], [503, 'server']]) T(`HTTP ${st}`, get, {}, { status: st }, `${o}|맞음`);
  T('500 + 경로 값이 숫자가 아님', get, {}, { status: 500, url: G.replace('/1?', '/abc?') }, 'server|id');
  T('400 + 경로에 undefined', get, {}, { status: 400, url: G.replace('/1?', '/undefined?') }, 'request|id');
  T('400 + 선택지에 없는 쿼리', get, {}, { status: 400, url: G.replace('ready', 'x') }, 'request|status');
  T('400 + 필수 쿼리 없음', get, {}, { status: 400, url: G.split('?')[0] }, 'request|status');
  T('400 + 본문 필수 · 형식', post, {}, { status: 400, url: 'https://example.com/api/v1/orders', reqBody: '{"count":"x"}' }, 'request|title,count');
  T('500 + 본문이 문서와 맞음', post, {}, { status: 500, url: 'https://example.com/api/v1/orders', reqBody: '{"title":"a","count":1}' }, 'server|맞음');
  T('요청 전에 멈춤', get, { name: 'TypeError', category: 'code' }, undefined, 'code|-');
  T('서버 주소가 틀림', get, { name: 'TypeError', message: 'Invalid URL', category: 'code' }, undefined, 'request|-');
  T('연결 실패', get, { name: 'TypeError', category: 'network' }, { failed: 'x' }, 'connection|-');
  T('게이트 토큰 만료', get, { name: 'TypeError', message: '게이트: 토큰이 맞지 않습니다', category: 'network' }, { failed: 'x' }, 'connection|-');
  T('시간 초과', get, { name: 'TimeoutError', category: 'timeout' }, { failed: 'x' }, 'connection|-');
  T('200 + JSON 아님', get, { name: 'SyntaxError', category: 'parse' }, { status: 200 }, 'server|맞음');
  T('200 + 받은 값을 읽다 멈춤', get, { name: 'TypeError', category: 'code' }, { status: 200 }, 'code|맞음');
  const M = (name, body, exp) => parseCases.push([`서버 메시지: ${name}`, serverMessageOf(body), exp]);
  M('message', '{"code":1,"message":"없음"}', '없음');
  M('중첩 error.message', '{"error":{"message":"중첩"}}', '중첩');
  M('message 배열', '{"statusCode":400,"message":["a","b"]}', 'a / b');
  M('message 가 비면 다음 키', '{"message":"","detail":"상세"}', '상세');
  M('글자 본문', 'fail', 'fail');
  M('HTML', '<html></html>', undefined);
  M('빈 본문', '', undefined);
}
// 메서드 ↔ 용도 규칙 (entities/api/lib/purpose.ts)
{
  const P = (name, got, exp) => parseCases.push([`용도: ${name}`, got, exp]);
  const api = (patch) => ({ ...defaultApiInput(), ...patch });
  P('메서드별 선택지', ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => allowedPurposes(m).join('+')).join(' '), 'query query+mutation mutation mutation mutation');
  for (const [m, exp] of [['GET', 'query'], ['PUT', 'mutation'], ['PATCH', 'mutation'], ['DELETE', 'mutation']])
    for (const purpose of ['query', 'mutation']) {
      P(`저장된 ${m} + ${purpose}`, fixPurpose(api({ method: m, purpose })).purpose, exp);
      P(`생성 ${m} + ${purpose}`, String(buildSpec(api({ url: `${m} /api/v1/products/{id}`, method: m, purpose, fnName: 'callProduct' }), settings, 3).isMutation), String(exp === 'mutation'));
    }
  P('저장된 POST 는 그대로', ['query', 'mutation'].map((purpose) => fixPurpose(api({ method: 'POST', purpose })).purpose).join(), 'query,mutation');
  // POST 제안: 주소 · 함수명 · 설명 (단서가 없으면 변경)
  for (const [path, exp] of [['/orders', 'mutation'], ['', 'mutation'], ['/products/search', 'query'], ['/products/search/{type}', 'query'], ['/orders/list', 'query'], ['/selectOrderList.do', 'query'], ['/orders/saveList.do', 'mutation'], ['/wishlist', 'mutation'], ['/wish-list', 'mutation'], ['/research', 'mutation'], ['/search-history', 'query']])
    P(`POST 주소 ${path || '(없음)'}`, suggestPurpose('POST', { path }), exp);
  for (const [fnName, exp] of [['searchProducts', 'query'], ['fetchMyOrders', 'query'], ['createUsersWithListInput', 'mutation'], ['saveSearchHistory', 'mutation'], ['login', 'mutation']])
    P(`POST 함수명 ${fnName}`, suggestPurpose('POST', { path: '/x', fnName }), exp);
  for (const [description, exp] of [['상품 검색 (조회)', 'query'], ['변경 이력 조회', 'query'], ['등록일 기준 목록', 'query'], ['상품 목록 조회, 등록일순', 'query'], ['검색어 저장', 'mutation'], ['주문 등록 (목록에서)', 'mutation'], ['Finds products', 'query'], ['Creates list of users', 'mutation']])
    P(`POST 설명 ${description}`, suggestPurpose('POST', { path: '/x', description }), exp);
  for (const s of API_SAMPLES.map((x) => x.input())) P(`예시 ${s.fnName}`, suggestPurpose(s.method, { path: parseUrl(s.url).path, fnName: s.fnName, description: s.description }), s.purpose);
  // ② 메서드 칩
  const fetchOrders = analyzeApiUrl(defaultApiInput(), 'GET /api/v1/orders').next;
  P('GET → POST 누르면 변경', changeMethod(fetchOrders, 'POST').purpose, 'mutation');
  P('GET → POST 검색 주소면 조회', changeMethod(api({ url: '/api/v1/products/search' }), 'POST').purpose, 'query');
  P('POST 다시 눌러도 고른 용도 유지', changeMethod(api({ url: '/api/v1/orders', method: 'POST', purpose: 'query' }), 'POST').purpose, 'query');
  P('POST 조회 → PUT → GET', ['PUT', 'GET'].map((m) => changeMethod(api({ method: 'POST', purpose: 'query' }), m).purpose).join(), 'mutation,query');
  // "URL 분석"
  const post = analyzeApiUrl(defaultApiInput(), 'POST /api/v1/orders');
  P('분석: 새 POST', `${post.next.purpose} ${post.next.fnName} ${post.report.purpose?.to}`, 'mutation saveOrders mutation');
  P('분석: POST 검색', analyzeApiUrl(defaultApiInput(), 'POST /api/v1/products/search').next.purpose, 'query');
  P('분석: 같은 주소는 고른 용도 유지', analyzeApiUrl({ ...post.next, purpose: 'query' }, post.next.url).next.purpose, 'query');
  P('분석: 빈 주소에서 고른 조회용 유지', analyzeApiUrl(api({ method: 'POST', purpose: 'query' }), 'POST /api/v1/orders', '', ['', '']).next.purpose, 'query');
  P('분석: 다른 주소면 이전 설명 · 이름을 단서로 쓰지 않음', analyzeApiUrl(api({ url: 'GET /api/v1/products', fnName: 'searchProducts', description: '상품 목록 조회' }), 'POST /api/v1/orders').next.purpose, 'mutation');
  const s1 = analyzeApiUrl(defaultApiInput(), 'POST /api/v1/products/search').next;
  P('분석: 주소 칸을 고친 뒤 (검색 → 생성)', analyzeApiUrl({ ...s1, url: 'POST /api/v1/orders' }, 'POST /api/v1/orders', '', [s1.url, 'POST /api/v1/orders']).next.purpose, 'mutation');
  P('분석: PUT 주소', analyzeApiUrl(api({ purpose: 'query' }), 'PUT /api/v1/products/{id}').next.purpose, 'mutation');
  P('분석: 메서드 칩을 바꾼 뒤 자동 이름 갱신', analyzeApiUrl(changeMethod(fetchOrders, 'POST'), fetchOrders.url.replace('GET', 'POST')).next.fnName, 'saveOrders');
  // Swagger 변환 (3.x · 2.0 모두 같은 규칙)
  for (const ver of [{ openapi: '3.0.1' }, { swagger: '2.0' }])
    for (const [path, method, operationId, summary, exp] of [['/orders', 'post', 'OrderController_create', '주문 등록', 'mutation'], ['/users', 'post', 'createUsersWithListInput', 'Creates list of users', 'mutation'], ['/orders/search', 'post', undefined, '', 'query'], ['/orders/{id}', 'put', 'searchOrder', '주문 조회', 'mutation']]) {
      const doc = readOpenApi({ ...ver, info: { title: 't', version: '1' }, paths: { [path]: { [method]: { operationId, summary, responses: { 200: { description: 'ok' } } } } } });
      P(`Swagger ${Object.values(ver)[0]} ${method} ${path}`, toApiInput(doc, doc.ops[0]).input.purpose, exp);
    }
}
{
  const Q = (name, got, exp) => parseCases.push([`조회 옵션: ${name}`, String(got), String(exp)]);
  const v = (patch) => ({ ...defaultApiInput(), ...patch });
  for (const p of QUERY_PRESETS) Q(`조합 다시 찾기 ${p.label}`, queryPresetOf(v(p.set))?.value, p.value);
  Q('직접 고른 조합', queryPresetOf(v({ staleTime: '1' })), undefined);
  const old = v({}); for (const k of ['gcTime', 'refetchInterval', 'retry', 'keepPrevious', 'queryNote', 'enabledByType']) delete old[k];
  Q('예전 저장값(새 칸 없음)', queryPresetOf(old)?.value, 'plain');
  Q('예전 저장값 명세', [2, 5].map((l) => { const s = buildSpec({ ...old, url: '/x', fnName: 'getX' }, settings, l); return [s.gcTime, s.refetchInterval, s.retry, s.enabledByType, s.queryNote.length].join(); }).join('|'), ',,,string,0|,,,string,0');
  Q('ms 식', [msOf('1000 * 60'), msOf('Infinity'), msOf('1_000'), msOf('MINUTE * 5'), msOf('')].join(), '60000,Infinity,1000,,');
  Q('시간 글자', [durationText(5000), durationText(300000), durationText(86400000), durationText(1500)].join(), '5초,5분,1일,1500ms');
  Q('캐시가 먼저 지워짐 안내', [{ staleTime: 'Infinity' }, { staleTime: 'Infinity', gcTime: 'Infinity' }, { staleTime: '1000 * 60' }, { staleTime: '1000 * 60', gcTime: '0' }, { staleTime: 'X' }].map((x) => queryOptionNotes(v(x)).length).join(), '1,0,0,1,0');
  // ky 가 스스로 다시 보내는 메서드만 — 조회는 retry 를 껐을 때, 변경은 늘
  Q('ky 재시도 안내', [['GET', 'query', 'false'], ['GET', 'query', ''], ['POST', 'query', 'false'], ['PUT', 'mutation'], ['DELETE', 'mutation'], ['POST', 'mutation'], ['PATCH', 'mutation']].map(([method, purpose, retry]) => (kyRetryNote({ method, purpose, retry }).includes(method) ? 1 : 0)).join(), '1,0,0,1,1,0,0');
}
const parseFails = parseCases.filter(([, got, exp]) => got !== exp);
console.log(parseFails.length ? `   ✘ 주소 해석 ${parseCases.length}개 중 ${parseFails.length}개 실패` : `   ✔ 주소 해석 ${parseCases.length}개 모두 통과 (curl · 배열 쿼리 · URL 분석)`);
for (const [name, got, exp] of parseFails) console.log(`     - ${name}: ${got} (기대 ${exp})`);
if (parseFails.length) process.exitCode = 1;

// 쌓기: 여러 API 를 한 번에 (도메인 2개 · 조회+변경 · 타입 이름 충돌 · 같은 타입 공유)
const all = BASIC_SAMPLES.map((x) => x.input());
/** 필수 예시 — 함수명으로 찾는다 */
const ess = (fn) => API_SAMPLES.map((x) => x.input()).find((i) => i.fnName === fn);
const fetchOrder = { ...ess('fetchOrderItems'), url: 'GET /api/v1/orders/{orderId}', fnName: 'fetchOrder', description: '주문 상세', enabledBy: '', typeName: 'OrderDetail', responseExample: ess('updateOrderStatus').responseExample.replace('CANCELED', 'PAID') };
/** 래퍼 키가 서로 다른 API — 키마다 공통 래퍼 타입이 따로 나와야 한다 (L4+) */
const wrapped = (key, fnName, over = {}) => ({ ...all[1], fnName, url: `GET /api/v1/${fnName}/{productId}`, typeName: '', unwrapKey: key, responseExample: JSON.stringify({ code: 'OK', [key]: { id: 1, name: '가' } }), ...over });
const WRAPS = [
  wrapped('data', 'getAlpha'),
  wrapped('result', 'getBeta'),
  wrapped('result', 'getGamma', { domain: 'order' }),
  wrapped('result-data', 'getDelta', { domain: 'order' }),
  wrapped('응답', 'getEpsilon'),
  // 공통 래퍼와 같은 이름을 쓰는 응답 타입
  wrapped('data', 'getZeta', { typeName: 'ApiResultResponse' }),
  wrapped('result', 'saveEta', { method: 'PUT', url: 'PUT /api/v1/eta/{productId}', purpose: 'mutation', cacheMode: 'setData', cacheTarget: 'getBeta' }),
  wrapped('', 'getTheta', { responseExample: '{ "id": 1 }' }),
];
const stacks = [
  { name: '쌓기: 래퍼 키가 다른 API (data · result · result-data · 응답 · 없음)', inputs: WRAPS },
  { name: '쌓기: 래퍼 키가 다른 API (순서 반대)', inputs: [...WRAPS].reverse() },
  { name: '쌓기: 예시 전부', inputs: all },
  { name: '쌓기: 필수 예시 전부', inputs: API_SAMPLES.filter((x) => x.name.startsWith('필수')).map((x) => x.input()) },
  { name: '쌓기: 로그인 → 내 정보 (setData)', inputs: [ess('fetchMe'), ess('login')] },
  { name: '쌓기: 주문 목록 · 상세 · 품목 + 상태 변경 (setData + 무효화)', inputs: [ess('fetchOrders'), fetchOrder, ess('fetchOrderItems'), ess('updateOrderStatus')] },
  { name: '쌓기: 필수 + 기본 예시 전부', inputs: API_SAMPLES.map((x) => x.input()) },
  { name: '쌓기: 상품 조회 2 + 수정 (도메인 prefix 무효화)', inputs: [all[0], all[1], { ...all[4], invalidateKeys: 'fetchProducts, fetchProduct' }] },
  { name: '쌓기: 같은 응답 모양 공유', inputs: [all[1], { ...all[1], fnName: 'getProductPreview', url: 'GET /api/v1/products/{productId}/preview' }] },
  { name: '쌓기: 같은 도메인 조회 키 방식 혼합', inputs: [{ ...all[0], keyStyle: 'fnName' }, { ...all[1], keyStyle: 'domainPrefix' }, { ...all[2], keyStyle: 'paramsObject' }] },
  {
    name: '쌓기: 계층형 키 (목록 · 상세 · 리뷰 + 수정 · 삭제)',
    inputs: [{ ...all[0], keyStyle: 'hierarchical' }, { ...all[1], keyStyle: 'hierarchical' }, all[7], { ...all[4], keyStyle: 'hierarchical' }, { ...all[6], keyStyle: 'hierarchical', invalidateKeys: '' }],
  },
  {
    name: '쌓기: 응답으로 캐시 갱신 (setData)',
    inputs: [all[1], { ...all[4], responseExample: all[1].responseExample.replace('"무선 키보드"', '"무선 키보드 v2"').replace('39000', '42000'), cacheMode: 'setData', cacheTarget: 'fetchProduct', invalidateKeys: 'fetchProducts' }, all[0]],
  },
  { name: '쌓기: 낙관적 업데이트 (재고 → 상세)', inputs: [all[1], all[5]] },
  { name: '쌓기: 낙관적 업데이트 (다른 도메인 대상 · 계층형)', inputs: [{ ...all[1], keyStyle: 'hierarchical' }, { ...all[3], cacheMode: 'optimistic', cacheTarget: 'fetchProduct', invalidateKeys: '' }] },
  { name: '쌓기: 캐시 갱신 대상 없음 (TODO 주석)', inputs: [{ ...all[4], cacheMode: 'setData', cacheTarget: 'fetchProduct' }] },
  // 폴더 구조 (기본 FSD 는 위 전부) — 나머지 세 구조는 대표 쌓기로: 예시 전부 + 다른 도메인 대상 캐시 갱신(도메인 폴더 밖 import)
  ...[['domain', '도메인 폴더형'], ['layer', '레이어형'], ['flat', '평면']].flatMap(([id, label]) => [
    { name: `구조 ${label}: 필수 + 기본 예시 전부`, inputs: API_SAMPLES.map((x) => x.input()), settings: { ...settings, structure: id } },
    { name: `구조 ${label}: 래퍼 키가 다른 API`, inputs: WRAPS, settings: { ...settings, structure: id } },
    { name: `구조 ${label}: 낙관적 업데이트 (다른 도메인 대상)`, inputs: [{ ...all[1], keyStyle: 'hierarchical' }, { ...all[3], cacheMode: 'optimistic', cacheTarget: 'fetchProduct', invalidateKeys: '' }], settings: { ...settings, structure: id } },
  ]),
  { name: '설정: 오류 타입 DefaultError', inputs: all, settings: { ...settings, errorType: 'DefaultError' } },
  { name: '설정: 오류 타입 HTTPError (ky)', inputs: all, settings: { ...settings, errorType: 'HTTPError', errorImport: "import type { HTTPError } from 'ky';" } },
  { name: '설정: 오류 타입 ApiError (직접 만든 타입)', inputs: all, settings: { ...settings, errorType: 'ApiError', errorImport: "import type { ApiError } from '@/shared/api';" } },
];

// Swagger(OpenAPI) 문서 → 입력값 변환 검사
//   기본: scripts/fixtures/openapi-sample.json (예시 문서)
//   추가: node scripts/verify.mjs --openapi <문서.json> [--unwrap data]  → 그 문서의 모든 API 를 쌓아 생성 · 검사
const argOf = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const openapiSets = [];
const addOpenApi = (label, file, unwrapKey, singles) => {
  const doc = readOpenApi(JSON.parse(readFileSync(file, 'utf8')));
  const conv = doc.ops.map((op) => toApiInput(doc, op, undefined, { unwrapKey }));
  // 함수명이 겹치지 않게 (화면의 "쌓기"와 같은 규칙)
  uniqueFnNames(conv.map((c) => c.input));
  const oSettings = { ...settings, stripPrefix: doc.commonPrefix };
  openapiSets.push({ label, doc, conv, settings: oSettings, singles });
  console.log(`   · ${label}: API ${doc.ops.length}개 → 입력값 변환 (공통 prefix "${doc.commonPrefix}")`);
};
addOpenApi('예시 Swagger', join(root, 'scripts/fixtures/openapi-sample.json'), 'data', true);
// API 고르기: 고른 API 의 값으로 모든 칸이 바뀌는지 (이전 API 값이 남지 않음) + 주소 · 메서드를 고친 입력을 원래 API 로 보지 않는지
{
  const { doc, conv } = openapiSets[0];
  const noIds = (i) => JSON.stringify({ ...i, params: i.params.map(({ id: _id, ...r }) => r) });
  const bad = [];
  doc.ops.forEach((op, i) => {
    const { input } = conv[i];
    if (!isInputOf(input, op)) bad.push(`${op.key}: 불러온 입력을 그 API 로 알아보지 못함`);
    if (doc.ops.some((o) => o !== op && isInputOf(input, o))) bad.push(`${op.key}: 다른 API 로도 알아봄`);
    if (isInputOf({ ...input, method: op.method === 'GET' ? 'POST' : 'GET' }, op)) bad.push(`${op.key}: 메서드를 고쳤는데 그대로 봄`);
    if (isInputOf({ ...input, url: `${op.method} /other` }, op)) bad.push(`${op.key}: 주소를 고쳤는데 그대로 봄`);
    if (input.method !== op.method || !allowedPurposes(op.method).includes(input.purpose)) bad.push(`${op.key}: 메서드 · 용도 ${input.method} ${input.purpose}`);
    if (noIds(input) !== noIds(toApiInput(doc, op, undefined, { unwrapKey: 'data' }).input)) bad.push(`${op.key}: 다시 변환한 값이 다름`);
  });
  console.log(bad.length ? `   ✘ API 고르기 ${bad.length}개 실패` : `   ✔ API 고르기 — API ${doc.ops.length}개 모두 메서드 · 용도 일치, 고친 입력 구분`);
  for (const b of bad) console.log(`     - ${b}`);
  if (bad.length) process.exitCode = 1;
}
// 스키마 example 로 구조 채우기 — 속성 없는 객체 · 항목 속성을 배열 쪽에 적은 배열 · 원시 값 배열 예시
{
  const search = openapiSets[0].conv.find((c) => c.input.fnName === 'search')?.input;
  const body = search ? JSON.parse(search.bodyExample) : {};
  const exCases = [
    ['example: 배열 항목 속성(배열 쪽에 적힘) + 예시', JSON.stringify(body.brands), '[{"name":"예시브랜드","code":"B1"}]'],
    ['example: 속성 없는 객체는 예시로', JSON.stringify(body.filter), '{"inStock":true,"minRating":4}'],
    ['example: 원시 값 배열 예시', JSON.stringify(body.priceRange), '[10000]'],
  ];
  const exFails = exCases.filter(([, got, exp]) => got !== exp);
  console.log(exFails.length ? `   ✘ Swagger 예시 값 ${exCases.length}개 중 ${exFails.length}개 실패` : `   ✔ Swagger 예시 값 ${exCases.length}개 모두 통과 (속성 없는 객체 · 배열 항목 · 원시 값 배열)`);
  for (const [name, got, exp] of exFails) console.log(`     - ${name}: ${got} (기대 ${exp})`);
  if (exFails.length) process.exitCode = 1;
}
// 키가 자유로운 객체 (additionalProperties: { 스키마 }) → Record<string, T>, additionalProperties: true 는 unknown 그대로
{
  const conv = openapiSets[0].conv.map((c) => c.input);
  const count = conv.find((i) => /product-status-counts/.test(i.url));
  const got = count ? buildSpec(count, openapiSets[0].settings, 3).respExpr : '(API 없음)';
  if (got !== 'Record<string, number>') {
    console.log(`   ✘ Swagger additionalProperties: 상태별 상품 수 응답 타입 ${got} (기대 Record<string, number>)`);
    process.exitCode = 1;
  } else console.log('   ✔ Swagger additionalProperties → Record<string, number>');
}
// 응답 정의가 빠진 API 의 "예시 모양 넣기" — 문서 스키마 추천 (태그 → 뒤쪽 경로 조각, {id} 로 끝나면 단건 먼저 · 모음 GET 은 목록 먼저). 어떤 문서든 같은 규칙
{
  const doc = openapiSets[0].doc;
  const top = (p, m, tag = '') => responseSchemaSuggestions(doc, p, m, tag).filter((x) => x.recommended).map((x) => x.name + (x.list ? '[]' : '')).slice(0, 2).join(' ');
  const sw2 = readOpenApi({ swagger: '2.0', info: { title: 't', version: '1' }, paths: {}, definitions: { Author: { type: 'object', properties: { id: { type: 'integer' } } }, Book: { type: 'object', properties: { title: { type: 'string' } } } } });
  const cases = [
    ['단건 (경로 파라미터로 끝남)', top('/shop/api/products/{productId}', 'GET'), 'ProductDTO ProductDTO[]'],
    ['모음 GET → 목록 먼저', top('/shop/api/categories', 'GET'), 'CategoryDTO[] CategoryDTO'],
    ['뒤쪽 경로 조각', top('/shop/api/users/{id}/orders/{orderId}', 'GET'), 'OrderDTO OrderDTO[]'],
    ['Swagger 2.0 definitions · 태그 먼저', responseSchemaSuggestions(sw2, '/Authors/authors/books/{idBook}', 'GET', 'Authors').filter((x) => x.recommended).map((x) => x.name + (x.list ? '[]' : '')).join(' '), 'Author Author[] Book Book[]'],
    ['맞는 이름 없음 → 추천 없음 · 나머지는 이름순', `${top('/shop/api/me', 'GET') || '-'} ${responseSchemaSuggestions(doc, '/shop/api/me', 'GET').length > 0}`, '- true'],
  ];
  const bad = cases.filter(([, got, exp]) => got !== exp);
  console.log(bad.length ? `   ✘ 응답 모양 추천 ${cases.length}개 중 ${bad.length}개 실패` : `   ✔ 응답 모양 추천 ${cases.length}개 통과 (응답 정의가 빠진 API — 문서 스키마 · 태그 · 경로 이름 · 단건/목록 순서)`);
  for (const [n, got, exp] of bad) console.log(`     - ${n}: ${got} (기대 ${exp})`);
  if (bad.length) process.exitCode = 1;
}
// 경로 파라미터와 본문 필드 이름이 같으면 경로 쪽 이름을 current + 이름 → 겹치면 path + 이름 → 번호 (요청 주소는 같음)
{
  const base = API_SAMPLES.find((x) => x.name.includes('카테고리 코드 변경')).input();
  const sp = (body, url = base.url) => buildSpec({ ...base, url, bodyExample: JSON.stringify(body) }, { ...settings, stripPrefix: '/api/v1' }, 4);
  const one = sp({ categoryCode: 'K', name: 'n' });
  const two = sp({ categoryCode: 'K', currentCategoryCode: 'x', name: 'n' });
  const three = sp({ categoryCode: 'K', currentCategoryCode: 'x', pathCategoryCode: 'y' });
  const colon = sp({ categoryCode: 'K' }, 'PUT /api/v1/categories/:categoryCode');
  const cases = [
    ['기본', `${one.pathParams[0].name} ${one.relPath} ${one.bodyMode}`, 'currentCategoryCode categories/{currentCategoryCode} exampleFields'],
    ['current 도 겹침', two.pathParams[0].name, 'pathCategoryCode'],
    ['path 도 겹침', three.pathParams[0].name, 'pathCategoryCode2'],
    [':x 주소', `${colon.pathParams[0].name} ${colon.relPath}`, 'currentCategoryCode categories/{currentCategoryCode}'],
    ['겹침 없음', sp({ name: 'n' }).pathParams[0].name, 'categoryCode'],
  ];
  const bad = cases.filter(([, got, exp]) => got !== exp);
  console.log(bad.length ? `   ✘ 경로 · 본문 이름 겹침 ${cases.length}개 중 ${bad.length}개 실패` : `   ✔ 경로 · 본문 이름 겹침 ${cases.length}개 통과 (경로 쪽 current → path → 번호로 바꿈, 본문은 펼침)`);
  for (const [n, got, exp] of bad) console.log(`     - ${n}: ${got} (기대 ${exp})`);
  if (bad.length) process.exitCode = 1;
}
// 값 제약(검증 키워드) → Shape.rules · ParamRow.rules · enum — 상태 · 폼 단계의 검증 규칙이 쓴다
{
  const conv = openapiSets[0].conv.map((c) => c.input);
  const create = conv.find((i) => i.method === 'POST' && /\/products$/.test(i.url.split('?')[0]));
  const list = conv.find((i) => i.method === 'GET' && /\/products\?/.test(i.url));
  const search = conv.find((i) => i.fnName === 'search');
  const fieldOf = (input, key) => input?.schema?.body?.shape?.fields?.find((f) => f.key === key)?.shape;
  const paramOf = (input, name) => input?.params.find((p) => p.name === name);
  const j = (v) => JSON.stringify(v ?? null);
  const ruleCases = [
    ['문자열 길이', j(fieldOf(create, 'name')?.rules), '{"minLength":1,"maxLength":50}'],
    ['정수 범위', j(fieldOf(create, 'price')?.rules), '{"integer":true,"min":0,"max":10000000}'],
    ['null 가능 문자열 길이', j(fieldOf(create, 'description')?.options?.find((o) => o.kind === 'prim')?.rules ?? fieldOf(create, 'description')?.rules), '{"maxLength":500}'],
    ['패턴', j(fieldOf(create, 'sku')?.rules), '{"pattern":"^[A-Z0-9-]+$"}'],
    ['형식 email', j(fieldOf(create, 'contactEmail')?.rules), '{"format":"email"}'],
    ['배열 개수', j(fieldOf(search, 'priceRange')?.rules), '{"maxItems":2}'],
    ['파라미터 최소', j(paramOf(list, 'page')?.rules), '{"integer":true,"min":1}'],
    ['파라미터 범위', j(paramOf(list, 'size')?.rules), '{"integer":true,"min":1,"max":100}'],
    ['파라미터 선택지', j(paramOf(list, 'sort')?.enum), '["latest","price"]'],
  ];
  const ruleFails = ruleCases.filter(([, got, exp]) => got !== exp);
  console.log(ruleFails.length ? `   ✘ Swagger 값 제약 ${ruleCases.length}개 중 ${ruleFails.length}개 실패` : `   ✔ Swagger 값 제약 ${ruleCases.length}개 모두 통과 (길이 · 범위 · 패턴 · 형식 · 배열 개수 · 파라미터 제약 · 선택지)`);
  for (const [name, got, exp] of ruleFails) console.log(`     - ${name}: ${got} (기대 ${exp})`);
  if (ruleFails.length) process.exitCode = 1;
}
// 1 → 3단계 점검에서 찾은 경우들 — 목 서버 경로 고르기 · 모르는 구조 글자 · 저장값(본문) 채우기 · 검색 조건 예시 = 응답 값
{
  const fails = [];
  const ok = (name, cond, got) => cond || fails.push(`${name}: ${got}`);
  const doc = readOpenApi({
    openapi: '3.0.1',
    info: { title: 't', version: '1' },
    paths: {
      '/user/{username}': { get: { operationId: 'getUserByName', parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'object', properties: { username: { type: 'string' } } } } } } } } },
      '/user/login': { get: { operationId: 'loginUser', responses: { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'string' } } } } } } },
      '/user/{username}/posts/{postId}': { get: { operationId: 'getPost', parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }, { name: 'postId', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'ok' } } } },
      '/user/me/posts/{postId}': { get: { operationId: 'getMyPost', parameters: [{ name: 'postId', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'ok' } } } },
      '/pet/findByTags': {
        get: {
          operationId: 'findPetsByTags',
          parameters: ['tags', 'status', 'page', 'nickname'].map((name) => ({ name, in: 'query', required: name === 'tags', schema: name === 'tags' ? { type: 'array', items: { type: 'string' } } : name === 'page' ? { type: 'integer' } : { type: 'string' } })),
          responses: { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'array', items: { type: 'object', properties: { page: { type: 'integer', example: 9 }, status: { type: 'string', example: 'sold' }, tags: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer', example: 3 }, name: { type: 'string', example: 'friendly' } } } } } } } } } } },
        },
      },
    },
  });
  const apis = doc.ops.map((op) => toApiInput(doc, op).input);
  // 목 서버: 쌓인 순서와 상관없이 고정 조각이 많은 경로 (/user/login 이 /user/{username} 보다 먼저)
  const routes = apis.slice(0, 4).map((a) => { const sp = buildSpec(a, { ...settings, stripPrefix: '' }, 3); return { method: 'GET', re: routeRegExp(sp, ''), params: (sp.rawPath.match(/\{[^}]+\}/g) ?? []).length, fn: a.fnName }; });
  for (const order of [routes, [...routes].reverse()])
    for (const [path, want] of [['/user/login', 'loginUser'], ['/user/kim', 'fetchUserByName'], ['/user/me/posts/3', 'fetchMyPost'], ['/user/kim/posts/3', 'fetchPost']])
      ok(`목 서버 경로 ${path} (${order === routes ? '쌓인 순서' : '거꾸로'})`, findRoute(order, 'GET', path)?.fn === want, findRoute(order, 'GET', path)?.fn);
  // 모르는 구조(재귀 · 빈 객체) 값 배열은 항목마다 JSON 글자, 원시 값 배열은 그대로 join
  const run = (expr, v) => Function('v', `return ${expr}`)(v);
  ok('모르는 구조 배열', run(joinExpr('v', { kind: 'unknown' }, true), [{ a: 1 }, 'x']) === '{"a":1}, x', run(joinExpr('v', { kind: 'unknown' }, true), [{ a: 1 }, 'x']));
  ok('모르는 구조 배열 없음', run(joinExpr('v', { kind: 'unknown' }, true), undefined) === '-', run(joinExpr('v', { kind: 'unknown' }, true), undefined));
  ok('원시 값 배열', joinExpr('v', { kind: 'prim', t: 'string' }, false) === "v.join(', ')", joinExpr('v', { kind: 'prim', t: 'string' }, false));
  ok('모르는 구조 값', run(textOf('v'), { b: 2 }) === '{"b":2}' && run(textOf('v'), null) === '-' && run(textOf('v'), 0) === '0', run(textOf('v'), { b: 2 }));
  // API 테스트 저장값 → 폼 입력칸: 경로 · 쿼리는 이름으로, 본문은 저장된 JSON 안의 같은 이름(점 경로) 필드 — 객체는 안 씀
  const field = (name, where) => ({ name, in: where, defaultValue: '' });
  const form = { fields: [field('petId', 'path'), field('q', 'query'), field('name', 'body'), field('photoUrls', 'body'), field('category.id', 'body'), field('tags', 'body'), field('missing', 'body')] };
  const filled = withTestValues(form, { petId: '7', q: ' 검색 ', __body: JSON.stringify({ name: 'doggie', photoUrls: ['a', 'b'], category: { id: 1 }, tags: [{ id: 0 }], q: 'x' }) });
  ok('저장값 채우기 (경로 · 쿼리 · 본문 · 점 경로)', JSON.stringify(filled.applied) === JSON.stringify([{ name: 'petId', value: '7' }, { name: 'q', value: '검색' }, { name: 'name', value: 'doggie' }, { name: 'photoUrls', value: 'a, b' }, { name: 'category.id', value: '1' }]), JSON.stringify(filled.applied));
  ok('저장값 본문이 JSON 이 아니면 건너뜀', withTestValues(form, { __body: '{' }).applied.length === 0, 'applied');
  // 검색 조건 예시: 문서 · 설명에 없으면 응답 예시의 같은 이름 필드 (객체 배열은 첫 객체 안 글자 값), 페이지 파라미터 · 응답에 없는 이름은 규칙대로
  const tagsApi = apis.find((a) => a.fnName === 'findPetsByTags');
  const g = buildApiGuide(tagsApi, buildSpec(tagsApi, { ...settings, stripPrefix: '' }, 3));
  const from = Object.fromEntries([...g.required, ...g.optional].map((i) => [i.name, `${g.fill[i.name] ?? i.example}:${i.exampleFrom ?? '규칙'}`]));
  ok('검색 조건 예시 = 응답 값', from.tags === 'friendly:response' && from.status === 'sold:response' && !from.page.endsWith(':response') && !from.nickname.endsWith(':response'), JSON.stringify(from));
  // 본문 없는 응답: 응답 코드는 적혀 있는데 본문 정의가 없으면 void, 응답 정의 자체가 없거나 본문 형식만 있고 스키마가 없으면 지금처럼 auto
  const respCases = [
    ['3.x default 설명만 (GET /user/logout)', '3', { default: { description: 'ok' } }, 'void'],
    ['3.x 200 설명만', '3', { 200: { description: 'ok' } }, 'void'],
    ['3.x 204', '3', { 204: { description: 'no content' } }, 'void'],
    ['3.x 응답 정의 없음', '3', {}, 'auto'],
    ['3.x json 형식만 · 스키마 없음', '3', { 200: { description: 'ok', content: { 'application/json': {} } } }, 'auto'],
    ['3.x 스키마 있음', '3', { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'string' } } } } }, 'json'],
    ['2.0 200 설명만', '2', { 200: { description: 'ok' } }, 'void'],
    ['2.0 스키마 있음', '2', { 200: { description: 'ok', schema: { type: 'object', properties: { a: { type: 'string' } } } } }, 'json'],
  ];
  for (const [name, ver, responses, want] of respCases) {
    const raw = ver === '3' ? { openapi: '3.0.1', info: { title: 't', version: '1' }, paths: { '/x': { get: { operationId: 'getX', responses } } } } : { swagger: '2.0', info: { title: 't', version: '1' }, paths: { '/x': { get: { operationId: 'getX', responses } } } };
    const d = readOpenApi(raw);
    const input = toApiInput(d, d.ops[0]).input;
    ok(`본문 없는 응답 ${name}`, input.responseKind === want, input.responseKind);
    if (want === 'void') ok(`본문 없는 응답 ${name}: 조회 결과 null`, buildSpec(input, settings, 3).respKind === 'void', buildSpec(input, settings, 3).respKind);
  }
  // 파일 · 이미지 응답: 3.x 미디어 형식 · binary 스키마, 2.0 type: file · produces — 모두 Blob, JSON 과 함께면 JSON
  const bin = { type: 'string', format: 'binary' };
  const fileCases = [
    ['3.x image/png · jpeg · webp (DummyJSON /image)', '3', { 200: { description: 'img', content: { 'image/png': { schema: bin }, 'image/jpeg': { schema: bin }, 'image/webp': { schema: bin } } } }, {}, 'blob'],
    ['3.x image/svg+xml 스키마 없음', '3', { 200: { description: 'img', content: { 'image/svg+xml': {} } } }, {}, 'blob'],
    ['3.x application/pdf', '3', { 200: { description: 'pdf', content: { 'application/pdf': { schema: bin } } } }, {}, 'blob'],
    ['3.x octet-stream', '3', { 200: { description: 'file', content: { 'application/octet-stream': { schema: bin } } } }, {}, 'blob'],
    ['3.x 엑셀 (vnd.)', '3', { 200: { description: 'xlsx', content: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {} } } }, {}, 'blob'],
    ['3.x */* + binary 스키마', '3', { 200: { description: 'file', content: { '*/*': { schema: bin } } } }, {}, 'blob'],
    ['3.x JSON 과 이미지가 함께 → JSON', '3', { 200: { description: 'x', content: { 'application/json': { schema: { type: 'object', properties: { a: { type: 'string' } } } }, 'image/png': { schema: bin } } } }, {}, 'json'],
    ['3.x text/html → 글자', '3', { 200: { description: 'x', content: { 'text/html': { schema: { type: 'string' } } } } }, {}, 'text'],
    ['2.0 type: file', '2', { 200: { description: 'file', schema: { type: 'file' } } }, {}, 'blob'],
    ['2.0 produces image 만 · 스키마 없음', '2', { 200: { description: 'img' } }, { produces: ['image/png'] }, 'blob'],
    ['2.0 문서 produces octet-stream · string binary', '2', { 200: { description: 'f', schema: bin } }, { docProduces: ['application/octet-stream'] }, 'blob'],
    ['2.0 produces json · 객체 → JSON', '2', { 200: { description: 'o', schema: { type: 'object', properties: { a: { type: 'string' } } } } }, { produces: ['application/json'] }, 'json'],
  ];
  for (const [name, ver, responses, extra, want] of fileCases) {
    const op = { operationId: 'getX', responses, ...(extra.produces ? { produces: extra.produces } : {}) };
    const raw = ver === '3' ? { openapi: '3.0.1', info: { title: 't', version: '1' }, paths: { '/x': { get: op } } } : { swagger: '2.0', info: { title: 't', version: '1' }, ...(extra.docProduces ? { produces: extra.docProduces } : {}), paths: { '/x': { get: op } } };
    const d = readOpenApi(raw);
    const input = toApiInput(d, d.ops[0]).input;
    ok(`파일 응답 ${name}`, input.responseKind === want, input.responseKind);
    if (want !== 'blob') continue;
    const sp = buildSpec(input, settings, 3);
    ok(`파일 응답 ${name}: Blob`, sp.respKind === 'blob' && sp.respExpr === 'Blob', `${sp.respKind} ${sp.respExpr}`);
    for (const level of [1, 2, 3, 4, 5]) {
      const code = generateApi(input, settings, level).files.map((f) => f.code).join('\n');
      ok(`파일 응답 ${name}: L${level} blob() 으로 읽음`, /\.blob\(\)/.test(code) && /Promise<Blob>/.test(code) && !/\.json<Blob>|Promise<null>/.test(code), code.match(/Promise<[^>]+>/)?.[0]);
    }
  }
  // 공통 응답 감싸개 — 모양 하나 (안쪽 후보 하나 + 나머지는 모두 공통 정보) · 문서 단위 (객체 응답의 절반 이상) · 설정값 (비움 = 찾은 키, - = 끔)
  const P = (t) => ({ kind: 'prim', t });
  const O = (...keys) => ({ kind: 'object', fields: keys.map(([key, shape]) => ({ key, shape, optional: false })) });
  const obj = O(['id', P('number')]);
  const wrapCases = [
    ['{ success, data: 객체 }', O(['success', P('boolean')], ['data', obj]), 'data'],
    ['{ code, message, data: 배열 }', O(['code', P('number')], ['message', P('string')], ['data', { kind: 'array', item: obj }]), 'data'],
    ['{ status, payload: 객체 }', O(['status', P('string')], ['payload', obj]), 'payload'],
    ['{ data: 배열, total } — 목록 정보가 섞임', O(['data', { kind: 'array', item: obj }], ['total', P('number')]), undefined],
    ['{ data } 혼자 — 공통 정보 없음', O(['data', obj]), undefined],
    ['{ code, result: 글자 }', O(['code', P('number')], ['result', P('string')]), undefined],
    ['{ success, data, result } — 후보 둘', O(['success', P('boolean')], ['data', obj], ['result', obj]), undefined],
  ];
  for (const [name, shape, want] of wrapCases) ok(`감싸개 ${name}`, wrapperKeyOf(shape) === want, wrapperKeyOf(shape));
  const wrapped = { type: 'object', properties: { success: { type: 'boolean' }, message: { type: 'string' }, data: { type: 'object', properties: { id: { type: 'integer' } } } } };
  const plain = { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' } } };
  const docOf = (ver, schemas) => {
    const paths = Object.fromEntries(schemas.map((schema, i) => [`/x${i}`, { get: { operationId: `getX${i}`, responses: { 200: ver === '3' ? { description: 'ok', content: { 'application/json': { schema } } } : { description: 'ok', schema } } } }]));
    return readOpenApi(ver === '3' ? { openapi: '3.0.1', info: { title: 't', version: '1' }, paths } : { swagger: '2.0', info: { title: 't', version: '1' }, paths });
  };
  for (const ver of ['3', '2']) {
    const v = ver === '3' ? '3.x' : '2.0';
    const d = docOf(ver, [wrapped, wrapped, plain]);
    const w = detectWrapper(d);
    ok(`문서 감싸개 ${v} 2/3`, w?.key === 'data' && w.count === 2 && w.total === 3, JSON.stringify(w));
    const key = resolveUnwrapKey('', w);
    const conv = d.ops.map((op) => toApiInput(d, op, undefined, { unwrapKey: key }).input.unwrapKey);
    ok(`문서 감싸개 ${v}: 감싸개인 응답만 풀기`, conv.join() === 'data,data,', conv.join());
    ok(`문서 감싸개 ${v} 1/3 은 찾지 않음`, detectWrapper(docOf(ver, [wrapped, plain, plain])) === null, 'found');
  }
  ok('래퍼 칸: 비움 = 찾은 키 · - = 끔 · 적은 값 우선', resolveUnwrapKey('', { key: 'data' }) === 'data' && resolveUnwrapKey(' - ', { key: 'data' }) === '' && resolveUnwrapKey('result', { key: 'data' }) === 'result' && resolveUnwrapKey('', null) === '', 'resolve');
  // 목록 찾기 — 필수 · 선택(required 를 안 적은 문서) · 이름 있는 목록 · 배열 하나 + 숫자 정보 · 자기 id 가 있는 상세
  const Of = (...keys) => ({ kind: 'object', fields: keys.map(([key, shape, optional]) => ({ key, shape, optional: !!optional })) });
  const A = { kind: 'array', item: obj };
  const listCases = [
    ['필수 items', Of(['items', A], ['total', P('number')]), 'items', 'total'],
    ['선택 items · 선택 total', Of(['items', A, 1], ['total', P('number'), 1]), 'items', 'total'],
    ['선택 products + 선택 숫자 정보', Of(['products', A, 1], ['total', P('number'), 1], ['skip', P('number'), 1], ['limit', P('number'), 1]), 'products', 'total'],
    ['필수 data 가 선택 items 보다 먼저', Of(['items', A, 1], ['data', A]), 'data', undefined],
    ['필수 total 이 선택 totalCount 보다 먼저', Of(['items', A], ['totalCount', P('number'), 1], ['total', P('number')]), 'items', 'total'],
    ['자기 id 가 있는 객체 (장바구니) → 상세', Of(['id', P('number'), 1], ['products', A, 1], ['total', P('number'), 1]), undefined, 'total'],
    ['배열 둘 + 글자 (상품 상세) → 상세', Of(['title', P('string'), 1], ['tags', { kind: 'array', item: P('string') }, 1], ['images', { kind: 'array', item: P('string') }, 1]), undefined, undefined],
  ];
  for (const [name, root, wantList, wantTotal] of listCases) {
    const l = listOf(root);
    ok(`목록 찾기 ${name}`, l?.field?.key === wantList && totalOf(root)?.key === wantTotal, `${l?.field?.key} / ${totalOf(root)?.key}`);
  }
  ok('행 식: 선택 목록은 ?? []', rowsOf('data', { key: 'products', optional: true }) === '(data.products ?? [])' && rowsOf('data', { key: 'items', optional: false }) === 'data.items' && rowsOf('data', undefined) === 'data', 'rowsOf');
  // 결과 화면 요청 주소 표시 — 보낼 쿼리가 없어 ? 만 붙은 주소(ky)를 "빈 값 하나" 로 읽지 않기
  const qpCases = [
    ['https://x.example.com/products?', []],
    ['https://x.example.com/products', []],
    ['https://x.example.com/products?limit=30&skip=', [['limit', '30'], ['skip', '']]],
    ['https://x.example.com/products?limit=30&', [['limit', '30']]],
    ['https://x.example.com/products?&&q=a%2Cb', [['q', 'a,b']]],
    ['https://x.example.com/products?flag&at=2026-01-01T09%3A00%3A00Z', [['flag', ''], ['at', '2026-01-01T09:00:00Z']]],
    ['https://x.example.com/products?eq=a%3Db', [['eq', 'a=b']]],
  ];
  for (const [url, want] of qpCases) ok(`요청 주소 쿼리 ${url.slice(25)}`, JSON.stringify(queryParts(url).params) === JSON.stringify(want), JSON.stringify(queryParts(url).params));
  console.log(fails.length ? `   ✘ 1 → 3단계 경우의 수 ${fails.length}개 실패` : `   ✔ 1 → 3단계 경우의 수 통과 (목 서버 경로 고르기 8 · 모르는 구조 글자 4 · 저장값 본문 채우기 2 · 검색 조건 예시 = 응답 값 · 본문 없는 응답 ${respCases.length} · 파일 응답 ${fileCases.length} · 감싸개 모양 ${wrapCases.length} · 문서 감싸개 3.x · 2.0 · 목록 찾기 ${listCases.length} · 요청 주소 쿼리 ${qpCases.length})`);
  for (const m of fails) console.log(`     - ${m}`);
  if (fails.length) process.exitCode = 1;
}
// 사용 가이드 (API 테스트 · 상태 · 폼의 팝업) — 필수 · 선택 나누기, 예시 값이 자기 규칙을 지키는지, 요청 주소 · 채우기 값
{
  const fails = [];
  const unit = [
    ['규칙 문장 범위 · 정수', JSON.stringify(ruleTexts({ integer: true, min: 1, max: 100 }, false)), '["정수","1 ~ 100"]'],
    ['규칙 문장 길이 · 형식', JSON.stringify(ruleTexts({ maxLength: 50, format: 'email' }, false)), '["50자 이하","이메일 형식"]'],
    ['규칙 문장 배열 개수', JSON.stringify(ruleTexts({ minItems: 1, maxItems: 5 }, true)), '["1 ~ 5개"]'],
    ['설명에 적힌 값', JSON.stringify(descOptions("정렬 ('latest' | 'price')")), '["latest","price"]'],
    ['설명에 값 하나뿐', JSON.stringify(descOptions("기본값 'latest'")), '[]'],
    // 설명에 적힌 예시 값 하나 (문서에 example 이 없을 때 — 예: Petstore GET /user/{username} "Use user1 for testing")
    ...[
      ['The name that needs to be fetched. Use user1 for testing', 'user1'],
      ['페이지 크기 (예: 20)', '20'],
      ['Number of items, e.g., 25.', '25'],
      ['Start date. example: 2026-01-01', '2026-01-01'],
      ['eggs count', undefined],
      ['for example the user name', undefined],
      ['ID of pet to return', undefined],
    ].map(([d, want]) => [`설명 예시 "${d}"`, JSON.stringify(descExample(d) ?? null), JSON.stringify(want ?? null)]),
    // Swagger 파라미터 예시 값 → 가이드 · API 테스트 채우기 값 (example · examples · 스키마 example · default · 배열 항목 · x-example · 설명, 선택지 밖 · 타입 다름은 버림)
    (() => {
      const raw = { openapi: '3.0.1', info: { title: 't', version: '1' }, paths: { '/x/{id}': { get: { operationId: 'getX', parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 7 },
        { name: 'a', in: 'query', required: true, schema: { type: 'string' }, examples: { one: { value: 'ex' } } },
        { name: 'b', in: 'query', required: true, schema: { type: 'string', example: 'sc' } },
        { name: 'c', in: 'query', required: true, schema: { type: 'integer', default: 5 } },
        { name: 'd', in: 'query', required: true, schema: { type: 'array', items: { type: 'string', example: 't1' } } },
        { name: 'e', in: 'query', required: true, schema: { type: 'string', enum: ['A', 'B'] }, example: 'Z' },
        { name: 'f', in: 'query', required: true, schema: { type: 'integer' }, description: 'Use abc for testing' },
        { name: 'g', in: 'query', required: true, schema: { type: 'string' }, description: 'Use user1 for testing' },
      ], responses: { 200: { description: 'ok' } } } } } };
      const doc = readOpenApi(raw);
      const input = toApiInput(doc, doc.ops[0]).input;
      return ['Swagger 파라미터 예시 → 채우기 값', JSON.stringify(buildApiGuide(input, buildSpec(input, settings, 3)).fill), JSON.stringify({ id: '7', a: 'ex', b: 'sc', c: '5', d: 't1', e: 'A', f: '1', g: 'user1' })];
    })(),
  ];
  for (const [name, got, exp] of unit) if (got !== exp) fails.push(`${name}: ${got} (기대 ${exp})`);
  const item = (p) => ({ name: 'x', where: 'query', type: 'number', required: false, desc: '', rules: [], options: [], example: '', ifEmpty: '', raw: { prim: 'number', array: false }, ...p });
  const checks = [
    ['필수 빈 값', checkGuideValue(item({ required: true }), ''), true],
    ['선택 빈 값', checkGuideValue(item({}), ' '), false],
    ['범위 밖', checkGuideValue(item({ raw: { prim: 'number', array: false, rules: { min: 1, max: 10 } } }), '11'), true],
    ['정수 아님', checkGuideValue(item({ raw: { prim: 'number', array: false, rules: { integer: true } } }), '1.5'), true],
    ['선택지 밖', checkGuideValue(item({ options: ['A', 'B'], raw: { prim: 'string', array: true } }), 'A, C'), true],
    ['배열 개수', checkGuideValue(item({ raw: { prim: 'string', array: true, rules: { maxItems: 1 } } }), 'a, b'), true],
    ['이메일', checkGuideValue(item({ raw: { prim: 'string', array: false, rules: { format: 'email' } } }), 'abc'), true],
    ['패턴 맞음', checkGuideValue(item({ raw: { prim: 'string', array: false, rules: { pattern: '^[A-Z]+$' } } }), 'AB'), false],
  ];
  for (const [name, got, bad] of checks) if ((got !== null) !== bad) fails.push(`점검 ${name}: ${got}`);
  // 덮어쓰기 (상태 · 폼 ③ 입력칸) — 필수 바꾸기 · 규칙에 맞게 예시 다시 고르기 · 라벨
  {
    const sample = API_SAMPLES.map((x) => x.input()).find((i) => i.params.some((p) => p.in === 'query' && !p.required && p.type === 'number'));
    if (sample) {
      const spec = buildSpec(sample, settings, 2);
      const q = sample.params.find((p) => p.in === 'query' && !p.required && p.type === 'number');
      const g = buildApiGuide(sample, spec, { [q.name]: { required: true, rules: { integer: true, min: 5, max: 9 }, label: '라벨' } });
      const it = g.required.find((x) => x.name === q.name);
      if (!it) fails.push(`덮어쓰기: ${q.name} 이(가) 꼭 넣을 값으로 옮겨지지 않음`);
      else {
        if (checkGuideValue(it, it.example) || !it.rules.includes('5 ~ 9')) fails.push(`덮어쓰기: 예시가 규칙(5~9)에 맞게 바뀌지 않음 (${it.example})`);
        if (!it.desc.startsWith('라벨')) fails.push(`덮어쓰기: 라벨이 설명에 없음 (${it.desc})`);
      }
    } else fails.push('덮어쓰기: 검사할 예시(선택 숫자 쿼리)가 없음');
  }
  const inputs = [...API_SAMPLES.map((x) => x.input()), ...openapiSets.flatMap((o) => o.conv.map((c) => c.input))];
  let items = 0;
  for (const input of inputs) {
    const spec = buildSpec(input, settings, 2);
    const g = buildApiGuide(input, spec);
    const tag = `${input.method} ${input.fnName}`;
    const rows = [...spec.pathParams, ...spec.queryParams, ...(spec.bodyMode === 'rows' ? spec.bodyRows : [])];
    for (const r of rows) {
      const req = r.in === 'path' || r.required;
      if (!(req ? g.required : g.optional).some((it) => it.name === r.name)) fails.push(`${tag}: ${r.name} 이(가) ${req ? '꼭 넣을 값' : '선택 값'}에 없음`);
      if (!(r.name in g.fill)) fails.push(`${tag}: 채우기 값에 ${r.name} 없음`);
    }
    for (const it of [...g.required, ...g.optional, ...(g.gate ? [g.gate] : [])]) {
      if (it.raw.prim === 'other') continue;
      items++;
      const err = checkGuideValue(it, it.example);
      if (err) fails.push(`${tag}: ${it.name} 예시 "${it.example}" — ${err}`);
    }
    if (/[{}]/.test(g.requestLine)) fails.push(`${tag}: 요청 주소에 채우지 못한 자리 ${g.requestLine}`);
    if ((spec.bodyMode === 'exampleFields' || spec.bodyMode === 'exampleWhole') && !g.fill.__body) fails.push(`${tag}: 본문 채우기 값 없음`);
    if (spec.enabledBy && g.fill[spec.enabledBy] === undefined) fails.push(`${tag}: enabled 조건 채우기 값 없음`);
  }
  console.log(fails.length ? `   ✘ 사용 가이드 ${fails.length}개 실패` : `   ✔ 사용 가이드 통과 — API ${inputs.length}개 · 예시 값 ${items}개가 자기 규칙에 맞음 (필수 · 선택 나누기 · 요청 주소 · 채우기 값 · 점검 ${unit.length + checks.length}개)`);
  for (const m of fails.slice(0, 30)) console.log(`     - ${m}`);
  if (fails.length) process.exitCode = 1;
}
if (argOf('--openapi')) addOpenApi(`Swagger ${argOf('--openapi')}`, resolve(argOf('--openapi')), argOf('--unwrap'), process.argv.includes('--singles'));

// 함께 쌓을 API — 찾기 · 쌓는 순서와 상관없이 같은 코드
{
  const fails = [];
  // 예시끼리: 예시가 가리키는 캐시 갱신 · 무효화 대상은 예시에 있어야 한다 ("불러오기" 로 찾을 수 있게)
  const samples = API_SAMPLES.map((x) => x.input());
  const left = stackNeeds(samples);
  if (left.length) fails.push(`예시 전부를 쌓아도 없는 대상: ${left.map((n) => `${n.name}(${n.by.join(', ')})`).join(' · ')} — 그 예시를 추가하세요`);
  for (const s of samples) {
    const one = stackNeeds([s]).map((n) => n.name);
    const all2 = stackNeeds([s, ...samples.filter((x) => one.includes(x.fnName))]);
    if (all2.length) fails.push(`${s.fnName}: 필요한 예시를 함께 쌓아도 남음 ${all2.map((n) => n.name).join(', ')}`);
  }
  const ug = generateApiStack([ess('updateOrderStatus'), ess('fetchOrder')], { ...settings }, 4);
  if (ug.warnings.some((w) => /fetchOrder/.test(w) && /(쌓여 있지 않|덮어쓸 수 없)/.test(w))) fails.push(`상태 변경 + 주문 상세: 캐시 갱신 경고 — ${ug.warnings.join(' | ')}`);
  if (!/setQueryData\([^\n]*, data\)/.test(ug.files.find((f) => f.path.includes('order.mutations'))?.code ?? '')) fails.push('상태 변경 + 주문 상세: 응답으로 주문 상세 캐시를 바꾸지 않음');
  const login = ess('login');
  const me = ess('fetchMe');
  const n1 = stackNeeds([login]);
  if (!(n1.length === 1 && n1[0].name === me.fnName && n1[0].required)) fails.push(`login 만 쌓으면 필수 ${me.fnName} 이(가) 나와야 함: ${JSON.stringify(n1)}`);
  if (stackNeeds([login, me]).length) fails.push('login + fetchMe 를 쌓으면 함께 쌓을 API 가 없어야 함');
  const upd = { ...all[4], invalidateKeys: 'fetchProducts, fetchProduct' };
  const n2 = stackNeeds([upd, all[0]]);
  if (!(n2.length === 1 && n2[0].name === 'fetchProduct' && !n2[0].required)) fails.push(`무효화 대상 fetchProduct 가 권장으로 나와야 함: ${JSON.stringify(n2)}`);
  for (const level of [4, 5])
    for (const structure of ['fsd', 'flat']) {
      const st = { ...settings, structure };
      const a = generateApiStack([login, me], st, level);
      const b = generateApiStack([me, login], st, level);
      const mut = (r) => r.files.find((x) => x.path.includes('mutations'))?.code;
      if (mut(a) !== mut(b)) fails.push(`L${level} ${structure}: login → fetchMe / fetchMe → login 의 변경 훅이 다름`);
      for (const r of [a, b]) if (r.warnings.some((w) => w.includes('함께 쌓여 있지 않습니다'))) fails.push(`L${level} ${structure}: 둘 다 쌓았는데 대상 없음 경고`);
      if (!/setQueryData\([^\n]*data\.member\)/.test(mut(a) ?? '')) fails.push(`L${level} ${structure}: 로그인 응답의 member 로 내 정보 캐시를 채우지 않음`);
      if (a.warnings.some((w) => w.includes('덮어쓸 수 없습니다'))) fails.push(`L${level} ${structure}: 응답 모양 경고가 남음 — ${a.warnings.join(' | ')}`);
      if (!generateApiStack([login], st, level).warnings.some((w) => w.includes('함께 쌓여 있지 않습니다'))) fails.push(`L${level}: login 만 쌓았는데 경고 없음`);
    }
  console.log(fails.length ? `   ✘ 함께 쌓을 API ${fails.length}개 실패` : '   ✔ 함께 쌓을 API 통과 (필수 · 권장 찾기, 쌓는 순서와 상관없이 같은 변경 훅, 응답 안 같은 모양 필드로 캐시 채우기 · L4 · L5 · FSD · 평면)');
  for (const m of fails) console.log(`     - ${m}`);
  if (fails.length) process.exitCode = 1;
}

const print = process.argv.includes('--print');
/** 실사용 화면 코드 (API 테스트 › 실사용 화면) — L2 이상, Tailwind · sharedUI 둘 다 같은 케이스 폴더의 ui/ 에 써서 tsc 로 검사 */
let usageCount = 0;
const writeUsage = (dir, inputs, s, level) => {
  if (level < 2) return;
  const res = generateApiStack(inputs, s, level);
  for (const spec of res.specs)
    for (const flavor of ['tailwind', 'sharedui']) {
      for (const v of usageViews(spec, flavor, res.files, s)) {
        write(join(dir, v.file.path), localize(v.file, [...res.files, v.file]));
        usageCount++;
        if (print) console.log(`\n===== 실사용 화면 / L${level} / ${v.file.path} =====\n${v.file.code}`);
      }
    }
};
let n = 0;
const index = [];
const runCases = [];
for (const v of variants) {
  for (const level of [1, 2, 3, 4, 5]) {
    const dir = join(out, 'cases', `c${String(n++).padStart(3, '0')}`);
    const res = generateApi(v.input, settings, level);
    index.push(`${dir}  ←  ${v.name} / L${level}`);
    runCases.push({ name: `${v.name} / L${level}`, dir, level, inputs: [v.input], files: res.files.map((f) => f.path) });
    writeUsage(dir, [v.input], settings, level);
    for (const f of res.files) {
      write(join(dir, f.path), localize(f, res.files));
      if (print) console.log(`\n===== ${v.name} / L${level} / ${f.path} =====\n${f.code}`);
    }
  }
}
for (const v of stacks) {
  for (const level of [1, 2, 3, 4, 5]) {
    const dir = join(out, 'cases', `c${String(n++).padStart(3, '0')}`);
    const res = generateApiStack(v.inputs, v.settings ?? settings, level);
    index.push(`${dir}  ←  ${v.name} / L${level}`);
    runCases.push({ name: `${v.name} / L${level}`, dir, level, inputs: v.inputs, files: res.files.map((f) => f.path) });
    writeUsage(dir, v.inputs, v.settings ?? settings, level);
    for (const f of res.files) {
      write(join(dir, f.path), localize(f, res.files));
      if (print) console.log(`\n===== ${v.name} / L${level} / ${f.path} =====\n${f.code}`);
    }
    if (print && res.warnings.length) console.log(`\n----- 경고: ${res.warnings.join(' | ')}`);
  }
}
// Swagger 변환 결과: 전부 쌓은 것 + (예시 문서는) 하나씩
const openapiCases = [];
for (const set of openapiSets) {
  const groups = [{ name: `${set.label} 전체 쌓기`, inputs: set.conv.map((c) => c.input) }];
  if (set.singles) for (const c of set.conv) groups.push({ name: `${set.label} / ${c.input.method} ${c.input.fnName}`, inputs: [c.input] });
  for (const g of groups) {
    for (const level of [1, 2, 3, 4, 5]) {
      const dir = join(out, 'cases', `c${String(n++).padStart(3, '0')}`);
      const res = generateApiStack(g.inputs, set.settings, level);
      index.push(`${dir}  ←  ${g.name} / L${level}`);
      openapiCases.push({ set, c: { name: `${g.name} / L${level}`, dir, level, inputs: g.inputs, files: res.files.map((f) => f.path) } });
      writeUsage(dir, g.inputs, set.settings, level);
      for (const f of res.files) {
        write(join(dir, f.path), localize(f, res.files));
        if (print) console.log(`\n===== ${g.name} / L${level} / ${f.path} =====\n${f.code}`);
      }
    }
  }
}
writeFileSync(join(out, 'index.txt'), index.join('\n'));

/** tsc 를 나눠 동시에 — 케이스끼리는 서로 import 하지 않는다 */
const dirs = index.map((_, i) => `cases/c${String(i).padStart(3, '0')}/**/*`);
const parts = [0, 1, 2, 3].map((k) => dirs.filter((_, i) => i % 4 === k));
parts.forEach((include, k) => write(
  join(out, `tsconfig.${k}.json`),
  JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'bundler',
        jsx: 'react-jsx',
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        types: ['node', 'react'],
        typeRoots: [join(root, 'node_modules/@types')],
        baseUrl: '.',
        paths: {
          '@/shared/api': ['cases/shared/api/index.ts'],
          '@/shared/ui/sharedUI/*': [join(root, 'src/shared/ui/sharedUI/*')],
          'next/link': [join(root, 'src/shared/lib/next-link.tsx')],
          ky: [join(root, 'node_modules/ky')],
          '@tanstack/react-query': [join(root, 'node_modules/@tanstack/react-query')],
          '@lukemorales/query-key-factory': [join(root, 'node_modules/@lukemorales/query-key-factory')],
          react: [join(root, 'node_modules/@types/react')],
          'react/jsx-runtime': [join(root, 'node_modules/@types/react/jsx-runtime')],
        },
      },
      include: [...include, 'cases/shared/**/*'],
    },
    null,
    2,
  ),
));

console.log(`생성 케이스: ${n}개 (단일 ${variants.length} + 쌓기 ${stacks.length}) × 5 레벨 + Swagger 변환 ${openapiCases.length}개 · 실사용 화면 코드 ${usageCount}개`);
console.log('1) tsc 타입 검사 중...');
const codes = await Promise.all(
  parts.map((_, k) => new Promise((done) => spawn(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(out, `tsconfig.${k}.json`)], { stdio: 'inherit' }).on('close', (code) => done(code ?? 1)).on('error', () => done(1)))),
);
if (codes.some((c) => c !== 0)) {
  console.error(`   ✘ 타입 오류가 있습니다. 케이스 목록: ${join(out, 'index.txt')}`);
  process.exit(1);
}
console.log('   ✔ 모든 생성 코드가 타입 검사를 통과했습니다.');

console.log('2) 실행 검사 중 (목 서버로 실제 요청)...');
const { runRuntime } = await import('./verify-runtime.mjs');
const rt = await runRuntime({ root, out, cases: runCases, settings, helpers: { buildSpec, positionalArgs, argsFor, cachePlan } });
// Swagger 변환 케이스는 문서마다 prefix 설정이 달라 따로 실행
for (const set of openapiSets) {
  const r2 = await runRuntime({ root, out, cases: openapiCases.filter((x) => x.set === set).map((x) => x.c), settings: set.settings, helpers: { buildSpec, positionalArgs, argsFor, cachePlan } });
  rt.checks += r2.checks;
  rt.failures.push(...r2.failures);
}
if (rt.failures.length) {
  console.error(`   ✘ 실행 검사 ${rt.checks}개 중 ${rt.failures.length}개 실패:`);
  for (const f of rt.failures.slice(0, 40)) console.error(`     - ${f}`);
  if (rt.failures.length > 40) console.error(`     ... 외 ${rt.failures.length - 40}개`);
  process.exit(1);
}
console.log(`   ✔ 실행 검사 ${rt.checks}개 모두 통과 (요청 · 응답 · queryKey · 캐시 무효화 · 무한 스크롤 · 캐시 직접 갱신)`);

// 파일 업로드 — Swagger 2.0 · 3.0 · 3.1 본문 변환, 검증, 목 서버의 요청 검사
{
  const bad = [];
  let n = 0;
  const ok = (name, cond, got) => { n++; if (!cond) bad.push(`${name} — ${typeof got === 'string' ? got : JSON.stringify(got)}`); };
  const res = { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'object', properties: { id: { type: 'integer' } } } } } } };
  const conv = (doc) => { const d = readOpenApi(doc); return toApiInput(d, d.ops[0]); };
  const v3 = (properties, x = {}, type = 'multipart/form-data', version = '3.0.1') =>
    conv({ openapi: version, info: { title: 't', version: '1' }, paths: { '/files/{id}': { post: { operationId: 'upload', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { [type]: { schema: { type: 'object', required: ['file'], properties }, ...x } } }, responses: res } } } });
  const v2 = (parameters) => conv({ swagger: '2.0', info: { title: 't', version: '1' }, paths: { '/files': { post: { operationId: 'upload', consumes: ['multipart/form-data'], parameters, responses: { 200: { description: 'ok' } } } } } });
  const rows = (r) => r.input.params.map((p) => `${p.in}:${p.name}:${p.type}${p.required ? '!' : ''}`).join();
  const bin = { type: 'string', format: 'binary' };
  const notes = (r) => (r.notes ?? []).join(' ');
  const a = v3({ file: bin, files: { type: 'array', maxItems: 3, items: bin }, title: { type: 'string', maxLength: 10 }, count: { type: 'integer' }, tags: { type: 'array', items: { type: 'string' } }, meta: { type: 'object', properties: { a: { type: 'string' } } } }, { encoding: { file: { contentType: 'image/png, image/jpeg' } } });
  ok('3.0 multipart → 본문 행', rows(a) === 'path:id:number!,body:file:File!,body:files:File[],body:title:string,body:count:number,body:tags:string[]', rows(a));
  const rule = (k) => a.input.params.find((p) => p.name === k).rules;
  ok('encoding → 받을 형식 · 개수 · 길이', rule('file')?.accept === 'image/png,image/jpeg' && rule('files')?.maxItems === 3 && rule('title')?.maxLength === 10, [rule('file'), rule('files'), rule('title')]);
  ok('객체 파트는 이름을 알림', /meta 은\(는\) 객체라/.test(notes(a)), notes(a));
  ok('변환한 업로드 API 는 검증 통과', !validateApi(a.input).length, validateApi(a.input));
  const b = v3({ file: { type: 'string', contentMediaType: 'application/octet-stream' }, note: { type: 'string', contentMediaType: 'image/png', contentEncoding: 'base64' }, info: { type: 'string', contentMediaType: 'application/json' } }, {}, 'multipart/form-data', '3.1.0');
  ok('3.1 contentMediaType → File, base64 · JSON 글자는 string', rows(b) === 'path:id:number!,body:file:File!,body:note:string,body:info:string', rows(b));
  for (const type of ['multipart/form-data', 'application/x-www-form-urlencoded']) {
    const r = v3({ file: { type: 'string' } }, {}, type);
    ok(`파일 없는 ${type} → 안내만`, rows(r) === 'path:id:number!' && /파일이 없는 폼 형식/.test(notes(r)), `${rows(r)} ${notes(r)}`);
  }
  const c = v2([{ name: 'file', in: 'formData', type: 'file', required: true }, { name: 'memo', in: 'formData', type: 'string' }]);
  ok('2.0 formData 파일', rows(c) === 'body:file:File!,body:memo:string' && !/공통 헤더/.test(notes(c)), `${rows(c)} ${notes(c)}`);
  const d = v2([{ name: 'memo', in: 'formData', type: 'string' }]);
  ok('2.0 파일 없는 formData → 안내만', rows(d) === '' && /파일이 없는 폼 형식/.test(notes(d)), `${rows(d)} ${notes(d)}`);
  // 검증 — 파일은 본문 · 변경에만
  const up = API_SAMPLES.find((s) => s.name.includes('상품 이미지 등록')).input();
  const file = up.params.find((p) => p.type === 'File');
  ok('예시 검증 통과', !validateApi(up).length, validateApi(up));
  ok('쿼리의 파일은 막음', validateApi({ ...up, params: [{ ...file, in: 'query' }] }).some((x) => x.includes('body 위치')), 'x');
  ok('조회의 파일은 막음', validateApi({ ...up, purpose: 'query' }).some((x) => x.includes('useMutation')), 'x');
  const exampleAlso = buildSpec({ ...up, bodyExample: '{"a":1}' }, settings, 3);
  ok('파일이 있으면 Body 예시를 쓰지 않고 알림', exampleAlso.multipart && exampleAlso.bodyMode === 'rows' && exampleAlso.warnings.some((w) => w.includes('FormData')), exampleAlso.bodyMode);
  ok('이름이 formData 인 값', generateApi({ ...up, params: [...up.params, { ...file, id: 'x', name: 'formData', type: 'string', rules: undefined }] }, settings, 3).files.some((x) => x.code.includes("multipartBody.append('formData', formData)")), 'x');
  ok('낙관적 업데이트는 만들지 않음', typeof cachePlan(buildSpec({ ...up, cacheMode: 'optimistic', cacheTarget: 'fetchProduct' }, settings, 4), []) === 'string', 'x');
  // 목 서버 — 받은 FormData 를 읽어 필수 · 형식 · 크기 · 길이를 검사
  const spec = buildSpec(up, settings, 3);
  const send = async (o) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) fd.append(k, x);
    const req = new Request('http://localhost/api/v1/products/1/images', { method: 'POST', body: fd });
    const text = await readBody(req);
    return checkRequest(up, spec, new URL(req.url), text).map((x) => x.field).join();
  };
  const png = defaultValue('File');
  const cases = [
    ['올바른 파일', { thumbnail: png, images: defaultValue('File[]'), altText: '설명' }, ''],
    ['파일 하나만', { thumbnail: png }, ''],
    ['필수 파일 없음', { altText: 'a' }, 'thumbnail'],
    ['형식 다름', { thumbnail: new File(['x'], 'a.exe') }, 'thumbnail'],
    ['크기 초과', { thumbnail: new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'a.png') }, 'thumbnail'],
    ['파일 자리에 글자', { thumbnail: 'a.png' }, 'thumbnail'],
    ['설명이 김', { thumbnail: png, altText: 'x'.repeat(101) }, 'altText'],
  ];
  for (const [name, o, want] of cases) { const got = await send(o); ok(`목 서버: ${name}`, got === want, `${got || '(통과)'} (기대 ${want || '통과'})`); }
  // API 테스트의 L1 실사용 화면 — 모든 폴더 구조에서 예시 컴포넌트 파일을 찾는다
  for (const structure of ['fsd', 'domain', 'layer', 'flat'])
    for (const [fn, example] of [['uploadProductImages', 'UploadProductImagesExample'], ['fetchProduct', 'ProductExample']]) {
      const files = generateApi(API_SAMPLES.map((s) => s.input()).find((x) => x.fnName === fn), { ...settings, structure }, 1).files;
      ok(`L1 예시 파일 ${structure} ${fn}`, !!exampleFileOf(files, example), files.map((x) => x.path).join());
    }
  if (bad.length) {
    console.error(`   ✘ 파일 업로드 검사 ${n}개 중 ${bad.length}개 실패:`);
    for (const x of bad) console.error(`     - ${x}`);
    process.exit(1);
  }
  console.log(`   ✔ 파일 업로드 검사 ${n}개 통과 (Swagger 2.0 · 3.0 · 3.1 본문 · 검증 · 목 서버의 FormData 검사)`);
}

// 게이트 중계 — 주소가 하나(/__gate/proxy)라 원래 서버의 캐시 헤더를 넘기면 다른 서버 응답이 섞인다 (공개 예시를 바꿔도 첫 문서만 나오던 문제)
{
  const { createServer } = await import('node:http');
  const { createGate } = await import('./gate-core.mjs');
  const listen = (h) => new Promise((r) => { const s = createServer(h); s.listen(0, '127.0.0.1', () => r(s)); });
  const cacheCases = [{ 'cache-control': 'public, max-age=86400', etag: '"a"' }, { expires: new Date(Date.now() + 86400000).toUTCString() }, { 'last-modified': 'Mon, 01 Jan 2024 00:00:00 GMT' }, {}];
  const upstream = await listen((req, res) => { res.writeHead(200, { 'content-type': 'application/json', ...cacheCases[Number(req.url.slice(1))] }); res.end(JSON.stringify({ url: req.url })); });
  const gate = createGate();
  const front = await listen((req, res) => void gate.handle(req, res));
  const bad = [];
  for (const i of cacheCases.keys()) {
    const r = await fetch(`http://127.0.0.1:${front.address().port}/__gate/proxy`, { headers: { 'x-gate-token': gate.token, 'x-gate-url': `http://127.0.0.1:${upstream.address().port}/${i}` } });
    const body = await r.json();
    if (r.headers.get('cache-control') !== 'no-store' || r.headers.has('expires') || body.url !== `/${i}`) bad.push(`${JSON.stringify(cacheCases[i])} → ${r.headers.get('cache-control')}`);
  }
  for (const s of [front, upstream]) { s.closeAllConnections(); s.close(); }
  if (!/fetch\('\/__gate\/proxy',[^\n]*cache: 'no-store'/.test(readFileSync(join(root, 'src/shared/api/gate.ts'), 'utf8'))) bad.push('gateFetch 에 cache: no-store 없음');
  if (bad.length) {
    console.error(`   ✘ 게이트 응답이 브라우저에 캐시됩니다: ${bad.join(' / ')}`);
    process.exit(1);
  }
  console.log(`   ✔ 게이트 응답은 캐시하지 않습니다 (원래 서버 캐시 헤더 ${cacheCases.length}가지)`);
}

// API 코드 패턴 가이드 문서(docs/api-patterns.md)가 화면 내용 · 지금 생성 규칙과 같은지 (예제 코드는 생성기 결과)
const { buildPatternsMd, PATTERNS_MD } = await import('./patterns-md.mjs');
const patternsMd = await buildPatternsMd();
if (readFileSync(PATTERNS_MD, 'utf8') !== patternsMd) {
  console.error('   ✘ docs/api-patterns.md 가 최신이 아닙니다 — npm run docs:patterns 로 다시 만드세요.');
  process.exit(1);
}
console.log('   ✔ API 코드 패턴 가이드 문서가 최신입니다 (예제 코드 = 지금 생성 결과)');
