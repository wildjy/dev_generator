// UI 컴포넌트(3단계) 생성기 검증: 예시 · 1단계 예시 · 2단계 예시 · Swagger 예시 문서의 API × 레벨(1~5) × UI 키트 × 목록 모양 × 폴더 구조
//   입력 화면(변경 API) · 목록 위 검색 조건은 2단계 상태 · 폼 코드(같은 레벨 · 폼 방식 · 화면 상태)를 함께 만들어 그 훅을 가져온다
//   0) 화면 분석(analyzeScreen) 기대값 — 화면 종류 · 페이지 넘김 · 행 key · 이어지는 상세 · 열 역할 · 보임
//   1) 1단계 생성 코드와 함께 실제 라이브러리 · sharedUI 타입으로 tsc — FSD 는 키트 · 모양 전부, 나머지 구조는 레벨마다 하나씩
//      FSD 는 생성 코드의 계층 규칙도 (widgets 가 features · app 을 가져오지 않음, 다른 슬라이스는 공개 API 로만, 화면 슬라이스 index.ts)
//   2) L4 뷰모델 실행 — 빈 값 · 0 · 모르는 코드 (실제 함수를 불러 결과 확인)
//   node scripts/verify-component.mjs [--print]   (npm run verify 가 함께 실행)
import { build } from 'esbuild';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tscParts } from './tsc-parts.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out', 'component');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const print = process.argv.includes('--print');

await build({
  stdin: {
    contents: [
      "export { generateComponent } from './features/component-codegen/lib/generate';",
      "export { validateComponent } from './features/component-codegen/lib/validate';",
      "export { COMPONENT_SAMPLES, COMPONENT_SAMPLE_APIS } from './features/component-codegen/model/samples';",
      "export { cardsOnly, componentFromApi, rowPlan, hasSearchFields, defaultComponentInput, defaultComponentSettings } from './features/component-codegen/model/defaults';",
      "export { analyzeScreen, bulkActions, conditionErrors, linkedSource, matchFields, validateForm, defaultFormSettings, FLAVORS, STORES } from './entities/api';",
      "export { generateForm } from './features/form-codegen/lib/generate';",
      "export { FORM_SAMPLES } from './features/form-codegen/model/samples';",
      "export { API_SAMPLES } from './features/api-codegen/model/samples';",
      "export { generateApiStack } from './features/api-codegen/lib/generate';",
      "export { readOpenApi, toApiInput, uniqueFnNames } from './features/swagger-import';",
      "export { resolveSpec, relativeSpec } from './shared/lib/modulePath';",
      "export { listBody } from './features/api-test/lib/listMock';",
      "export { growBody, exampleRowCount } from './features/api-test/lib/growRows';",
      "export { controlFor } from './entities/api/lib/form/fromApi';",
      "export { filterRules, describeRules } from './features/api-test/lib/filterRows';",
      "export { createRowEdits } from './features/api-test/lib/editRows';",
      "export { createEnv } from './features/api-test/model/env';",
      "export { buildSpec, defaultApiSettings, SHARED_UI_PARTS } from './entities/api';",
      "export { STRUCTURES } from './shared/config/structure';",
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
const m = await import(pathToFileURL(join(out, 'gen.mjs')).href);
const { generateComponent, validateComponent, COMPONENT_SAMPLES, COMPONENT_SAMPLE_APIS, componentFromApi, hasSearchFields, defaultComponentInput, defaultComponentSettings, analyzeScreen, validateForm, defaultFormSettings, FLAVORS, STORES, generateForm, FORM_SAMPLES, API_SAMPLES, generateApiStack, readOpenApi, toApiInput, uniqueFnNames, resolveSpec, relativeSpec, STRUCTURES, bulkActions, createRowEdits, buildSpec, defaultApiSettings } = m;

const apiSettings = {
  apiClientImport: "import apiClient from '@/shared/api';",
  apiClientCall: 'apiClient()',
  typesImportPath: '../model/{domain}.types',
  apiImportPath: '../api',
  stripPrefix: '/api/v1',
};
const settings = defaultComponentSettings();
const write = (p, c) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, c);
};
/** 케이스 안 파일을 가리키는 '@/…' 별칭은 상대경로로 (verify-form 과 같음 — '@/shared/api' · sharedUI 는 tsconfig paths) */
const localize = (file, files) => {
  const has = (p) => files.some((f) => f.path === p);
  return file.code.replace(/from '(@\/[^']+)'/g, (mm, spec) => {
    const t = resolveSpec(file.path, spec, has);
    return t ? `from '${relativeSpec(file.path, t)}'` : mm;
  });
};
const fails = [];

/* ───────── 입력: 3단계 예시 + 1단계 예시의 조회 API + Swagger 예시 문서 ───────── */
const inputs = COMPONENT_SAMPLES.map((s) => ({ name: s.name, input: s.input(), stack: null }));
{
  const all = API_SAMPLES.map((s) => s.input());
  for (const s of API_SAMPLES) {
    const api = s.input();
    const kind = analyzeScreen(api).kind;
    if (kind === 'none') continue;
    const input = { ...defaultComponentInput(), ...componentFromApi(api, all) };
    // 2단계가 만들 수 없는 폼(배열 본문 · 보낼 값 없음 등)의 입력 화면은 검증에서 막힌다 — 케이스에서 뺀다
    if (kind === 'form' && validateForm(input.form).length) continue;
    if (input.withSearch && validateForm(input.form).length) input.withSearch = false;
    inputs.push({ name: `1단계 │ ${s.name}`, input, stack: all.filter((a) => a.purpose === 'query') });
  }
  // 2단계 예시 — 다듬은 입력칸 그대로 (입력 폼 → 입력 화면, 검색 조건 + 목록 응답 → 목록 위 검색 조건)
  for (const s of FORM_SAMPLES) {
    const form = s.input();
    const kind = analyzeScreen(form.api).kind;
    if (kind === 'detail' || kind === 'none') continue;
    const input = { ...defaultComponentInput(), ...componentFromApi(form.api, [form.api], form), openForm: false }; // 열기 버튼 · 화면 상태 방식도 계속 본다
    if (kind === 'list' && !input.withSearch) continue;
    inputs.push({ name: `2단계 │ ${s.name}`, input, stack: [form.api] });
  }
  // 1단계 조회 옵션 · 참/거짓 enabled 조건 — L1 화면은 useQuery 를 직접 쓰므로 옵션이 그대로 들어가야 한다 (아래 "조회 옵션" 검사)
  for (const [kind, re] of [['상세', /주문 상세/], ['목록', /상품 목록/]]) {
    const base = API_SAMPLES.find((s) => re.test(s.name) && s.input().method === 'GET').input();
    const api = { ...base, staleTime: 'Infinity', gcTime: 'Infinity', retry: 'false', refetchInterval: '1000 * 10', keepPrevious: 'on', enabledBy: 'isOpen', enabledByType: 'boolean' };
    inputs.push({ name: `조회 옵션 │ ${kind}`, input: { ...defaultComponentInput(), ...componentFromApi(api, [api]) }, stack: [api], queryOptions: true });
  }
  const doc = readOpenApi(JSON.parse(readFileSync(join(root, 'scripts/fixtures/openapi-sample.json'), 'utf8')));
  const conv = doc.ops.map((op) => toApiInput(doc, op, undefined, { unwrapKey: 'data' }));
  uniqueFnNames(conv.map((c) => c.input));
  const apis = conv.map((c) => ({ ...c.input, url: c.input.url.replace(doc.commonPrefix, '/api/v1') }));
  const list = apis.find((i) => i.method === 'GET' && /\/products(\?|$)/.test(i.url));
  const detail = apis.find((i) => i.method === 'GET' && /\/products\/\{productId\}$/.test(i.url));
  if (!list || !detail) throw new Error('예시 문서에서 상품 목록 · 상세를 찾지 못했습니다.');
  const st = [list, detail];
  inputs.push({ name: 'Swagger │ 상품 목록', input: { ...defaultComponentInput(), ...componentFromApi(list, st) }, stack: st });
  inputs.push({ name: 'Swagger │ 상품 상세', input: { ...defaultComponentInput(), ...componentFromApi(detail, st) }, stack: st });
  // Petstore 꼴 — id 를 required 로 안 적은 문서 · 재귀(자기 자신을 담는) 필드 · 목록 → 상세 (경우의 수 회귀)
  const pet = { type: 'object', required: ['name'], properties: { id: { type: 'integer' }, name: { type: 'string' }, tags: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' } } } }, children: { type: 'array', items: { $ref: '#/components/schemas/Pet' } } } };
  const petDoc = readOpenApi({
    openapi: '3.0.1',
    info: { title: 'pets', version: '1' },
    components: { schemas: { Pet: pet } },
    paths: {
      '/pet/findByTags': { get: { operationId: 'findPetsByTags', parameters: [{ name: 'tags', in: 'query', required: true, schema: { type: 'array', items: { type: 'string' } } }], responses: { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Pet' } } } } } } } },
      '/pet/{petId}': { get: { operationId: 'getPetById', parameters: [{ name: 'petId', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'ok', content: { 'application/json': { schema: { $ref: '#/components/schemas/Pet' } } } } } } },
    },
  });
  const pets = petDoc.ops.map((op) => toApiInput(petDoc, op).input);
  uniqueFnNames(pets);
  inputs.push({ name: 'Swagger │ 펫 목록 (선택 id · 재귀 필드)', input: { ...defaultComponentInput(), ...componentFromApi(pets[0], pets) }, stack: pets });
  // required 를 안 적은 문서 (DummyJSON 꼴) — { products?: 깊은 객체[], total?, skip?, limit? } 목록 · { id?, products?[], total? } 상세 (3.x · 2.0)
  const deepItem = (ver) => ({
    type: 'object',
    properties: {
      id: { type: 'integer' }, title: { type: 'string' }, price: { type: 'number' }, tags: { type: 'array', items: { type: 'string' } },
      dimensions: { type: 'object', properties: { width: { type: 'number' }, height: { type: 'number' } } },
      reviews: { type: 'array', items: { type: 'object', properties: { rating: { type: 'integer' }, comment: { type: 'string' } } } },
      meta: { type: 'object', properties: { createdAt: { type: 'string' }, qr: { type: 'object', properties: { url: { type: 'string' } } } } },
    },
  });
  for (const ver of ['3', '2']) {
    const list = { type: 'object', properties: { products: { type: 'array', items: { $ref: ver === '3' ? '#/components/schemas/Product' : '#/definitions/Product' } }, total: { type: 'integer' }, skip: { type: 'integer' }, limit: { type: 'integer' } } };
    const cart = { type: 'object', properties: { id: { type: 'integer' }, products: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' }, quantity: { type: 'integer' } } } }, total: { type: 'number' }, userId: { type: 'integer' } } };
    const res = (schema) => (ver === '3' ? { 200: { description: 'ok', content: { 'application/json': { schema } } } } : { 200: { description: 'ok', schema } });
    const q = (name) => ({ name, in: 'query', ...(ver === '3' ? { schema: { type: 'integer' } } : { type: 'integer' }) });
    const raw = {
      ...(ver === '3' ? { openapi: '3.0.3', components: { schemas: { Product: deepItem(ver) } } } : { swagger: '2.0', definitions: { Product: deepItem(ver) } }),
      info: { title: 'opt', version: '1' },
      paths: {
        '/products': { get: { tags: ['products'], operationId: 'getAllProducts', parameters: [q('limit'), q('skip')], responses: res(list) } },
        '/carts/{id}': { get: { tags: ['carts'], operationId: 'getCartById', parameters: [{ name: 'id', in: 'path', required: true, ...(ver === '3' ? { schema: { type: 'integer' } } : { type: 'integer' }) }], responses: res(cart) } },
      },
    };
    const d = readOpenApi(raw);
    for (const op of d.ops) {
      const api = toApiInput(d, op).input;
      inputs.push({ name: `Swagger ${ver === '3' ? '3.x' : '2.0'} │ required 없음 ${api.fnName}`, input: { ...defaultComponentInput(), ...componentFromApi(api, [api]) }, stack: [api] });
    }
  }
  // 페이지 정보 묶음 · 개수 · 크기가 모두 선택인 문서
  {
    const d = readOpenApi({ openapi: '3.0.1', info: { title: 'info', version: '1' }, paths: { '/info': { get: { operationId: 'getInfoList', parameters: [{ name: 'page', in: 'query', schema: { type: 'integer' } }], responses: { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' } } } }, pageInfo: { type: 'object', properties: { totalCount: { type: 'integer' }, pageSize: { type: 'integer' } } } } } } } } } } } } });
    const api = toApiInput(d, d.ops[0]).input;
    inputs.push({ name: 'Swagger │ 선택 페이지 정보 묶음', input: { ...defaultComponentInput(), ...componentFromApi(api, [api]) }, stack: [api] });
  }
  // 키가 자유로운 객체(Record) 응답 — 값이 숫자 · 글자 · 객체 · null 섞임 → 키 · 값 목록
  const recDoc = readOpenApi({
    openapi: '3.0.1',
    info: { title: 'rec', version: '1' },
    paths: Object.fromEntries(
      [
        ['inventory', { type: 'integer', format: 'int32' }],
        ['labels', { type: 'string' }],
        ['groups', { type: 'object', properties: { count: { type: 'integer' }, name: { type: 'string' } } }],
        ['flags', { type: 'boolean', nullable: true }],
      ].map(([n, value]) => [`/stats/${n}`, { get: { tags: ['stats'], operationId: `get${n[0].toUpperCase()}${n.slice(1)}`, responses: { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'object', additionalProperties: value } } } } } } }]),
    ),
  });
  for (const op of recDoc.ops) {
    const api = toApiInput(recDoc, op).input;
    inputs.push({ name: `Swagger │ 키 · 값 목록 ${api.fnName}`, input: { ...defaultComponentInput(), ...componentFromApi(api, [api]) }, stack: [api] });
  }
  // 파일 · 이미지 응답 (Blob) — 경로 · 쿼리 인자 있음 / 없음 / enabled 조건, 이미지 · PDF → 이미지 · 파일 화면 (FileView)
  const bin = { type: 'string', format: 'binary' };
  const fileDoc = readOpenApi({
    openapi: '3.0.1',
    info: { title: 'file', version: '1' },
    paths: {
      '/image/{size}': { get: { tags: ['image'], operationId: 'generateImage', parameters: [{ name: 'size', in: 'path', required: true, schema: { type: 'string' } }, { name: 'text', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'img', content: { 'image/png': { schema: bin }, 'image/webp': { schema: bin } } } } } },
      '/logo': { get: { tags: ['image'], operationId: 'getLogo', responses: { 200: { description: 'svg', content: { 'image/svg+xml': {} } } } } },
      '/reports/{reportId}/pdf': { get: { tags: ['reports'], operationId: 'getReportPdf', parameters: [{ name: 'reportId', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'pdf', content: { 'application/pdf': { schema: bin } } } } } },
    },
  });
  for (const op of fileDoc.ops) {
    const api = toApiInput(fileDoc, op).input;
    const kind = analyzeScreen(api).kind;
    if (kind !== 'file') fails.push(`파일 응답 ${api.fnName}: 화면 종류 file 이어야 함 (${kind})`);
    inputs.push({ name: `Swagger │ 이미지 · 파일 ${api.fnName}`, input: { ...defaultComponentInput(), ...componentFromApi(api, [api]) }, stack: [api] });
  }
}
const NESTED = (() => {
  const delivery = { firstStatus: '준비', finalStatus: null, isDelayed: false, codes: ['A', 'B'], place: { city: '서울', floor: 3 } };
  return { totalCount: 45, pageSize: 20, page: 1, items: [{ rank: 1, isMine: true, score: null, delivery, products: [{ sequence: 1, productName: '키보드', delivery }], extra: {}, tags: ['x'], logs: [] }] };
})();
/** 요청에 크기 파라미터가 없는 목록의 응답 모양 → 기대하는 전체 페이지 수 식 (pages 없음 = 페이지 번호를 만들 수 없음) */
const SIZELESS = (() => {
  const rows = [{ id: 1, name: 'a' }, { id: 2, name: 'b' }];
  return [
    { name: 'sizeInResponse', body: { totalCount: 45, pageSize: 20, page: 1, items: rows }, pages: 'Math.ceil(data.totalCount / (data.pageSize || 20))' },
    { name: 'domainCount', body: { orderCount: 2, pageSize: 20, page: 1, myPage: 1, hiddenReason: null, rows }, open: 'rows.length >= (data.pageSize || 20)' },
    { name: 'domainCountText', body: { orderCount: 2, pageSize: 20, page: 1, rows }, pageType: 'string', open: 'rows.length >= (data.pageSize || 20)' },
    { name: 'nestedPages', body: { items: rows, pagination: { page: 1, totalPages: 3, totalCount: 45 } }, pages: 'Math.max(1, data.pagination.totalPages)' },
    { name: 'nestedSize', body: { content: rows, page: { size: 20, number: 0, totalElements: 45 } }, pages: 'Math.ceil(data.page.totalElements / (data.page.size || 20))' },
    { name: 'pageCountName', body: { items: rows, totalPageCount: 3 }, pages: 'Math.max(1, data.totalPageCount)' },
    { name: 'manualSize', body: { totalCount: 45, items: rows }, plan: { pageSize: 15 }, manual: true, pages: 'Math.ceil(data.totalCount / PAGE_SIZE)' },
    { name: 'manualNoPages', body: { totalCount: 45, items: rows }, plan: { noPages: true }, manual: true },
    { name: 'onlyHasNext', body: { hasNext: true, items: rows }, open: 'data.hasNext' },
    { name: 'onlyLast', body: { last: false, content: rows }, open: 'data.last === false' },
    { name: 'nestedHasNext', body: { items: rows, pageInfo: { hasNext: true, page: 1 } }, open: 'data.pageInfo.hasNext' },
    { name: 'nestedOnlySize', body: { items: rows, pageInfo: { pageSize: 20, page: 1 } }, open: 'rows.length >= (data.pageInfo.pageSize || 20)' },
    { name: 'noHint', body: { items: rows }, open: 'rows.length > 0' },
    { name: 'arrayOnly', body: rows, open: 'rows.length > 0' },
    { name: 'sizeNoTotal', body: { items: rows }, query: ['size'], open: 'rows.length >= PAGE_SIZE' },
    { name: 'openNoPages', body: { items: rows }, plan: { noPages: true }, open: null },
  ];
})();
/* 탭 · 정렬 · 더 보기의 경우의 수 — 파라미터 자리(경로 · 쿼리 · 본문) · 타입(숫자 · 배열 · 글자) · 필수 여부 · 선택지 없음 · 페이지 번호형 무한 스크롤 */
{
  const rowsOf = (keys) => JSON.stringify({ totalCount: 7, items: [1, 2].map((i) => Object.fromEntries(keys.map((k) => [k, k === 'id' ? i : `${k}${i}`]))) });
  const P = (name, o = {}) => ({ id: `t-${name}`, name, type: 'string', in: 'query', required: false, desc: '', ...o });
  const paging = [P('page', { type: 'number' }), P('size', { type: 'number' })];
  const opts = (...v) => v.map((value) => ({ value, label: `이름 ${value}` }));
  const mk = (name, url, params, plan, api = {}) => {
    const a = { ...COMPONENT_SAMPLE_APIS.fetchProducts, url: `GET https://api.example.com/api/v1${url}`, fnName: name, typeName: `${name[0].toUpperCase()}${name.slice(1)}Page`, responseExample: rowsOf(['id', 'name']), unwrapKey: '', params, ...api };
    delete a.schema;
    const base = componentFromApi(a, [a]);
    const input = { ...defaultComponentInput(), ...base, ...plan };
    if (input.withSearch) input.withSearch = hasSearchFields(a, input.form, [input.tabs?.param, input.sort?.param]);
    inputs.push({ name: `탭 · 정렬 │ ${name}`, input, stack: [a] });
  };
  const q = (...n) => `?${n.map((x) => `${x}={${x}}`).join('&')}`;
  mk('numberTab', `/a${q('categoryId', 'page', 'size')}`, [P('categoryId', { type: 'number' }), ...paging], { tabs: { param: 'categoryId', options: opts('1', '2') } });
  mk('arrayTab', `/b${q('states', 'page', 'size')}`, [P('states', { type: 'string[]' }), ...paging], { tabs: { param: 'states', options: opts('A', 'B') } });
  mk('requiredTab', `/c${q('state', 'page', 'size')}`, [P('state', { required: true }), ...paging], { tabs: { param: 'state', options: opts('A', 'B') } });
  mk('pathTab', `/d/{group}/items${q('sort', 'page', 'size')}`, [P('group', { in: 'path', required: true }), P('sort'), ...paging], { tabs: { param: 'group', options: opts('A', 'B') }, sort: null });
  mk('requiredCondition', `/shops/{shopId}/items${q('state', 'sort', 'keyword', 'page', 'size')}`, [P('shopId', { in: 'path', required: true, type: 'number' }), P('state'), P('sort'), P('keyword'), ...paging], { tabs: { param: 'state', options: opts('A', 'B') }, sort: { param: 'sort', options: opts('x', 'y') } });
  mk('moreByPage', `/e${q('state', 'keyword', 'page', 'size')}`, [P('state'), P('keyword'), ...paging], { tabs: { param: 'state', options: opts('A', 'B') }, more: true }, { infinite: 'page', infiniteParam: 'page' });
  mk('moreOnlyPage', `/f${q('page')}`, [P('page', { type: 'number' })], { more: true, autoMore: true }, { infinite: 'page', infiniteParam: 'page' });
  // 요청에 크기가 없는 목록 — 응답의 크기 · 묶음 안의 페이지 정보 · 업무 이름의 전체 개수 · 직접 적은 개수 (예시: 행 2개)
  for (const x of SIZELESS) mk(x.name, `/s/${x.name}${q('state', 'page', ...(x.query ?? []))}`, [P('state'), P('page', { type: x.pageType ?? 'number' }), ...(x.query ?? []).map((nm) => P(nm, { type: 'number' }))], x.plan ?? {}, { responseExample: JSON.stringify(x.body), ...x.api });
  // 행 안에 객체 · 하위 목록이 있는 목록 — 2단계 결과 화면처럼 안쪽 값까지 (값이 늘 null · 빈 객체 · 빈 목록 · 섞인 null 포함)
  mk('nestedRows', `/n${q('page')}`, [P('page', { type: 'number' })], {}, { responseExample: JSON.stringify(NESTED) });
  mk('nestedOptional', `/n2${q('page')}`, [P('page', { type: 'number' })], {}, { responseExample: JSON.stringify({ ...NESTED, items: [{ rank: 1, delivery: null, products: null }, NESTED.items[0]] }) });
  // 페이지 번호를 끈 목록 — 첫 페이지 값(숫자 · 글자 · 필수)만 보낸다
  mk('noPagesNumber', `/i${q('state', 'page', 'size')}`, [P('state'), ...paging], { tabs: { param: 'state', options: opts('A', 'B') }, noPages: true });
  mk('noPagesText', `/j${q('keyword', 'page', 'size')}`, [P('keyword'), P('page', { required: true }), P('size', { type: 'number', required: true })], { noPages: true });
  mk('noPagesBare', `/k${q('page', 'size')}`, paging, { noPages: true });
  // 필드 · 방향을 따로 받는 정렬 + 건너뛸 개수로 넘기는 페이지 (limit · skip · sortBy · order)
  const N = { type: 'number' };
  const skipBody = { responseExample: JSON.stringify({ products: [{ id: 1, title: 'b', price: 10, createdAt: '2026-12-01T00:00:00' }, { id: 2, title: 'a', price: 20, createdAt: '2026-12-02T00:00:00' }], total: 2, skip: 0, limit: 30 }) };
  const pair = (param, asc = 'asc', desc = 'desc') => ({ sort: { param, options: [{ value: 'price', label: '낮은 가격순', dir: asc }, { value: 'price', label: '높은 가격순', dir: desc }] } });
  const skipParams = [P('limit', N), P('skip', N), P('select'), P('sortBy'), P('order'), P('delay', N), P('modifiedAfter')];
  mk('dirSkip', `/u${q('limit', 'skip', 'select', 'sortBy', 'order', 'delay', 'modifiedAfter')}`, skipParams, pair('sortBy'), skipBody);
  mk('dirSkipNoPages', `/u${q('limit', 'skip', 'sortBy', 'order')}`, [P('limit', N), P('skip', N), P('sortBy'), P('order')], { ...pair('sortBy'), noPages: true }, skipBody);
  mk('dirEnum', `/v${q('orderBy', 'direction', 'page', 'size')}`, [P('orderBy', { enum: ['id', 'price'] }), P('direction', { enum: ['ASC', 'DESC'] }), ...paging], {}, skipBody);
  mk('dirRequired', `/w${q('limit', 'offset', 'sort_by', 'sort_order')}`, [P('limit', { ...N, required: true }), P('offset', { required: true }), P('sort_by', { required: true }), P('sort_order', { required: true })], { ...pair('sort_by'), withSearch: false }, skipBody);
  mk('dirTab', `/u${q('state', 'limit', 'skip', 'sortBy', 'order')}`, [P('state'), P('limit', N), P('skip', N), P('sortBy'), P('order')], { ...pair('sortBy'), tabs: { param: 'state', options: opts('A', 'B') } }, skipBody);
  // 본문(JSON)으로 받는 조회 — 붙여 넣은 예시 (page: 0 = 0부터 세는 서버) · 묶음 필드는 body 로 그대로 받는다
  const post = (body) => ({ method: 'POST', url: 'POST https://api.example.com/api/v1/items/search', purpose: 'query', bodyExample: JSON.stringify(body) });
  mk('bodyPaste', '', [], { ...pair('sortBy'), withSearch: false }, { ...skipBody, ...post({ page: 0, size: 20, sortBy: 'price', order: 'asc', range: { min: 1 } }) });
  mk('bodyOnlyOwn', '', [], { ...pair('sortBy'), withSearch: false }, { ...skipBody, ...post({ page: 1, size: 20, sortBy: 'price', order: 'asc' }) });
  mk('orderAlone', `/y${q('order', 'page', 'size')}`, [P('order'), ...paging], { sort: { param: 'order', options: opts('x', 'y') } });
  // 전부 돌려주는 목록 — 화면에서 나눈다 (조건 없음 · 탭 · 정렬 · 응답이 배열 그대로 · 끔). 서버가 자르는 목록은 나누지 않는다
  mk('wholePlain', '/l', [], { pageSize: 10 });
  mk('wholeTab', `/m${q('state', 'keyword', 'sort')}`, [P('state'), P('keyword'), P('sort')], { tabs: { param: 'state', options: opts('A', 'B') }, sort: { param: 'sort', options: opts('x', 'y') } });
  mk('wholeArray', `/n${q('keyword')}`, [P('keyword')], {}, { responseExample: JSON.stringify([{ id: 1, name: 'a' }, { id: 2, name: 'b' }]) });
  mk('wholeOff', '/o', [], { clientPages: false });
  mk('cutByLimit', `/r${q('limit')}`, [P('limit', { type: 'number' })], { clientPages: true });
  mk('cutByOffset', `/s${q('offset')}`, [P('offset', { type: 'number' })], { clientPages: true });
  mk('cutNoTotal', `/t${q('page', 'size')}`, paging, { clientPages: true }, { responseExample: JSON.stringify({ items: [{ id: 1, name: 'a' }] }) });
  mk('sortOnly', `/g${q('sort')}`, [P('sort', { required: true })], { sort: { param: 'sort', options: opts('x', "it's") } });
  mk('requiredPaging', `/h${q('keyword', 'sort', 'page', 'size')}`, [P('keyword'), P('sort', { required: true, enum: ['x', 'y'] }), P('page', { type: 'number', required: true }), P('size', { type: 'number', required: true })], {});
}
/* 수정 화면의 지금 값 · 확인 창의 경우의 수 — 경로 이름이 다름 · 주소 앞부분만 같음 · 이름 바꾼 경로 · 타입 다름 · 비어 있을 수 있는 값 · 응답에 없는 값 */
const sourceCases = {};
{
  const A = COMPONENT_SAMPLE_APIS;
  const P = (name, type = 'number', o = {}) => ({ id: `s-${name}`, name, type, in: 'path', required: true, desc: name, ...o });
  const url = (m, u) => `${m} https://api.example.com/api/v1${u}`;
  const get = (fnName, u, params, body, o = {}) => ({ ...A.fetchProduct, fnName, typeName: `${fnName[0].toUpperCase()}${fnName.slice(1)}Data`, url: url('GET', u), params, unwrapKey: '', schema: undefined, responseExample: JSON.stringify(body), ...o });
  const put = (fnName, u, params, body, method = 'PUT') => ({ ...A.updateProduct, fnName, typeName: `${fnName[0].toUpperCase()}${fnName.slice(1)}Done`, method, url: url(method, u), params, bodyExample: body ? JSON.stringify(body) : '' });
  const add = (name, api, stack, patch) => {
    const input = { ...defaultComponentInput(), ...componentFromApi(api, stack) };
    if (patch) input.form = { ...input.form, fields: input.form.fields.map((f) => (patch[f.name] ? { ...f, ...patch[f.name] } : f)) };
    sourceCases[name] = input;
    inputs.push({ name: `수정 │ ${name}`, input, stack });
  };
  const full = { name: 'a', price: 1, onSale: true, tags: ['x'], codes: [1], releaseDate: '2026-12-24', address: { city: 'b', zip: 'c' }, password: 'p', memo: 'm' };
  const shape = (o) => ({ kind: 'object', fields: o });
  const prim = (t) => ({ kind: 'prim', t });
  const F = (key, sh, optional = false) => ({ key, shape: sh, optional });
  const orNull = (sh) => ({ kind: 'union', options: [sh, { kind: 'null' }] });
  const got = { ...full, releaseDate: '2026-12-24T09:00:00' };
  delete got.password;
  delete got.memo;
  const maybe = shape([F('name', orNull(prim('string'))), F('price', prim('number'), true), F('onSale', orNull(prim('boolean'))), F('tags', orNull({ kind: 'array', item: prim('string') })), F('codes', { kind: 'array', item: prim('number') }, true), F('releaseDate', prim('string'), true), F('address', orNull(shape([F('city', prim('string')), F('zip', orNull(prim('string')))])))]);
  const checks = { tags: { control: 'checks', options: 'x, y' }, releaseDate: { control: 'date' } };
  add('모든 값 모양', put('updateFull', '/things/{thingId}', [P('thingId')], full), [get('getFull', '/things/{thingId}', [P('thingId')], got)], checks);
  add('비어 있을 수 있는 응답', put('updateMaybe', '/things/{thingId}', [P('thingId')], full), [get('getMaybe', '/things/{thingId}', [P('thingId')], got, { schema: { response: { shape: maybe, example: JSON.stringify(got) } } })], checks);
  add('경로 이름이 다름', put('updateNote', '/notes/{id}', [P('id')], { title: 'a' }), [get('getNote', '/notes/{noteId}', [P('noteId')], { noteId: 1, title: 'a' })]);
  add('경로 타입이 다름', put('updateDoc', '/docs/{docId}', [P('docId', 'string')], { title: 'a' }), [get('getDoc', '/docs/{docId}', [P('docId')], { docId: 1, title: 'a' })]);
  add('앞부분만 같은 주소', put('updatePrice', '/things/{thingId}/price', [P('thingId')], { price: 1 }, 'PATCH'), [get('getThing', '/things/{thingId}', [P('thingId')], { price: 1, name: 'a' })]);
  add('이름 바꾼 경로', put('updateCode', '/codes/{code}', [P('code', 'string')], { code: 'A', label: 'a' }), [get('getCode', '/codes/{code}', [P('code', 'string')], { code: 'A', label: 'a' })]);
  add('경로 두 개', put('updateLine', '/orders/{orderId}/lines/{lineId}', [P('orderId', 'string'), P('lineId')], { quantity: 1 }), [get('getLine', '/orders/{orderId}/lines/{lineId}', [P('orderId', 'string'), P('lineId')], { quantity: 1 })]);
  add('POST 수정', put('updateByPost', '/things/{thingId}', [P('thingId')], { name: 'a' }, 'POST'), [get('getForPost', '/things/{thingId}', [P('thingId')], { name: 'a', price: 1 })]);
  add('짝 없음: 목록 응답', put('updateA', '/a/{id}', [P('id')], { name: 'a' }), [get('getA', '/a/{id}', [P('id')], [{ name: 'a' }])]);
  add('짝 없음: 겹치는 값이 없음', put('updateB', '/b/{id}', [P('id')], { name: 'a' }), [get('getB', '/b/{id}', [P('id')], { total: 1 })]);
  add('짝 없음: 필수 쿼리', put('updateC', '/c/{id}', [P('id')], { name: 'a' }), [get('getC', '/c/{id}?lang={lang}', [P('id'), P('lang', 'string', { in: 'query' })], { name: 'a' })]);
  add('짝 없음: 등록', put('createD', '/d/{id}/reviews', [P('id')], { name: 'a' }, 'POST'), [get('getD', '/d/{id}', [P('id')], { name: 'a' })]);
  add('확인 창: 주문 취소', { ...put('cancelOrder', '/orders/{orderId}/cancel', [P('orderId', 'string')], null, 'POST'), description: '주문 취소 — 배송 전만' }, []);
  add('확인 창 없음: 공개', { ...put('publishThing', '/things/{thingId}/publish', [P('thingId')], null, 'POST'), description: '상품 공개' }, []);
}
/* 체크박스 · 일괄 처리의 경우의 수 — [이름, 목록 값, 변경 API, 기대(many · conv · pick) 또는 null] */
const bulkCases = [];
{
  const A = COMPONENT_SAMPLE_APIS;
  const url = (m, u) => `${m} https://api.example.com/api/v1${u}`;
  const P = (name, where, type = 'number', o = {}) => ({ id: `b-${name}`, name, type, in: where, required: true, desc: name, ...o });
  const act = (fnName, method, u, params, body, o = {}) => ({ ...A.deleteProduct, fnName, typeName: `${fnName[0].toUpperCase()}${fnName.slice(1)}Done`, method, url: url(method, u), params, bodyExample: body ? JSON.stringify(body) : '', ...o });
  const plain = (row, o = {}) => ({ ...A.fetchProducts, fnName: 'getThings', typeName: 'ThingPage', url: url('GET', '/products'), params: [], unwrapKey: '', schema: undefined, responseExample: JSON.stringify([row]), ...o });
  const num = plain({ id: 1, name: 'a', status: 'ON' });
  const code = plain({ productId: 'P-1', name: 'a' });
  const maybe = { ...num, schema: { response: { example: num.responseExample, shape: { kind: 'array', item: { kind: 'object', fields: [{ key: 'id', optional: true, shape: { kind: 'prim', t: 'number' } }, { key: 'name', optional: false, shape: { kind: 'prim', t: 'string' } }] } } } } };
  const ON = { enum: ['ON', 'OFF'] };
  const add = (name, list, api, want, patch = {}) => {
    bulkCases.push({ name, list, api, want });
    if (want) inputs.push({ name: `일괄 │ ${name}`, input: { ...defaultComponentInput(), ...componentFromApi(list, [list]), withSearch: false, bulk: api, ...patch }, stack: [list, api] });
  };
  add('행마다 삭제', num, A.deleteProduct, 'each');
  add('페이지 · 검색 조건 있는 목록', A.fetchProducts, A.deleteProduct, 'each', { withSearch: true });
  add('쿼리 ids 로 삭제', num, act('deleteThings', 'DELETE', '/products?ids={ids}', [P('ids', 'query', 'number[]')]), 'many');
  add('본문 행 ids 로 삭제', num, act('deleteBulk', 'POST', '/products/bulk-delete', [P('ids', 'body', 'number[]')]), 'many');
  add('본문 예시 productIds', num, act('deleteByBody', 'POST', '/products/bulk-delete', [], { productIds: [1, 2] }), 'many');
  add('본문 예시 + 상태', num, act('changeThings', 'PATCH', '/products/status', [P('ids', 'body', 'number[]'), P('status', 'body', 'string', ON)]), 'many pick');
  add('행마다 상태 변경', num, act('changeThing', 'PATCH', '/products/{productId}/status', [P('productId', 'path'), P('status', 'body', 'string', ON)]), 'each pick');
  add('행마다 상태 변경 (쿼리)', num, act('changeByQuery', 'PATCH', '/products/{id}/status?status={status}', [P('id', 'path'), P('status', 'query', 'string', { ...ON, required: false })]), 'each pick');
  add('숫자 선택지', num, act('changeLevel', 'PATCH', '/products/level', [P('ids', 'body', 'number[]'), P('level', 'body', 'number', { enum: [1, 2] })]), 'many pick');
  add('행마다 처리 (고를 값 없음)', num, act('hideThing', 'POST', '/products/{id}/hide', [P('id', 'path')], null, { description: '숨기기' }), 'each');
  add('글자 ID → 숫자', code, act('deleteNum', 'DELETE', '/products/{productId}', [P('productId', 'path')]), 'each Number');
  add('숫자 ID → 글자 목록', num, act('deleteText', 'POST', '/products/bulk-delete', [P('ids', 'body', 'string[]')]), 'many String');
  add('ID 가 없을 수 있는 행', maybe, A.deleteProduct, 'each');
  add('짝 없음: 다른 자원', num, act('deleteOrder', 'DELETE', '/orders/{orderId}', [P('orderId', 'path')], null, { domain: 'order' }), null);
  add('짝 없음: 흔한 id 인데 다른 주소', num, act('deleteReview', 'DELETE', '/reviews/{id}', [P('id', 'path')]), null);
  add('짝 없음: 모르는 필수 값', num, act('renameThings', 'PATCH', '/products/name', [P('ids', 'body', 'number[]'), P('name', 'body', 'string')]), null);
  add('짝 없음: 상품 수정', num, A.updateProduct, null);
  add('짝 없음: 등록', num, A.createProduct, null);
  add('짝 없음: 조회', num, A.fetchProduct, null);
  add('짝 없음: 행 ID 가 없음', plain({ name: 'a' }), A.deleteProduct, null);
}

/* 수정 화면 + 파일 — 지금 값은 글자 칸만 채우고, 저장하면 파일 칸을 비운다 (선택 · 필수 · 여러 개) */
{
  const A = COMPONENT_SAMPLE_APIS;
  const P = (name, o = {}) => ({ id: `f-${name}`, name, type: 'string', in: 'body', required: true, desc: '', ...o });
  const url = 'https://api.example.com/api/v1/banners/{bannerId}';
  const id = P('bannerId', { in: 'path', type: 'number' });
  const get = { ...A.fetchProduct, url: `GET ${url}`, fnName: 'getBanner', typeName: 'Banner', domain: 'banner', params: [id], responseExample: JSON.stringify({ bannerId: 1, title: '여름 할인', order: 2, imageUrl: 'https://example.com/a.png' }), unwrapKey: '' };
  const put = { ...A.updateProduct, url: `PUT ${url}`, fnName: 'updateBanner', typeName: 'BannerSaved', domain: 'banner', invalidateKeys: '', bodyExample: '', params: [id, P('title'), P('order', { type: 'number' }), P('image', { type: 'File', required: false, rules: { accept: 'image/*' } }), P('attachments', { type: 'File[]', required: false })] };
  delete get.schema;
  delete put.schema;
  inputs.push({ name: '수정 │ 파일이 있는 수정 화면', input: { ...defaultComponentInput(), ...componentFromApi(put, [get, put]) }, stack: [get, put] });
}

/* 조건 규칙의 경우의 수 — 비어 있을 수 있는 필드 · 중첩 · 참거짓 · 숫자, 끄기 · 숨기기, 화면 종류마다 오류 번호별 안내 */
const ERRORS = [
  { status: 404, text: "없는 '항목'", server: false, act: 'back' },
  { status: 403, text: '권한 없음', server: false, act: 'none' },
  { status: 422, text: '지금은 볼 수 없음', server: true, act: 'none' },
  { status: 409, text: '잠시 뒤에', server: false, act: 'retry' },
];
{
  const A = COMPONENT_SAMPLE_APIS;
  const prim = (t, o = {}) => ({ kind: 'prim', t, ...o });
  const F = (key, shape, optional = false) => ({ key, shape, optional });
  const orNull = (sh) => ({ kind: 'union', options: [sh, { kind: 'null' }] });
  const example = { id: 1, status: 'ON', level: 2, locked: true, delivery: { state: 'READY' } };
  const obj = { kind: 'object', fields: [F('id', prim('number')), F('status', orNull(prim('string', { enum: ['ON', 'OFF'] })), true), F('level', prim('number')), F('locked', prim('boolean'), true), F('delivery', orNull({ kind: 'object', fields: [F('state', prim('string'))] }), true)] };
  const one = { ...A.fetchProduct, fnName: 'getThing', typeName: 'Thing', responseExample: JSON.stringify(example), schema: { response: { example: JSON.stringify(example), shape: obj } } };
  const many = (o) => ({ ...A.fetchProducts, fnName: 'getThings', typeName: 'ThingPage', url: 'GET https://api.example.com/api/v1/products', params: [], unwrapKey: '', responseExample: JSON.stringify([example]), schema: { response: { example: JSON.stringify([example]), shape: { kind: 'array', item: o } } } });
  const idMaybe = { ...obj, fields: obj.fields.map((f) => (f.key === 'id' ? { ...f, optional: true } : f)) };
  const add = (name, api, patch) => inputs.push({ name: `조건 │ ${name}`, input: { ...defaultComponentInput(), ...componentFromApi(api, [api]), withSearch: false, ...patch }, stack: [api, ...(patch.bulk ? [patch.bulk] : [])] });
  const rule = (field, values, o = {}) => ({ field, values, reason: '', ...o });
  add('상세: 비어 있을 수 있는 상태 · 중첩', one, { rules: { edit: rule('status', 'OFF'), remove: rule('delivery.state', 'SENT, DONE', { reason: "배송 '중'" }) }, notice: { field: 'delivery.state', items: [{ value: 'READY', text: "준비 '중' \\ 끝", tone: 'info' }, { value: '', text: '', tone: 'info' }] }, errors: ERRORS });
  add('상세: 참거짓 · 숫자 · 숨기기', one, { rules: { edit: rule('locked', 'true', { hide: true }), remove: rule('level', '2, 3') }, notice: { field: 'level', items: [{ value: '2', text: '둘', tone: 'warn' }, { value: '-1', text: '음수', tone: 'error' }] } });
  add('상세: 삭제만', one, { rules: { remove: rule('status', 'OFF') } });
  add('상세: 오류만 · 요약 카드', one, { summary: true, errors: ERRORS });
  add('목록: 끄기 (참거짓)', many(obj), { bulk: A.deleteProduct, rules: { bulk: rule('locked', 'true') } });
  add('목록: 숨기기 (중첩) · 오류', many(obj), { bulk: A.deleteProduct, rules: { bulk: rule('delivery.state', 'SENT', { hide: true }) }, errors: ERRORS });
  add('목록: 비어 있을 수 있는 ID', many(idMaybe), { bulk: A.deleteProduct, rules: { bulk: rule('status', 'OFF') } });
  add('목록: 일괄 처리를 끄면 조건도 없음', many(obj), { rules: { bulk: rule('status', 'OFF') } });
  add('목록: 전부 받아 화면에서 나누기', many(obj), { bulk: A.deleteProduct, clientPages: true, rules: { bulk: rule('status', 'OFF') } });
  add('목록: 받은 목록 안에서 찾기 · 나누기 · 일괄 처리', { ...many({ ...obj, fields: [...obj.fields, F('name', prim('string')), F('memo', orNull(prim('string')), true)] }) }, { bulk: A.deleteProduct, clientPages: true, clientSearch: true });
  add('목록: 받은 목록 안에서 찾기 (한 번에 보임 · 검색 인자와 함께)', { ...many({ ...obj, fields: [...obj.fields, F('name', prim('string'))] }), url: 'GET https://api.example.com/api/v1/products?keyword={keyword}', params: [{ name: 'keyword', type: 'string', in: 'query', required: false, desc: '' }] }, { clientPages: false, clientSearch: true });
  const file = inputs.find((i) => /이미지 · 파일/.test(i.name));
  inputs.push({ ...file, name: '조건 │ 파일: 오류', input: { ...file.input, errors: ERRORS } });
  const edit = inputs.find((i) => /^수정 │ 모든 값 모양$/.test(i.name));
  inputs.push({ ...edit, name: '조건 │ 수정 화면: 오류', input: { ...edit.input, errors: ERRORS } });
  const more = inputs.find((i) => i.input.more && analyzeScreen(i.input.api).kind === 'list');
  inputs.push({ ...more, name: '조건 │ 더 보기: 오류', input: { ...more.input, errors: ERRORS } });
}

/** 상세 조회 응답에 없는 입력칸이 있는 입력 → 경고에 적힐 이름 */
const MISSING_FIELDS = [
  [/PUT · 변경 │ 상품 전체 수정/, 'categoryId'],
  [/필수 · 상태 변경 \(enum body/, '변경 사유'],
  [/^(조건 │ 수정 화면: 오류|수정 │ 모든 값 모양)$/, 'password, memo'],
  [/^수정 │ (모든 값 모양|비어 있을 수 있는 응답)$/, 'password, memo'],
];
for (const it of inputs) {
  const errs = validateComponent(it.input);
  if (errs.length) fails.push(`${it.name}: 입력 검증 실패 — ${errs.join(' / ')}`);
}

/* ───────── 0) 화면 분석 기대값 ───────── */
{
  const A = COMPONENT_SAMPLE_APIS;
  const col = (a, key) => a.columns.find((c) => c.key === key);
  const expect = (name, ok, got) => ok || fails.push(`분석 │ ${name} — ${got}`);
  const o = analyzeScreen(A.fetchOrders, [A.fetchOrders]);
  expect('주문 목록: 목록 · 페이지 번호(totalPages)', o.kind === 'list' && o.paging === 'pages' && o.totalPagesKey === 'totalPages' && o.pageParam?.name === 'page', `${o.kind} / ${o.paging}`);
  expect('주문 목록: status = 상태 · 선택지 4 · 색', col(o, 'status')?.role === 'status' && col(o, 'status').options.map((x) => x.tone).join() === 'amber,blue,blue,red', JSON.stringify(col(o, 'status')));
  expect('주문 목록: orderId 는 글자 식별자라 보임', col(o, 'orderId')?.role === 'id' && col(o, 'orderId').show, JSON.stringify(col(o, 'orderId')));
  expect('주문 목록: orderedAt 날짜 · ordererEmail 메일 · memo 긴 글(숨김)', col(o, 'orderedAt')?.role === 'date' && col(o, 'ordererEmail')?.role === 'email' && col(o, 'memo')?.role === 'longText' && !col(o, 'memo').show, o.columns.map((c) => `${c.key}:${c.role}`).join(' '));
  expect('주문 목록: 검색 후보 keyword → search', o.search.some((s) => s.name === 'keyword' && s.control === 'search') && !o.search.some((s) => s.name === 'page' || s.name === 'size'), JSON.stringify(o.search));
  for (const x of SIZELESS) {
    const api = inputs.find((i) => i.name.endsWith(`│ ${x.name}`)).input.api;
    const r = analyzeScreen(api, [api]);
    expect(`크기 없는 요청 ${x.name}`, r.kind === 'list' && r.paging === 'pages' && !!r.openEnd === ('open' in x) && !!r.manualSize === !!x.manual, `${r.paging} / ${r.totalKey} / ${r.respSizeKey} / ${r.manualSize}`);
    expect(`크기 없는 요청 ${x.name}: 무한 스크롤을 켜면`, componentFromApi({ ...api, infinite: 'page', infiniteParam: 'page' }, [api]).more === (!!x.manual || 'open' in x), '더 보기 기본값');
  }
  // 모두 보이기 — 행 바로 아래 값이 전부 켜지고, 단순 값 → 객체 · 하위 목록 순서
  const nest = inputs.find((i) => i.name.endsWith('│ nestedRows')).input;
  expect('모두 보이기: 켜진 열 · 순서', nest.fullRows && nest.columns.filter((c) => c.show).map((c) => c.key).join() === 'rank,isMine,score,tags,logs,delivery,products,extra', nest.columns.map((c) => `${c.show ? '' : '-'}${c.key}`).join());
  expect('모두 보이기: 카드로만', m.cardsOnly(nest) && !m.cardsOnly({ ...nest, fullRows: undefined }) && !m.cardsOnly({ ...nest, columns: nest.columns.map((c) => ({ ...c, show: c.key === 'rank' })) }), '표 · 카드 판단');
  expect('예시는 줄인 열', COMPONENT_SAMPLES.every((s) => !s.input().fullRows), '예시가 모두 보이기');
  expect('단순한 목록은 표 그대로 · 숫자 id 도 보임', (() => { const v = inputs.find((i) => i.name.endsWith('│ sizeInResponse')).input; return v.fullRows && !m.cardsOnly(v) && v.columns.every((c) => c.show); })(), 'sizeInResponse');
  for (const level of [1, 2, 3, 4, 5]) {
    const code = (v, shape) => generateComponent(v, settings, level, { kit: 'tailwind', shape }, 'fsd').files.map((f) => f.code).join('\n');
    const full = code(nest, 'table');
    expect(`모두 보이기 L${level}: 표 탭도 같은 카드`, full === code(nest, 'cards') && !full.includes('<table'), '표가 있음');
    expect(`모두 보이기 L${level}: 참 · 거짓 표기가 하나`, !full.includes("'아니오'"), '예 / 아니오가 섞임');
    const missing = ['firstStatus', 'finalStatus', 'isDelayed', 'codes', 'city', 'floor', 'sequence', 'productName'].filter((k) => !full.includes(`>${k}</dt>`));
    expect(`모두 보이기 L${level}: 안쪽 값이 모두 있음`, !missing.length, missing.join());
    const old = { ...nest, ...m.rowPlan(analyzeScreen(nest.api), false) };
    expect(`줄인 열 L${level}: 표 그대로`, code(old, 'table').includes('<table') && !code(old, 'table').includes('wide'), '표가 없음');
  }
  // required 를 안 적은 문서 — 묶음 · 개수 · 크기가 모두 선택
  const optDoc = readOpenApi({ openapi: '3.0.1', info: { title: 'o', version: '1' }, paths: { '/o': { get: { operationId: 'getO', parameters: [{ name: 'page', in: 'query', schema: { type: 'integer' } }], responses: { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' } } } }, pageInfo: { type: 'object', properties: { totalCount: { type: 'integer' }, pageSize: { type: 'integer' } } } } } } } } } } } } });
  const opt = analyzeScreen(toApiInput(optDoc, optDoc.ops[0]).input);
  expect('선택 묶음 pageInfo', opt.metaKey === 'pageInfo' && opt.metaOptional && opt.totalOptional && opt.respSizeKey === 'pageSize', JSON.stringify([opt.metaKey, opt.metaOptional, opt.respSizeKey]));
  const p = analyzeScreen(A.fetchProducts, [A.fetchProducts, A.fetchProduct]);
  expect('상품 목록: 개수 ÷ 크기 페이지', p.paging === 'pages' && p.sizeParam?.name === 'size' && p.totalKey === 'totalCount', `${p.paging} ${p.sizeParam?.name}`);
  expect('상품 목록: 숫자 id 숨김 · 썸네일 이미지 · category.name 보임 · category 묶음 숨김', !col(p, 'id').show && col(p, 'thumbnailUrl')?.role === 'image' && col(p, 'category.name')?.show && !col(p, 'category')?.show, p.columns.map((c) => `${c.show ? '' : '-'}${c.key}:${c.role}`).join(' '));
  expect('상품 목록: 상세 fetchProduct 로 id', p.detail?.fnName === 'fetchProduct' && p.detail.field === 'id', JSON.stringify(p.detail));
  expect('상품 목록: 열 순서 이미지 → 제목', p.columns.filter((c) => c.show).map((c) => c.key).slice(0, 2).join() === 'thumbnailUrl,name', p.columns.map((c) => c.key).join());
  const d = analyzeScreen(A.fetchProduct, [A.fetchProducts, A.fetchProduct]);
  expect('상품 상세: 상세 · 응답 순서 · 묶음 · 하위 목록', d.kind === 'detail' && d.columns[0].key === 'id' && col(d, 'category')?.role === 'object' && col(d, 'options')?.role === 'list' && col(d, 'homepage')?.role === 'link', d.columns.map((c) => `${c.key}:${c.role}`).join(' '));
  const all = API_SAMPLES.map((s) => s.input());
  const byName = (re) => all.find((a) => re.test(a.fnName));
  const dep = analyzeScreen(all.find((a, i) => /종속 조회/.test(API_SAMPLES[i].name)), all);
  expect('종속 조회: 다른 도메인의 상세와 잇지 않음', !dep.detail || dep.detail.field !== 'productId', JSON.stringify(dep.detail));
  const mut = analyzeScreen(byName(/^create|^update|^delete|^login/));
  expect('변경 API: 입력 화면', mut.kind === 'form' && /입력 화면/.test(mut.why[0]), mut.why.join());
  const os = componentFromApi(A.fetchOrders, [A.fetchOrders]);
  expect('주문 목록: 검색 조건 켬 (keyword · 페이지 · 크기 중 keyword 만 입력칸)', os.withSearch && os.form?.kind === 'search', `${os.withSearch} ${os.form?.kind}`);
  const ps = componentFromApi(A.fetchProducts, [A.fetchProducts]);
  expect('상품 목록: categoryId 가 조건 → 검색 조건 켬', ps.withSearch, String(ps.withSearch));
  const onlyPaging = { ...A.fetchProducts, url: 'GET https://api.example.com/api/v1/products?page={page}&size={size}', params: A.fetchProducts.params.filter((p) => p.name !== 'categoryId') };
  expect('페이지 · 크기뿐인 목록 → 검색 조건 없음', !componentFromApi(onlyPaging, []).withSearch, 'true');
}

/* ───────── 1) 생성 → tsc ───────── */
// next/navigation 타입 (2단계 검색 조건 L3+ 의 URL 쿼리 — verify-form 과 같음)
write(
  join(out, 'stubs/next-navigation.d.ts'),
  [
    // null 이 섞인 타입 — pages 폴더가 함께 있는 프로젝트(FSD)의 Next.js 와 같게 (더 엄격한 쪽)
    "declare module 'next/navigation' {",
    '  export function useRouter(): { push(href: string): void; replace(href: string): void; back(): void; refresh(): void };',
    '  export function usePathname(): string | null;',
    '  export function useSearchParams(): URLSearchParams | null;',
    '}',
    '',
  ].join('\n'),
);
write(join(out, 'cases/shared/api/index.ts'), "import ky, { type KyInstance } from 'ky';\nexport default function apiClient(): KyInstance {\n  return ky.create({ prefixUrl: '/' });\n}\n");
const KITS = ['sharedui', 'tailwind'];
const SHAPES = ['table', 'cards'];
/** FSD: widgets/{화면} 은 app · pages · 다른 widgets 를 가져오지 않고, entities · features(2단계 폼) 는 공개 API 로만, index.ts 가 있음 */
const fsdFails = (files, name) => {
  const o = [];
  for (const f of files) {
    const mm = /^src\/widgets\/([^/]+)\//.exec(f.path);
    if (!mm) continue;
    for (const [, spec] of f.code.matchAll(/from '([^']+)'/g)) {
      if (/^@\/(app|pages|widgets)/.test(spec)) o.push(`${name} · ${f.path}: widgets 가 위 · 같은 계층을 가져옴 (${spec})`);
      if (/^@\/(entities|features)\/[^/]+\//.test(spec)) o.push(`${name} · ${f.path}: 공개 API 를 거치지 않고 가져옴 (${spec})`);
    }
    if (!files.some((x) => x.path === `src/widgets/${mm[1]}/index.ts`)) o.push(`${name}: 화면 슬라이스 공개 API src/widgets/${mm[1]}/index.ts 가 없음`);
  }
  return o;
};
const cases = [];
let n = 0;
for (const rule of STRUCTURES) {
  const st = { ...apiSettings, structure: rule.id };
  for (const it of inputs) {
    const kind = analyzeScreen(it.input.api).kind;
    const detail = kind === 'detail';
    // 모양(표 · 카드)은 목록 · 상세 화면 — 입력 화면만 하나로
    const one = kind === 'form';
    // 2단계 폼 훅을 쓰는 화면 — 2단계 코드를 같은 레벨 · 폼 방식 · 화면 상태로 함께 만든다
    const needsForm = kind === 'form' || it.input.withSearch;
    // 1단계: 이 API (+ 이어지는 상세 API — 행 누르기 타입 확인용)
    const apis = [it.input.api, ...(it.input.source ? [it.input.source] : []), ...(it.input.bulk ? [it.input.bulk] : []), ...((it.stack ?? []).filter((a) => it.input.detail && a.fnName === it.input.detail.fnName && a !== it.input.api))];
    for (const level of [1, 2, 3, 4, 5]) {
      const api = generateApiStack(apis, st, level);
      const base = rule.id === 'fsd' ? KITS.flatMap((kit) => (one ? ['table'] : SHAPES).map((shape) => ({ kit, shape }))) : [{ kit: KITS[level % 2], shape: one ? 'table' : SHAPES[(level >> 1) % 2] }];
      // 폼 방식은 FSD 에서 둘 다, 화면 상태는 조합마다 돌려 다섯 가지가 모두 나오게
      const combos = !needsForm ? base : base.flatMap((v, i) => (rule.id === 'fsd' ? FLAVORS : [FLAVORS[level % 2]]).map((fl, j) => ({ ...v, flavor: fl.value, store: STORES[(level + i * 2 + j) % STORES.length].value })));
      for (const v of combos) {
        const dir = join(out, 'cases', `k${String(n++).padStart(4, '0')}`);
        // 안쪽 값까지 보이는 목록은 표 · 카드가 같은 코드 — 표 자리에서는 줄인 열을 본다
        const base0 = v.shape === 'table' && m.cardsOnly(it.input) ? { ...it.input, ...m.rowPlan(analyzeScreen(it.input.api), false) } : it.input;
        const input = needsForm ? { ...base0, flavor: v.flavor, store: v.store } : base0;
        const res = generateComponent(input, settings, level, v, rule.id);
        const form = needsForm ? generateForm(input.form, defaultFormSettings(), level, { flavor: v.flavor, store: v.store }, rule.id) : { files: [] };
        const name = `${rule.id} │ ${it.name} / L${level} / ${v.kit}${one ? '' : ` / ${v.shape}`}${needsForm ? ` / ${v.flavor}${level > 1 ? ` · ${v.store}` : ''}` : ''}`;
        if (!res.files.length) fails.push(`${name}: 파일이 없음 — ${res.warnings.join(' / ')}`);
        // 응답에 없는 입력칸 경고는 정해 둔 입력에서만 · 거기서는 꼭 나와야 한다. 그 밖의 경고는 실패
        const missingWarn = res.warnings.filter((w) => w.startsWith('상세 조회('));
        // 페이지 번호를 끈 목록은 첫 페이지만 보인다고 꼭 알린다
        const firstOnly = res.warnings.filter((w) => w.startsWith('페이지 번호를 끄면'));
        if (firstOnly.length !== (input.noPages ? 1 : 0)) fails.push(`${name}: 첫 페이지만 보인다는 안내 ${firstOnly.length}개`);
        const others = res.warnings.filter((w) => !missingWarn.includes(w) && !firstOnly.includes(w));
        if (others.length) fails.push(`${name}: 경고 — ${others.join(' / ')}`);
        const wantMissing = MISSING_FIELDS.find(([re]) => re.test(it.name))?.[1] ?? null;
        const gotMissing = missingWarn[0]?.match(/입력칸 (.+?) 은\(는\)/)?.[1] ?? null;
        if (gotMissing !== wantMissing) fails.push(`${name}: 응답에 없는 입력칸 경고 ${gotMissing} (기대 ${wantMissing})`);
        const paths = new Set([...api.files, ...form.files].map((f) => f.path));
        for (const f of res.files) if (paths.has(f.path)) fails.push(`${name}: 1 · 2단계 파일과 경로가 겹침 — ${f.path}`);
        if (rule.id === 'fsd') fails.push(...fsdFails(res.files, name));
        const all = [...api.files, ...form.files, ...res.files];
        for (const f of all) write(join(dir, f.path), localize(f, all));
        if (print) for (const f of res.files) console.log(`\n===== ${name} / ${f.path} =====\n${f.code}`);
        {
          // 자동 더 보기 — L1 은 무한 스크롤 훅이 없어 만들지 않는다. 버튼은 늘 함께 (키보드 · 오류 뒤 다시)
          const code = res.files.map((f) => f.code).join('\n');
          const auto = !!input.autoMore && !!input.more && level >= 2;
          if (code.includes('<AutoMore ') !== auto || code.includes('IntersectionObserver') !== auto) fails.push(`${name}: 자동 더 보기가 ${auto ? '없음' : '켜지 않았는데 있음'}`);
          if (auto && !(code.includes('!isFetching && !isError') && code.includes("'더 보기'"))) fails.push(`${name}: 자동 더 보기의 멈춤 조건 · 버튼이 없음`);
          for (const m of code.match(/<img [^>]*className="h-10[^>]*>/g) ?? []) if (!m.includes('loading="lazy"')) fails.push(`${name}: 썸네일에 loading="lazy" 가 없음`);
        }
        const sizeless = SIZELESS.find((x) => it.name.endsWith(`│ ${x.name}`));
        if (sizeless) {
          const code = res.files.map((f) => f.code).join('\n');
          // 열 정렬(L5)이 있으면 받은 행 변수가 sorted
          const want = sizeless.pages ?? sizeless.open;
          if (code.includes('totalPages') !== !!want || (want && !code.replace(/sorted\.length/g, 'rows.length').includes(want))) fails.push(`${name}: 전체 페이지 수 식이 다름 (${/const totalPages = .*/.exec(code)?.[0] ?? '없음'})`);
          if (code.includes('PAGE_SIZE') !== (!!(sizeless.manual && sizeless.pages) || !!sizeless.query)) fails.push(`${name}: PAGE_SIZE 상수가 잘못됨`);
        }
        if (it.queryOptions) {
          const code = res.files.map((f) => f.code).join('\n');
          if (level === 1 && !code.includes('enabled: !!isOpen, staleTime: Infinity, gcTime: Infinity, refetchInterval: 1000 * 10, retry: false')) fails.push(`${name}: L1 useQuery 에 1단계 조회 옵션이 없음`);
          if (!/isOpen: (boolean|Parameters<typeof \w+>\[\d+\])/.test(code) || /isOpen: string/.test(code)) fails.push(`${name}: 조건 isOpen 이 boolean 이 아님`);
        }
        cases.push({ name, dir, level, kit: v.kit, structure: rule.id, input: it, files: res.files, kind, withSearch: !!it.input.withSearch });
      }
    }
  }
}
writeFileSync(join(out, 'index.txt'), cases.map((c) => `${c.dir}  ←  ${c.name}`).join('\n'));
console.log(`   · UI 컴포넌트: 입력 ${inputs.length}개(입력 화면 ${inputs.filter((i) => analyzeScreen(i.input.api).kind === 'form').length} · 검색 조건 ${inputs.filter((i) => i.input.withSearch).length}) × 레벨 · UI 키트 · 목록 모양(· 폼 방식 · 화면 상태) × 폴더 구조 ${STRUCTURES.length}가지 → ${cases.length}개 조합`);
const typed = await tscParts({
  root,
  out,
  dirs: cases.map((c) => c.dir),
  parts: 8,
  atOnce: 3,
  include: ['cases/shared/**/*', 'stubs/*.d.ts'],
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
    },
  },
});
if (!typed) {
  console.error(`   ✘ UI 컴포넌트 생성 코드에 타입 오류가 있습니다. 케이스 목록: ${join(out, 'index.txt')}`);
  process.exit(1);
}
console.log('   ✔ UI 컴포넌트 생성 코드가 모두 타입 검사를 통과했습니다 (1단계 코드 · React Query · sharedUI 타입).');

/* ───────── 2) L4 뷰모델 실행 ───────── */
let checks = 0;
{
  const pick = (re, kit = 'sharedui') => cases.find((c) => c.structure === 'fsd' && c.level === 4 && c.kit === kit && re.test(c.name));
  const load = async (c) => {
    const f = c.files.find((x) => x.path.endsWith('.view.ts'));
    const outfile = join(out, 'run', `${c.dir.split(/[\\/]/).pop()}.mjs`);
    await build({ entryPoints: [join(c.dir, f.path)], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error' });
    return import(pathToFileURL(outfile).href);
  };
  const eq = (name, got, want) => {
    checks++;
    if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(`뷰모델 │ ${name}: ${JSON.stringify(got)} (기대 ${JSON.stringify(want)})`);
  };
  const oc = pick(/주문 목록 \(Swagger/);
  const om = await load(oc);
  const row = { orderId: 'O-1', status: 'PAID', ordererName: '홍길동', ordererEmail: null, totalPrice: 0, itemCount: 1234, orderedAt: '2026-12-14T10:05:00', memo: null };
  const v1 = om.toOrderListRowView(row);
  eq('금액 0 → "0" (빈 값으로 보지 않음)', v1.totalPrice, '0');
  eq('숫자 천 단위 쉼표', v1.itemCount, '1,234');
  eq('날짜 + 시각', v1.orderedAt, '2026-12-14 10:05');
  eq('알려진 코드 → 라벨 · 색', v1.status, { label: 'PAID', tone: 'blue' });
  eq('null 메일 → null (화면은 -)', v1.ordererEmail, null);
  eq('모르는 코드 → 값 그대로 · 회색', om.toOrderListRowView({ ...row, status: 'REFUNDED' }).status, { label: 'REFUNDED', tone: 'gray' });
  eq('날짜가 아닌 글자 → 그대로', om.toOrderListRowView({ ...row, orderedAt: '미정' }).orderedAt, '미정');
  eq('빈 날짜 → -', om.toOrderListRowView({ ...row, orderedAt: '' }).orderedAt, '-');
  const pc = pick(/상품 목록 \(예시/);
  const pm = await load(pc);
  const pv = pm.toProductListRowView({ id: 1, name: 'A', thumbnailUrl: null, price: 1000, soldOut: true, category: { id: 3, name: '주변기기' }, tags: [] });
  eq('품절 → 예', pv.soldOut, '예');
  eq('중첩 이름', pv.categoryName, '주변기기');
  eq('빈 썸네일 → null', pv.thumbnailUrl, null);
}

/* ───────── 2-1) L5 경계값 점검 파일 실행 — 폴더 구조 하나(FSD)의 모든 L5 목록 · 상세 조합이 빈 배열을 돌려주는지 ───────── */
{
  let ran = 0;
  for (const c of cases.filter((x) => x.structure === 'fsd' && x.level === 5)) {
    const f = c.files.find((x) => x.path.endsWith('.view.check.ts'));
    if (!f) {
      if (c.kind === 'list' || c.kind === 'detail') fails.push(`경계값 │ ${c.name}: .view.check.ts 가 없음`);
      continue;
    }
    const outfile = join(out, 'run', `chk-${c.dir.split(/[\\/]/).pop()}.mjs`);
    await build({ entryPoints: [join(c.dir, f.path)], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error' });
    const m = await import(pathToFileURL(outfile).href);
    const fn = Object.entries(m).find(([k, v]) => k.startsWith('check') && typeof v === 'function');
    const cs = Object.entries(m).find(([k]) => k.endsWith('ViewCases'))?.[1] ?? [];
    if (!fn) fails.push(`경계값 │ ${c.name}: check… 함수가 없음`);
    else for (const x of fn[1]()) fails.push(`경계값 │ ${c.name}: ${x}`);
    if (cs.length < 2) fails.push(`경계값 │ ${c.name}: 경우가 예시 하나뿐`);
    ran++;
  }
  checks += ran;
  console.log(`   · L5 경계값 점검 파일 ${ran}개 실행`);
}

/* ───────── 3) 입력 · 검색 화면 모양 (생성 코드 글자) ───────── */
{
  const has = (name, ok) => {
    checks++;
    if (!ok) fails.push(`화면 │ ${name}`);
  };
  const find = (re, level, kit, file) => cases.find((c) => c.structure === 'fsd' && c.level === level && c.kit === kit && re.test(c.name))?.files.find((f) => file.test(f.path))?.code ?? '';
  const s2 = find(/주문 목록 \(Swagger/, 2, 'sharedui', /WithSearch\.tsx$/);
  has('주문 검색: 검색어 입력칸 · 페이지 · 크기 입력칸 없음', /<Field label="검색어"/.test(s2) && !/'page'|'size'/.test(s2));
  has('주문 검색: 결과 자리에 목록 화면 (OrderListOf → OrderList)', /<OrderListOf data=\{screen\.applied\}/.test(s2) && /import \{ OrderList \} from '\.\/OrderList';/.test(s2));
  has('주문 검색: 2단계 폼 훅 · 모델 · 화면 상태를 공개 API 한 줄로', (s2.match(/from '@\/features\/orders-search'/g) || []).length === 1 && /useOrdersSearchScreen/.test(s2));
  const f2 = find(/입력 │ 상품 등록/, 2, 'sharedui', /CreateProductForm\.tsx$/);
  has('상품 등록: sharedUI 입력 부품 (TextInput · TextArea · Radio · CheckBox · 날짜)', ['<TextInput', '<TextArea', '<Radio', '<CheckBox', 'type="date"', '<Button type="submit"'].every((t) => f2.includes(t)));
  has('상품 등록: Select 는 기본 내보내기로 가져옴', !/\{ Select \}/.test(find(/2단계 │ 입력 폼 │ 상품 등록/, 2, 'sharedui', /\.tsx$/)));
  // 크기 맞춤 — 한 줄 조작 부품은 같은 높이 (sharedUI: Button · TextInput · Select 모두 size, Button 은 sm · 글자 버튼 xs / Tailwind: 입력칸 · 선택 상자 h-9)
  const sizeBad = [];
  for (const c of cases) {
    for (const f of c.files.filter((x) => x.path.endsWith('.tsx'))) {
      for (const m of f.code.matchAll(/<(Button|TextInput|Select|input|select)\b/g)) {
        const rest = f.code.slice(m.index);
        const end = Math.min(...['>\n', '/>'].map((t) => rest.indexOf(t)).filter((i) => i >= 0));
        const tag = rest.slice(0, end);
        const size = tag.match(/\bsize="(\w+)"/)?.[1];
        const bad =
          m[1] === 'Button' ? !['sm', 'xs'].includes(size) : m[1] === 'TextInput' || m[1] === 'Select' ? size !== 'sm' : !/type="(checkbox|radio|file)"/.test(tag) && !/\bh-9\b/.test(tag);
        if (bad) sizeBad.push(`${c.name} │ ${f.path.split('/').pop()} │ ${tag.replace(/\s+/g, ' ').slice(0, 80)}`);
      }
    }
  }
  has(`크기 맞춤: 버튼 · 입력칸 · 선택 상자 높이가 같음${sizeBad.length ? ` — ${sizeBad.length}곳 어긋남: ${sizeBad.slice(0, 3).join(' / ')}` : ''}`, sizeBad.length === 0);
  // 상세 화면 모양 — 표(항목 | 값 표)와 카드(테두리 상자 안 항목 : 값)가 다르게 나온다 (모든 레벨)
  for (const level of [1, 2, 3, 4, 5]) {
    const pick = (shape) => cases.find((c) => c.structure === 'fsd' && c.level === level && c.kit === 'sharedui' && /상세 │ 상품 상세/.test(c.name) && c.name.includes(`/ ${shape}`))?.files.find((f) => /Detail\.tsx$/.test(f.path))?.code ?? '';
    const tb = pick('table');
    const cd = pick('cards');
    // 바깥 틀만 본다 — 묶음 값은 칸 안에서 작은 dl 로 그리므로 표 쪽에도 dl 이 있을 수 있다
    const outerDl = /<dl className="grid grid-cols-\[minmax\(4\.5rem,6rem\)_1fr\] gap-x-4 gap-y-2/;
    has(`상세 L${level}: 표 값 칸은 긴 주소도 꺾임`, tb.includes('[overflow-wrap:anywhere]'));
    // 넓은 항목은 이름 · 값이 함께 자리를 잡아야 한다 (L5 두 칸에서 값만 넓히면 뒤 항목의 짝이 밀림)
    if (level >= 3) has(`상세 L${level}: 넓은 항목은 모바일에서 이름 아래 값${level === 5 ? ' · PC 는 새 줄에서 시작' : ''}`, (cd.match(/wide: true/g) ?? []).length === 3 && /<dt className=.*'col-span-2 md:col-span-1/.test(cd) && /<dd className=.*'col-span-2 md:col-span-/.test(cd) && /<dt .*md:col-start-1/.test(cd) === (level === 5));
    has(`상세 L${level}: 표는 <table> · 행 머리 th, 카드는 테두리 상자 · dl`, /<table/.test(tb) && /<th scope="row"/.test(tb) && !outerDl.test(tb) && /<div className="rounded-lg border border-gray-200 bg-white p-3">/.test(cd) && outerDl.test(cd) && !/<th scope="row"/.test(cd));
  }
  // 선택(optional) id — 행 key 는 비면 순번, 상세로 넘길 값은 있을 때만, 재귀 필드는 JSON 글자 ([object Object] 아님)
  const petIn = inputs.find((i) => /펫 목록/.test(i.name));
  const pa = analyzeScreen(petIn.input.api, petIn.stack);
  has('펫 목록: 선택 id 도 행 key · 상세 fetchPetById(petId) 로 이어짐', pa.idKey === 'id' && pa.idOptional === true && pa.detail?.fnName === 'fetchPetById' && pa.detail.field === 'id');
  for (const level of [1, 2, 4]) {
    const pc = find(/펫 목록/, level, 'sharedui', /\.tsx$/);
    has(`펫 목록 L${level}: key={row.id ?? index} · onSelect 는 id 가 있을 때만`, /key=\{row\.id \?\? index\}/.test(pc) && /if \(row\.id != null\) onSelect\(row\.id\)/.test(pc));
    if (level < 4) has(`펫 목록 L${level}: 재귀 필드 children 은 항목마다 JSON 글자`, /row\.children(\?)?\.map\(\(x\) => \(x == null \? '-' : typeof x === 'object' \? JSON\.stringify\(x\) : String\(x\)\)\)\.join\(', '\)/.test(pc));
  }
  // required 없는 문서: 선택 목록 필드도 목록 (빈 배열 · 행 수로 대신), 자기 id 가 있는 객체는 상세
  for (const it of inputs.filter((i) => /required 없음/.test(i.name))) {
    const ra = analyzeScreen(it.input.api, it.stack);
    if (/fetchAllProducts/.test(it.name)) {
      has(`${it.name}: 목록 · products · 전체 개수 total (선택)`, ra.kind === 'list' && ra.rowsKey === 'products' && ra.rowsOptional === true && ra.totalKey === 'total' && ra.totalOptional === true);
      const rc = find(new RegExp(it.name.split('│ ')[1]), 1, 'sharedui', /\.tsx$/);
      has(`${it.name} L1: (data.products ?? []) · 총 (data.total ?? rows.length)건`, rc.includes('(data.products ?? [])') && rc.includes('총 {(data.total ?? rows.length)}건'));
    } else has(`${it.name}: 자기 id 가 있는 객체 → 상세`, ra.kind === 'detail');
  }
  // 감싸개를 풀지 않은 상세 응답 → 분석 근거에 푸는 법 안내, 푼 응답은 안내 없음
  {
    const envDoc = readOpenApi({ openapi: '3.0.1', info: { title: 'e', version: '1' }, paths: { '/orders/{orderId}': { get: { operationId: 'getOrder', parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'object', properties: { success: { type: 'boolean' }, data: { type: 'object', properties: { orderId: { type: 'string' }, amount: { type: 'integer' } } } } } } } } } } } } });
    const raw = toApiInput(envDoc, envDoc.ops[0]).input;
    const unwrapped = toApiInput(envDoc, envDoc.ops[0], undefined, { unwrapKey: 'data' }).input;
    const w1 = analyzeScreen(raw).why.join(' ');
    const w2 = analyzeScreen(unwrapped);
    has('감싸개 안 푼 상세: 푸는 법 안내', /공통 감싸개 모양\(\{ …, data \}\)/.test(w1));
    has('감싸개 푼 상세: 안내 없음 · 안쪽 필드', !/공통 감싸개/.test(w2.why.join(' ')) && w2.fields.map((f) => f.key).join() === 'orderId,amount');
  }
  // 키가 자유로운 객체(Record) 응답 → 키 · 값 목록 (행 = Object.entries, key = 키)
  for (const it of inputs.filter((i) => /키 · 값 목록/.test(i.name))) {
    const ra = analyzeScreen(it.input.api, it.stack);
    has(`${it.name}: 목록 · entries · 열 항목 | 값`, ra.kind === 'list' && ra.entries === true && ra.idKey === 'key' && it.input.columns.filter((c) => c.show).map((c) => c.label).join() === '항목,값');
    const rc = find(new RegExp(it.name.split('│ ')[1]), 1, 'sharedui', /\.tsx$/);
    has(`${it.name} L1: Object.entries 로 행 · key={row.key}`, /Object\.entries\(data\)\.map\(\(\[key, value\]\) => \(\{ key, value \}\)\)/.test(rc) && /key=\{row\.key\}/.test(rc));
  }
  // 요약 카드 — 숫자는 카드 격자, 나머지는 고른 모양 그대로 · 모두 숫자면 카드만 · 경로 파라미터가 있는 상세(상품)는 추천하지 않음
  const dash = inputs.find((i) => /^상세 │ 대시보드 요약/.test(i.name)).input;
  has('요약 추천: 대시보드 켬 · 이름 DashboardSummary, 상품 상세 끔', dash.summary === true && dash.name === 'DashboardSummary' && componentFromApi(COMPONENT_SAMPLE_APIS.fetchProduct, []).summary !== true);
  for (const kit of ['sharedui', 'tailwind'])
    for (const shape of ['table', 'cards'])
      for (const level of [1, 2, 3, 4, 5]) {
        const gen = (input) => generateComponent(input, settings, level, { kit, shape }, 'fsd').files.map((x) => x.code).join('\n');
        const on = gen(dash);
        const off = gen({ ...dash, summary: false });
        const only = gen({ ...dash, columns: dash.columns.map((c) => ({ ...c, show: ['orderCount', 'salesAmount', 'cancelCount'].includes(c.key) })) });
        const grid = /<dl className="grid grid-cols-2 gap-3 md:grid-cols-3">/;
        const t = `요약 L${level} ${kit} ${shape}`;
        has(`${t}: 숫자 카드 격자 + 나머지`, grid.test(on) && /tabular-nums/.test(on) && (shape === 'table') === /<table/.test(on));
        has(`${t}: 끄면 카드 격자 없음`, !grid.test(off) && /오늘 매출/.test(off));
        has(`${t}: 숫자뿐이면 표 · 목록 없음`, grid.test(only) && !/<table/.test(only) && !/const items\b/.test(only) && !/Fragment/.test(only));
      }
  // 파일 업로드 — 고르기 부품 하나 · 형식 · 여러 개, 글자 입력칸으로 만들지 않음
  for (const c of cases.filter((x) => /^입력 │ 상품 이미지 등록/.test(x.name) || / │ 입력 │ 상품 이미지 등록/.test(x.name))) {
    const v = c.files.map((x) => x.code).join('\n');
    has(`${c.name}: 파일 고르기`, (v.match(/function FileInput\(/g) ?? []).length === 1 && (v.match(/<FileInput$/gm) ?? []).length === 2 && /accept="image\/\*"\n\s+multiple\n/.test(v) && !/register\('(thumbnail|images)'\)/.test(v));
  }
  {
    const edit = inputs.find((i) => /파일이 있는 수정 화면/.test(i.name)).input;
    has('파일이 있는 수정: 상세 조회와 이어짐', edit.source?.api?.fnName === 'getBanner' || !!edit.source);
    for (const flavor of FLAVORS.map((f) => f.value))
      for (const level of [1, 3, 5]) {
        const r = generateComponent({ ...edit, flavor }, settings, level, { kit: 'sharedui' }, 'fsd');
        has(`파일이 있는 수정 L${level} ${flavor}: 없는 값 경고에 파일을 넣지 않음`, !r.warnings.some((w) => /attachments|\bimage\b/.test(w)));
        const code = generateForm(edit.form, defaultFormSettings(), level, { flavor, store: 'context' }, 'fsd').files.map((f) => f.code).join('\n');
        has(`파일이 있는 수정 L${level} ${flavor}: 저장하면 파일 칸을 비움`, /image: null, attachments: \[\]/.test(code));
      }
  }
  has('파일 업로드 예시가 검사에 들어 있음', cases.some((x) => /입력 │ 상품 이미지 등록/.test(x.name)));
  // 처음부터 열린 입력 화면 — 열기 버튼 · 저장 횟수 없이 onSuccess props, 끄면 예전 그대로
  for (const c of cases.filter((x) => x.kind === 'form' && !x.input.input.source && x.level >= 2 && !/로그인|삭제/.test(x.name))) {
    const v = c.files.find((f) => f.path.endsWith('.tsx')).code;
    if (/^\w+ │ 2단계/.test(c.name)) continue;
    has(`${c.name}: 처음부터 열림 · onSuccess`, /onSuccess\?: \((result: \w+FormResult)?\) => void/.test(v) && !/입력 열기|savedCount/.test(v));
  }
  has('openForm 을 끄면 열기 버튼', cases.some((x) => x.kind === 'form' && x.input.input.openForm === false && x.level === 3 && x.files.some((f) => /입력 열기/.test(f.code) && /savedCount/.test(f.code))));
  // 검색 조건이 있어도 처음부터 목록 — 꼭 넣어야 하는 조건이 있을 때만 안내
  for (const c of cases.filter((x) => x.withSearch)) {
    const { spec, a } = { spec: buildSpec(c.input.input.api, defaultApiSettings(), c.level), a: analyzeScreen(c.input.input.api) };
    const own = [a.pageParam?.name, a.sizeParam?.name, c.input.input.tabs?.param, c.input.input.sort?.param];
    const must = spec.bodyMode === 'exampleFields' || [...spec.pathParams, ...spec.queryParams, ...(spec.bodyMode === 'rows' ? spec.bodyRows : [])].some((r) => r.required && !own.includes(r.name));
    const w = c.files.find((f) => /WithSearch\.tsx$/.test(f.path)).code;
    has(`${c.name}: ${must ? '필수 조건 → 검색한 뒤 목록' : '검색 전에도 목록'}`, /조건을 넣고 검색하세요/.test(w) === must);
  }
  const t1 = find(/입력 │ 상품 등록/, 1, 'tailwind', /CreateProductForm\.tsx$/);
  has('상품 등록 L1: 2단계 한 파일에서 훅을 가져옴 · sharedUI 없음', /import \{ (type CreateProductFormResult, )?useCreateProductForm(, type CreateProductFormResult)? \} from '@\/features\/create-product'/.test(t1) && !/sharedUI/.test(t1));
}

/* ───────── 3-1) 조건 규칙 — 버튼 막기 · 상태별 안내 · 오류 번호별 안내 ───────── */
{
  const has = (name, ok) => {
    checks++;
    if (!ok) fails.push(`조건 │ ${name}`);
  };
  const codeOf = (c) => c.files.map((f) => f.code).join('\n');
  const view = (c) => c.files.find((f) => f.path.endsWith('.tsx') && !/WithSearch/.test(f.path)).code;
  let ran = 0;
  for (const c of cases) {
    const v = c.input.input;
    const code = codeOf(c);
    const main = view(c);
    const errors = !!v.errors;
    has(`${c.name}: 오류 안내 함수는 적었을 때만 하나`, (code.match(/function errorGuide\(/g) ?? []).length === (errors ? 1 : 0) && (!errors || /불러오지 못했습니다/.test(code)));
    has(`${c.name}: 목록으로 버튼은 상세 · 파일에만`, /onBack\?: \(\) => void/.test(main) === (errors && ['detail', 'file'].includes(c.kind)));
    has(`${c.name}: 버튼 조건은 상세에만`, /renderActions\?:/.test(main) === (c.kind === 'detail' && !!(v.rules?.edit || v.rules?.remove)));
    has(`${c.name}: 체크박스 조건은 일괄 처리가 있을 때만`, /bulkBlocked/.test(code) === (c.kind === 'list' && !!v.bulk && !!v.rules?.bulk));
    has(`${c.name}: 안내 문구`, /statusNotice/.test(code) === (c.kind === 'detail' && !!v.notice));
    if (v.bulk && v.rules?.bulk && c.kind === 'list') {
      has(`${c.name}: 모두 선택에서도 막힌 행이 빠짐`, /const ids = \w+\.(filter|flatMap)\(\(row\) => .*bulkBlocked\(/.test(main));
      has(`${c.name}: ${v.rules.bulk.hide ? '숨기면 이유 없음' : '이유를 보임'}`, /lockedReason/.test(main) === !v.rules.bulk.hide && /\{!bulkBlocked\(/.test(main) === !!v.rules.bulk.hide);
    }
    // L3+ 표시 규칙 · 뷰모델 파일을 실제로 불러 값마다 결과를 본다
    const f = c.files.find((x) => /\.(display|view)\.ts$/.test(x.path));
    if (c.structure !== 'fsd' || c.level < 3 || !f || !(errors || v.rules || v.notice) || ran >= 60) continue;
    ran++;
    const outfile = join(out, 'run', `cond-${c.dir.split(/[\\/]/).pop()}.mjs`);
    await build({ entryPoints: [join(c.dir, f.path)], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error' });
    const run = await import(pathToFileURL(outfile).href);
    for (const k of ['edit', 'remove', 'bulk']) {
      const fn = run[`${k}Blocked`];
      if (!fn) continue;
      const r = v.rules[k];
      const first = r.values.split(',')[0].trim();
      const real = first === 'true' ? true : /^\d+$/.test(first) ? Number(first) : first;
      has(`${c.name}: ${k} — 고른 값이면 이유`, fn(real) === (r.reason || fn(real)) && typeof fn(real) === 'string' && fn(real).length > 0);
      has(`${c.name}: ${k} — 빈 값 · 모르는 값은 막지 않음`, [null, undefined, '', 'NEW_CODE', false, 0].every((x) => fn(x) === null));
    }
    if (run.statusNotice) {
      const it = v.notice.items.find((x) => x.text);
      has(`${c.name}: 안내 — 적은 값만`, run.statusNotice(it.value)?.text === it.text && run.statusNotice(it.value)?.tone === it.tone && !run.statusNotice(null) && !run.statusNotice('NEW_CODE'));
    }
    if (run.errorGuide) {
      const http = (status, message = '서버 글') => Object.assign(new Error(message), { response: new Response('', { status }) });
      for (const e of v.errors) {
        const act = e.act === 'back' && c.kind !== 'detail' ? 'none' : e.act;
        const g = run.errorGuide(http(e.status));
        has(`${c.name}: ${e.status}`, g.message === (e.server ? '서버 글' : e.text) && g.act === act);
        if (e.server) has(`${c.name}: ${e.status} 서버 메시지가 비면 적은 글`, run.errorGuide(http(e.status, '')).message === e.text);
      }
      has(`${c.name}: 직접 만든 오류의 status`, run.errorGuide(Object.assign(new Error('x'), { status: v.errors[0].status })).act !== 'retry');
      for (const e of [http(500), http(400), new TypeError('Failed to fetch')]) has(`${c.name}: 적지 않은 번호 · 번호 없음은 다시 시도`, run.errorGuide(e).act === 'retry' && run.errorGuide(e).message.includes(e.message));
    }
  }
  has('실제로 불러 본 조합이 충분함', ran >= 30);
  // L1 은 fetch 를 직접 쓴다 — 1단계 함수가 던진 오류에서 번호를 읽을 수 있어야 안내가 나온다
  {
    const c = cases.find((x) => x.level === 1 && x.structure === 'fsd' && x.kind === 'detail' && x.input.input.errors);
    const files = readdirSync(c.dir, { recursive: true }).map((x) => join(c.dir, String(x))).filter((x) => /\.ts$/.test(x) && /요청 실패/.test(readFileSync(x, 'utf8')));
    has('L1 요청 함수를 찾음', files.length > 0);
    const outfile = join(out, 'run', 'cond-l1.mjs');
    await build({ entryPoints: [files[0]], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error' });
    const fn = (await import(pathToFileURL(outfile).href))[c.input.input.api.fnName];
    const keep = globalThis.fetch;
    globalThis.fetch = async () => new Response('{}', { status: 422 });
    const err = await fn(1).then(() => null, (e) => e);
    globalThis.fetch = keep;
    has('L1 오류에 상태 번호가 있음', err?.status === 422 && err.message === '요청 실패: 422');
  }
  // 입력 검증 · 고를 수 있는 필드
  const base = inputs.find((i) => i.name.startsWith('조건 │ 상세: 비어')).input;
  const errs = (p) => validateComponent({ ...base, ...p }).join(' / ');
  has('검증: 그대로면 통과', errs({}) === '');
  has('검증: 값이 없음', /삭제 버튼 조건의 값을/.test(errs({ rules: { remove: { field: 'status', values: ' , ', reason: '' } } })));
  has('검증: 사라진 필드', /"gone" 이\(가\) 지금 응답에 없습니다/.test(errs({ rules: { edit: { field: 'gone', values: 'A', reason: '' } } })) && /"gone"/.test(errs({ notice: { field: 'gone', items: [{ value: 'A', text: 'x', tone: 'info' }] } })));
  has('검증: 선택지에 없는 값', /값 NOPE 이\(가\) status 의 선택지에/.test(errs({ rules: { remove: { field: 'status', values: 'NOPE', reason: '' } } })) && /상태별 안내의 값 NOPE/.test(errs({ notice: { field: 'status', items: [{ value: 'NOPE', text: '글', tone: 'info' }] } })));
  has('검증: 묶음은 조건으로 쓸 수 없음', /"delivery"/.test(errs({ rules: { edit: { field: 'delivery', values: 'A', reason: '' } } })));
  has('검증: 숫자 필드에 글자', /숫자입니다/.test(errs({ rules: { edit: { field: 'level', values: '2, 높음', reason: '' } } })));
  has('검증: 안내 — 모두 빔 · 값이 겹침', /하나 이상/.test(errs({ notice: { field: 'status', items: [{ value: 'ON', text: '', tone: 'info' }] } })) && /두 번/.test(errs({ notice: { field: 'status', items: [{ value: 'ON', text: 'a', tone: 'info' }, { value: 'ON', text: 'b', tone: 'info' }] } })));
  const e1 = { status: 404, text: 'x', server: false, act: 'none' };
  has('검증: 오류 번호 범위 · 겹침 · 빈 글', /400 ~ 599/.test(errs({ errors: [{ ...e1, status: 200 }] })) && /두 번/.test(errs({ errors: [e1, e1] })) && /문구를/.test(errs({ errors: [{ ...e1, text: ' ' }] })));
  has('다른 API 를 가져오면 규칙이 비워짐', (() => { const n = { ...base, ...componentFromApi(COMPONENT_SAMPLE_APIS.fetchProduct, []) }; return !n.rules && !n.notice && !n.errors; })());
  const fields = m.matchFields(analyzeScreen(base.api), base.columns);
  has('조건 필드: 단순 값만 · 선택지 먼저 · 참거짓 선택지', fields[0].key === 'status' && !fields.some((f) => f.key === 'delivery') && fields.some((f) => f.key === 'delivery.state') && fields.find((f) => f.key === 'locked').options.map((o) => o.value).join() === 'true,false');
}

/* ───────── 4) 탭 · 정렬 · 더 보기 · 페이지 초기화 · 행 누르기 · 목 서버의 목록 흉내 ───────── */
{
  const has = (name, ok) => {
    checks++;
    if (!ok) fails.push(`목록 │ ${name}`);
  };
  const codeOf = (c, re) => c.files.find((f) => re.test(f.path))?.code ?? '';
  const main = (c) => c.files.find((f) => f.path.endsWith('.tsx') && !/WithSearch\.tsx$/.test(f.path))?.code ?? '';
  const of = (re) => cases.filter((c) => re.test(c.name));
  // 페이지 번호 + 밖에서 받는 조건 → 조건이 바뀌면 첫 페이지로 (모든 레벨 · 구조)
  const paged = cases.filter((c) => c.kind === 'list' && /const \[page, setPage\]/.test(main(c)));
  const noReset = paged.filter((c) => {
    const code = main(c);
    const inner = code.slice(code.lastIndexOf('function ', code.indexOf('const [page, setPage]')));
    const args = /^function \w+\((?:\{ (.*?) \})?/.exec(inner)?.[1]?.split(', ').filter((a) => a && !/^onSelect/.test(a)) ?? [];
    return args.length > 0 && !/if \(conditions !== prevConditions\)/.test(inner);
  });
  has(`조건이 바뀌면 첫 페이지로 (${paged.length}개 중 ${noReset.length}개 빠짐: ${noReset[0]?.name ?? ''})`, paged.length > 0 && noReset.length === 0);
  // 검색 조건이 붙은 목록도 행 누르기(onSelect)를 끝까지 넘긴다
  const linked = cases.filter((c) => c.kind === 'list' && c.withSearch && c.input.input.detail);
  has('검색 목록: onSelect 를 받아 목록까지 넘김', linked.length > 0 && linked.every((c) => (codeOf(c, /WithSearch\.tsx$/).match(/onSelect=\{onSelect\}/g) ?? []).length >= 2));
  for (const c of of(/상태별 주문 목록 \(탭/)) has(`${c.name}: 탭 · 전체 · 라벨`, /value: undefined, label: '전체'/.test(main(c)) && /value: 'PAID', label: '결제완료'/.test(main(c)) && /'tab'|tab\b/.test(main(c)));
  for (const c of of(/정렬되는 상품 목록/)) has(`${c.name}: 서버 정렬만 (페이지 안 열 정렬 없음)`, /const SORTS/.test(main(c)) && !/const sorted\b/.test(main(c)));
  for (const c of of(/관리자 주문 목록/)) {
    const w = codeOf(c, /WithSearch\.tsx$/);
    has(`${c.name}: 탭 · 정렬은 목록에, 기간 · 검색어는 검색에 — 검색 전에도 목록`, /const TABS/.test(main(c)) && /const SORTS/.test(main(c)) && /검색어/.test(w) && !/주문 상태|label="정렬"/.test(w) && !/조건을 넣고 검색하세요/.test(w));
  }
  for (const c of of(/상품 리뷰 목록 \(카드/)) has(`${c.name}: ${c.level > 1 ? '무한 스크롤 훅 · 더 보기' : 'L1 은 일반 조회'}`, c.level > 1 ? /useReviewsInfinite|useGetReviewsInfinite/.test(main(c)) && /fetchNextPage/.test(main(c)) && /data\.pages\.flatMap/.test(main(c)) && !c.withSearch : !/Infinite/.test(main(c)));
  for (const c of of(/numberTab/)) has(`${c.name}: 숫자 탭 값`, /value: 1, label: '이름 1'/.test(main(c)));
  for (const c of of(/wholePlain|wholeTab|wholeArray/)) {
    const code = main(c);
    has(`${c.name}: 받은 목록을 화면에서 나눔`, /const pageRows = (rows|sorted)\.slice\(\(current - 1\) \* PAGE_SIZE, current \* PAGE_SIZE\)/.test(code) && /\{pageRows\.map/.test(code) && !/\{(rows|sorted)\.map/.test(code) && /totalPages > 1 && \(/.test(code));
    has(`${c.name}: 개수 · 빈 목록은 전체로`, !/pageRows\.length/.test(code));
    if (/wholeTab/.test(c.name)) has(`${c.name}: 조건이 바뀌면 첫 페이지로`, /setPage\(1\);/.test(code) && /conditions !== prevConditions/.test(code));
  }
  for (const c of cases.filter((x) => /^.*일괄 │/.test(x.name) && /const pageRows =/.test(main(x)))) has(`${c.name}: 보이는 행만 고름`, /const ids = pageRows\./.test(main(c)));
  has('일괄 처리 + 화면에서 나누기 조합이 있음', cases.some((x) => /일괄 │/.test(x.name) && /const pageRows =/.test(main(x))));
  has('나누는 개수: 정한 값', of(/wholePlain/).every((c) => /const PAGE_SIZE = 10;/.test(main(c))));
  for (const c of of(/dirSkip|dirEnum|dirRequired|dirTab/)) {
    const code = main(c);
    const [by, dir] = /dirEnum/.test(c.name) ? ['orderBy', 'direction'] : /dirRequired/.test(c.name) ? ['sort_by', 'sort_order'] : ['sortBy', 'order'];
    has(`${c.name}: 필드와 방향을 함께 보냄`, c.level >= 4 ? code.includes(`${by}: sort.by, ${dir}: sort.dir`) : code.includes(`${by}={sort.by} ${dir}={sort.dir}`), code.match(/.*sort\.by.*/)?.[0]);
    if (/dirEnum/.test(c.name)) has(`${c.name}: 문서의 방향 값 그대로`, /dir: 'ASC'/.test(code) && /dir: 'DESC'/.test(code));
    else has(`${c.name}: 같은 필드도 방향마다 다른 선택지`, /'price-asc'/.test(code) && /'price-desc'/.test(code));
  }
  for (const c of of(/bodyPaste|bodyOnlyOwn/)) {
    const code = main(c);
    has(`${c.name}: 본문 안의 페이지 · 정렬`, /by: 'price', dir: 'desc'/.test(code) && /sortBy: sort\.by, order: sort\.dir/.test(code) && /size: PAGE_SIZE/.test(code), code.match(/.*sort\.by.*/)?.[0]);
    has(`${c.name}: 첫 페이지 번호`, code.includes(`useState(${/bodyPaste/.test(c.name) ? 0 : 1})`));
    has(`${c.name}: 남는 조건만 밖에서 받음`, /bodyOnlyOwn/.test(c.name) ? !/\.\.\.props\.(body|params)/.test(code) : /\.\.\.props\.(body|params)/.test(code));
  }
  for (const c of of(/dirSkip|dirRequired|dirTab/)) {
    const code = main(c);
    if (/NoPages/.test(c.name)) has(`${c.name}: 첫 페이지만`, !/setPage|totalPages/.test(code));
    else has(`${c.name}: 건너뛸 개수로 페이지 번호`, /\(page - 1\) \* PAGE_SIZE/.test(code) && /totalPages = Math\.max\(1, Math\.ceil\(.*\/ PAGE_SIZE\)\)/.test(code));
  }
  has('order 하나뿐이면 정렬 값으로', of(/orderAlone/).every((c) => !/sort\.dir/.test(main(c))));
  {
    const a = analyzeScreen(inputs.find((i) => / dirSkip$/.test(i.name)).input.api);
    has('정렬 값을 모르면 응답 필드로 추천', a.sortParams[0].suggest.some((o) => o.value === 'price' && o.dir === 'desc') && a.sortParams[0].suggest[0].value === 'createdAt');
    has('방향 파라미터는 탭 후보가 아님', !a.tabParams.some((h) => /order|sort/i.test(h.param.name)));
  }
  for (const c of of(/wholeOff|cutBy/)) has(`${c.name}: 화면에서 나누지 않음`, !/pageRows|setPage/.test(main(c)));
  // 전체 개수가 없는 page + size — 화면에서 자르지 않고 서버에 다음 페이지를 요청한다
  for (const c of of(/cutNoTotal/)) has(`${c.name}: 서버에 한 쪽씩 요청`, !/pageRows/.test(main(c)) && /setPage/.test(main(c)) && /\.length >= PAGE_SIZE \? 1 : 0/.test(main(c)));
  for (const c of of(/noPages/)) {
    has(`${c.name}: 페이지 번호 · 상태가 없음`, !/setPage|totalPages|Pagination/.test(main(c)), main(c).match(/.*(setPage|totalPages|Pagination).*/)?.[0]);
    has(`${c.name}: 첫 페이지를 요청`, c.level >= 4 ? /page: (1|String\(1\))/.test(main(c)) : c.level > 1 ? /\((?:.*, )?(1|String\(1\)), (?:String\()?PAGE_SIZE/.test(main(c)) : /queryFn: \(\) => \w+\(.*\b1\b/.test(main(c)));
  }
  for (const c of of(/arrayTab/)) has(`${c.name}: 배열 파라미터는 배열로`, /tab === undefined \? undefined : \[tab\]/.test(main(c)));
  for (const c of of(/requiredTab|pathTab/)) has(`${c.name}: 필수면 "전체" 없음`, !/label: '전체'/.test(main(c)));
  for (const c of of(/requiredCondition/).filter((x) => x.withSearch)) has(`${c.name}: 필수 조건이 있으면 검색 뒤에 목록`, /조건을 넣고 검색하세요/.test(codeOf(c, /WithSearch\.tsx$/)));
  // 검색 화면이 그리지 않는 필수 칸(페이지 · 크기 · 정렬)은 기본값이 있어야 검색이 막히지 않는다
  const hidden = inputs.filter((i) => i.input.withSearch).flatMap((i) => i.input.form.fields.filter((f) => f.required && /^(page|size|sort)$/.test(f.name) && !f.defaultValue).map((f) => `${i.name}: ${f.name}`));
  has(`숨긴 필수 칸에 기본값 (${hidden.join(' / ')})`, hidden.length === 0);

  // 미리 보기 모듈 표에 생성 코드가 쓰는 sharedUI 부품이 모두 있는지 (빠지면 미리 보기만 깨진다)
  const table = readFileSync(join(root, 'src/features/api-test/lib/sharedModules.ts'), 'utf8');
  const missing = Object.values(m.SHARED_UI_PARTS).map((x) => x.from).filter((f) => !table.includes(`/sharedUI/${f}'`));
  has(`미리 보기 모듈 표에 sharedUI 부품이 모두 있음 (${missing.join(', ')})`, missing.length === 0);

  // 목 서버
  const sp = COMPONENT_SAMPLES.find((s) => /정렬되는 상품/.test(s.name)).input().api;
  const spec = m.buildSpec(sp, m.defaultApiSettings(), 2);
  const ask = (qs, o = { pageStart: 1, slice: true }) => JSON.parse(m.listBody(spec, sp.responseExample, new URL(`http://mock.server/x?${qs}`), o)).data;
  const prices = (d) => d.items.map((x) => x.price).join();
  has('목 서버: 낮은 가격순 1페이지', prices(ask('sort=priceAsc&page=1&size=3')) === '15000,19000,25000');
  has('목 서버: 높은 가격순 3페이지 (남은 1개)', prices(ask('sort=priceDesc&page=3&size=3')) === '15000');
  has('목 서버: price,desc · -price 도 같은 뜻', prices(ask('sort=price,desc&page=1&size=1')) === '89000' && prices(ask('sort=-price&page=1&size=1')) === '89000');
  has('목 서버: 최신순', ask('sort=latest').items.every((x, i, a) => !i || a[i - 1].createdAt >= x.createdAt));
  has('목 서버: 0 부터 시작 · 모르는 정렬 값은 그대로', prices(ask('sort=zzz&page=0&size=2', { pageStart: 0, slice: true })) === '39000,25000');
  has('목 서버: 필드 · 방향 따로', prices(ask('sortBy=price&order=desc&page=1&size=1')) === '89000' && prices(ask('orderBy=price&sort=ASC&page=1&size=1')) === '15000' && prices(ask('sort_by=price&sort_order=desc&page=1&size=1')) === '89000');
  has('목 서버: skip 만큼 건너뜀', prices(ask('sortBy=price&order=asc&skip=0&limit=3')) === '15000,19000,25000' && prices(ask('sortBy=price&order=asc&offset=6&limit=3')) === '89000');
  has('목 서버: 전체 개수 유지', ask('page=2&size=3').totalCount === 7);
  // 전체 개수를 모르는 목록 — 다음이 있을 때만 번호를 열며 끝까지 가면 45개를 빠짐없이 받고 멈추는지
  for (const x of SIZELESS.filter((v) => v.open)) {
    const input = inputs.find((i) => i.name.endsWith(`│ ${x.name}`)).input;
    const { api } = input;
    const sp2 = m.buildSpec(api, m.defaultApiSettings(), 2);
    const a = analyzeScreen(api, [api]);
    const env = m.createEnv({ settings: m.defaultApiSettings(), all: [{ input: api, spec: sp2 }], mode: 'mock', scenario: 'ok', baseUrl: '', headers: {}, searchMock: { ignore: [] }, listMock: { pageStart: a.pageStart, pageSize: 20, grow: { count: 45, idKey: a.idKey, columns: a.columns } } });
    let [page, got, next] = [0, [], true];
    while (next && page < 9) {
      const data = await (await env.tracedFetch(`${sp2.rawPath.startsWith('/') ? '' : '/'}${sp2.rawPath}?page=${++page}${x.query ? '&size=20' : ''}`)).json();
      const rows = a.rowsKey ? data[a.rowsKey] : data;
      got = [...got, ...rows];
      next = new Function('data', 'rows', 'PAGE_SIZE', `return ${x.open}`)(data, rows, 20);
    }
    has(`목 서버: 전체 개수 없는 목록 ${x.name} — ${page}쪽 · ${got.length}개`, got.length === 45 && new Set(got.map((r) => r.id)).size === 45 && page <= 4);
  }
  // 크기 없는 요청 — 데이터 45개로 늘렸을 때 화면이 계산하는 페이지 수와 목 서버가 나누는 페이지 수가 같은지
  for (const x of SIZELESS.filter((v) => v.pages)) {
    const input = inputs.find((i) => i.name.endsWith(`│ ${x.name}`)).input;
    const { api } = input;
    const sp2 = m.buildSpec(api, m.defaultApiSettings(), 2);
    const a = analyzeScreen(api, [api]);
    for (const zero of [false, true]) {
      // Swagger 로 만든 예시처럼 숫자가 모두 0 이어도
      const example = zero ? JSON.stringify(x.body, (k, v) => (typeof v === 'number' && k !== 'id' ? 0 : v)) : api.responseExample;
      const env = m.createEnv({ settings: m.defaultApiSettings(), all: [{ input: { ...api, responseExample: example }, spec: sp2 }], mode: 'mock', scenario: 'ok', baseUrl: '', headers: {}, searchMock: { ignore: [] }, listMock: { pageStart: a.pageStart, pageSize: input.pageSize, grow: { count: 45, idKey: a.idKey, columns: a.columns } } });
      const get = async (page) => (await env.tracedFetch(`${sp2.rawPath.startsWith('/') ? '' : '/'}${sp2.rawPath}?page=${page}`)).json();
      const one = await get(1);
      const pages = new Function('data', 'PAGE_SIZE', `return ${x.pages}`)(one, input.pageSize);
      const last = await get(pages);
      const over = await get(pages + 1);
      const n = [one, last, over].map((d) => d[a.rowsKey].length);
      has(`목 서버: 크기 없는 요청 ${x.name}${zero ? ' (예시가 0)' : ''} — ${pages}쪽 · 행 ${n.join('/')}`, pages > 1 && n[0] > 0 && n[1] === 45 - n[0] * (pages - 1) && n[2] === 0);
    }
  }

  // 데이터 개수 — 응답 예시의 행을 늘려 요청까지 보내 본다 (감싸개 · 배열 · totalPages · 크기 없음 · 본문 조회 · 더 보기 · 행 1개)
  const call = async (api, count, qs, { more = false, body, ignore = [] } = {}) => {
    const st = m.defaultApiSettings();
    const sp1 = m.buildSpec(api, st, 2);
    const a = analyzeScreen(api, [api]);
    const env = m.createEnv({ settings: st, all: [{ input: api, spec: sp1 }], mode: 'mock', scenario: 'ok', baseUrl: '', headers: {}, pagedMock: more, searchMock: { ignore }, listMock: { pageStart: a.pageStart, grow: count === null ? undefined : { count, idKey: a.idKey, columns: a.columns } } });
    const path = sp1.rawPath.replace(/\{[^}]+\}/g, '1');
    const r = await env.tracedFetch(`${path.startsWith('/') ? '' : '/'}${path}?${qs}`, body ? { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } } : undefined);
    const j = await r.json();
    return sp1.wrapper ? j[sp1.wrapper.key] : j;
  };
  {
    const cents = { ...COMPONENT_SAMPLE_APIS.fetchProducts, unwrapKey: '', params: [], responseExample: JSON.stringify({ items: [{ id: 1, name: 'a', price: 9.99 }], totalCount: 1 }) };
    delete cents.schema;
    const j = await call(cents, 30, 'page=1&size=30');
    has('데이터 개수: 소수 금액도 자리수 그대로', j.items.length === 30 && j.items.every((x) => String(x.price).length <= 5), JSON.stringify(j.items.map((x) => x.price)));
  }
  const sampleApi = (re) => COMPONENT_SAMPLES.find((s) => re.test(s.name)).input().api;
  const byStatus = sampleApi(/상태별 주문/);
  const p1 = await call(byStatus, 100, 'page=1&size=3');
  const p34 = await call(byStatus, 100, 'page=34&size=3');
  has('개수 100: 3개씩 34페이지, 마지막은 1개', p1.items.length === 3 && p1.totalCount === 100 && p34.items.length === 1);
  const every = await call(byStatus, 1000, 'page=1&size=1000');
  has('개수 1000: 행 key 가 모두 다름', new Set(every.items.map((x) => x.orderId)).size === 1000);
  const paid = await call(byStatus, 100, 'status=PAID&page=1&size=1000');
  has('개수 100 + 탭: 전체 개수가 탭에 맞음', paid.items.length === paid.totalCount && paid.totalCount > 3 && paid.totalCount < 100 && paid.items.every((x) => x.status === 'PAID'));
  has('개수 0: 빈 목록 · 0건', JSON.stringify(await call(byStatus, 0, 'page=1&size=3')) === '{"totalCount":0,"items":[]}');
  has('개수 5: 예시보다 적으면 앞에서부터', (await call(byStatus, 5, 'page=1&size=100')).totalCount === 5);
  has('예시 그대로: 8건', (await call(byStatus, null, 'page=1&size=3')).totalCount === 8);
  const cheap = await call(sampleApi(/정렬되는 상품/), 100, 'sort=priceAsc&page=1&size=100');
  has('개수 100 + 정렬: 가격 순서 · 숫자 key 모두 다름', cheap.items.every((x, i, l) => !i || l[i - 1].price <= x.price) && new Set(cheap.items.map((x) => x.id)).size === 100);
  const noSize = await call(COMPONENT_SAMPLE_APIS.fetchOrders, 30, 'page=3');
  has('개수 30 + 크기 없는 요청: 10개씩 · totalPages 3', noSize.items.length === 10 && noSize.totalPages === 3);
  const review = sampleApi(/상품 리뷰/);
  let cursor = '';
  const got = [];
  for (let i = 0; i < 20 && cursor !== null; i++) {
    const d = await call(review, 25, `size=10${cursor ? `&cursor=${cursor}` : ''}`, { more: true });
    got.push(d.items.length);
    cursor = d.nextCursor;
  }
  has(`개수 25 + 더 보기: 10 · 10 · 5 에서 끝 (${got.join()})`, got.join() === '10,10,5');
  has('개수 25: 별점은 범위를 벗어나지 않게 그대로', (await call(review, 25, 'size=25', { more: true })).items.every((x) => x.rating <= 5));
  const one = { ...byStatus, responseExample: JSON.stringify({ code: 200, message: 'OK', data: { totalCount: 1, items: [{ orderId: 'O-1', status: 'PAID', ordererName: '홍길동', totalPrice: 1000, orderedAt: '2026-12-20T10:00:00' }] } }) };
  one.schema = { ...byStatus.schema, response: { ...byStatus.schema.response, example: one.responseExample } };
  has('행 1개(Swagger 예시): 상태를 돌아가며 — 탭마다 데이터', new Set((await call(one, 30, 'page=1&size=30')).items.map((x) => x.status)).size === 4);
  const arr = { ...COMPONENT_SAMPLE_APIS.fetchOrders, unwrapKey: '', schema: undefined, responseExample: '[{"id":1,"name":"가"},{"id":2,"name":"나"}]' };
  const arrRows = await call(arr, 30, 'page=2&size=20');
  has('배열 응답: 2페이지 10개 · key 모두 다름', arrRows.length === 10 && new Set(arrRows.map((x) => x.id)).size === 10);
  const post = { ...byStatus, method: 'POST', url: 'POST https://api.example.com/api/v1/orders/search', params: [], bodyExample: '{"page":1,"size":4}', schema: undefined };
  has('본문 조회(POST): 본문의 page · size 로 나눔', (await call(post, 30, '', { body: { page: 8, size: 4 } })).items.length === 2);
  // 검색 조건 — 기간 · 검색어 · 범위 · 연도 · 중첩 · 복수형 · 본문 (맞는 항목이 없으면 빈 목록)
  const admin = sampleApi(/관리자 주문/);
  const count = async (api, qs, opt) => {
    const d = await call(api, null, qs, opt);
    const list = Array.isArray(d) ? d : d.items;
    if (!Array.isArray(d) && typeof d.totalCount === 'number' && qs + JSON.stringify(opt ?? '') !== '""' && d.totalCount !== list.length && !/size=/.test(qs)) fails.push(`목록 │ 검색 "${qs}": totalCount ${d.totalCount} ≠ ${list.length}`);
    return /size=/.test(qs) ? d.totalCount : list.length;
  };
  const expectN = async (name, api, qs, want, opt) => {
    const got = await count(api, qs, opt);
    has(`검색 ${name}: ${qs || JSON.stringify(opt?.body)} → ${want}개 (나온 것 ${got})`, got === want);
  };
  await expectN('기간 밖 → 없음', admin, 'from=2030-01-01&to=2030-12-31', 0);
  await expectN('기간 밖(앞) → 없음', admin, 'to=2020-01-01', 0);
  await expectN('기간 안 (끝나는 날 포함)', admin, 'from=2026-12-18&to=2026-12-20', 3);
  await expectN('시작일만', admin, 'from=2026-12-19', 2);
  await expectN('시작일이 종료일보다 뒤 → 없음', admin, 'from=2026-12-20&to=2026-12-13', 0);
  await expectN('검색어 (주문자)', admin, 'keyword=김철수', 2);
  await expectN('검색어 (주문번호 일부 · 대소문자)', admin, 'keyword=o-20261220', 1);
  await expectN('검색어 없음', admin, 'keyword=없는사람', 0);
  await expectN('상태 + 기간 + 검색어 + 페이지', admin, 'status=PAID&from=2026-12-17&keyword=홍길동&page=1&size=3', 1);
  await expectN('빈 값은 조건 없음', admin, 'from=&to=&keyword=', 8);
  const P2 = (name, type = 'string', o = {}) => ({ id: name, name, type, in: 'query', required: false, desc: '', ...o });
  const shop = (params, rows, o = {}) => ({ ...admin, schema: undefined, unwrapKey: '', params, url: `GET https://api.example.com/api/v1/things?${params.map((p) => `${p.name}={${p.name}}`).join('&')}`, responseExample: JSON.stringify({ totalCount: rows.length, items: rows }), ...o });
  const goods = [
    { id: 1, name: '무선 키보드', price: 39000, stock: 3, soldOut: false, category: { id: 7, name: '주변기기' }, createdAt: '2025-03-01T09:00:00', updatedAt: '2026-05-01T09:00:00' },
    { id: 2, name: 'USB 허브', price: 25000, stock: 0, soldOut: true, category: { id: 8, name: '허브' }, createdAt: '2026-03-10T09:00:00', updatedAt: '2026-06-01T09:00:00' },
    { id: 3, name: '무선 마우스', price: 19000, stock: 9, soldOut: false, category: { id: 7, name: '주변기기' }, createdAt: '2026-04-10T09:00:00', updatedAt: null },
  ];
  const g = (names, type) => shop(names.map((n) => (typeof n === 'string' ? P2(n, type) : n)), goods);
  await expectN('검색어는 숫자 id 를 찾지 않음', g(['keyword']), 'keyword=1', 0);
  await expectN('가격 범위', g(['minPrice', 'maxPrice'], 'number'), 'minPrice=20000&maxPrice=30000', 1);
  await expectN('가격 범위 (priceFrom · priceTo)', g(['priceFrom', 'priceTo'], 'number'), 'priceFrom=25000&priceTo=39000', 2);
  await expectN('연도', g(['year'], 'number'), 'year=2026', 2);
  await expectN('월', g(['month']), 'month=2026-03', 1);
  await expectN('이름 붙은 기간 → 그 필드', g(['updatedFrom']), 'updatedFrom=2026-05-15', 1);
  await expectN('startDate · endDate', g(['startDate', 'endDate']), 'startDate=2026-03-10&endDate=2026-03-10', 1);
  await expectN('줄임말 · 숫자 날짜 (bgnDe · endDe)', g(['bgnDe', 'endDe']), 'bgnDe=20260401&endDe=20260430', 1);
  await expectN('하루 (createdDate)', g(['createdDate']), 'createdDate=2025-03-01', 1);
  await expectN('중첩 필드 categoryId → category.id', g(['categoryId'], 'number'), 'categoryId=7', 2);
  await expectN('여러 값 categoryIds', g([P2('categoryIds', 'number[]')]), 'categoryIds=7&categoryIds=8', 3);
  await expectN('이름 일부', g(['name']), 'name=무선', 2);
  await expectN('참 · 거짓', g(['soldOut'], 'boolean'), 'soldOut=true', 1);
  await expectN('이을 필드가 없는 조건은 그대로', g(['inStock'], 'boolean'), 'inStock=true', 3);
  await expectN('화면이 임시로 채운 조건은 그대로', g(['keyword']), 'keyword=test', 3, { ignore: ['keyword'] });
  const wide = shop([], goods, { method: 'POST', url: 'POST https://api.example.com/api/v1/things/search', bodyExample: '{"keyword":"","categoryIds":[1],"priceRange":{"min":0,"max":1}}' });
  await expectN('본문 조건 (검색어 · 안쪽 범위)', wide, '', 1, { body: { keyword: '무선', priceRange: { min: 0, max: 20000 } } });
  await expectN('본문 조건 (여러 값)', wide, '', 1, { body: { categoryIds: [8] } });
  has('이을 필드가 없는 조건을 알림', m.describeRules(m.filterRules(g(['inStock'], 'boolean'), m.buildSpec(g(['inStock'], 'boolean'), m.defaultApiSettings(), 2))).skipped.join() === 'inStock');
  const two = await call(g(['sortBy', 'order']), null, 'sortBy=price&order=desc');
  has('정렬: 필드와 방향을 따로 받는 API', two.items.map((x) => x.id).join() === '1,2,3' && (await call(g(['sortBy', 'order']), null, 'order=asc&sortBy=price')).items[0].id === 3);
  const none = await call(review, null, 'cursor=', { more: true });
  has('더 보기: 조건이 없으면 3건씩', none.items.length === 3);
  // 목록인지 상세인지 — 목록을 품은 상세(주문 상세 · 장바구니)는 상세, 페이지 정보 · 처리 결과만 곁들인 것은 목록
  const rowsEx = [{ productId: 1, productName: '키보드', price: 1000 }];
  for (const [name, want, body, o] of [
    ['주문 상세 (식별자 + 내용 + items)', 'detail', { orderId: 'O-1', ordererName: '홍길동', items: rowsEx }],
    ['주문 상세 (식별자가 …No)', 'detail', { orderNo: 'O-1', totalPrice: 1000, items: rowsEx }],
    ['장바구니 { id, items, total }', 'detail', { id: 1, items: rowsEx, total: 1000 }],
    ['식별자 없는 상세 (글자 · 묶음 둘 이상)', 'detail', { ordererName: '홍길동', address: { city: '서울' }, items: rowsEx }],
    ['배열', 'list', rowsEx],
    ['{ items, totalCount }', 'list', { items: rowsEx, totalCount: 1 }],
    ['{ items } 하나', 'list', { items: rowsEx }],
    ['처리 결과를 곁들인 목록', 'list', { code: 'OK', message: '정상', timestamp: '2026-12-20', traceId: 'a', items: rowsEx }],
    ['Spring 페이지', 'list', { content: rowsEx, pageable: { pageNumber: 0 }, totalElements: 1, totalPages: 1, last: true, sort: { sorted: true } }],
    ['커서 목록', 'list', { items: rowsEx, nextCursor: 'c1', hasNext: true }],
    ['소속 식별자가 붙은 페이지 목록', 'list', { shopId: 3, shopName: '예시 상점', items: rowsEx, totalCount: 1, page: 1 }],
    ['소속 식별자만 붙은 목록', 'list', { shopId: 3, items: rowsEx }],
    ['공통 코드 묶음', 'list', { groupCode: 'ORDER_STATUS', items: rowsEx }],
    ['무한 스크롤로 설정한 API', 'list', { shopId: 3, shopName: '예시 상점', items: rowsEx }, { infinite: 'page', infiniteParam: 'page', params: [{ id: 'p', name: 'page', type: 'number', in: 'query', required: false, desc: '' }] }],
  ]) {
    const api = { ...COMPONENT_SAMPLE_APIS.fetchProduct, unwrapKey: '', schema: undefined, params: [], url: 'GET https://api.example.com/api/v1/x', responseExample: JSON.stringify(body), ...o };
    const k = analyzeScreen(api, [api]).kind;
    has(`화면 종류: ${name} → ${want} (${k})`, k === want);
  }
  for (const c of of(/상세 │ 주문 상세/)) has(`${c.name}: 주문자 · 배송 정보 · 주문 상품이 모두 나옴`, ['ordererName', 'delivery', 'items', 'totalPrice'].every((k) => c.files.some((f) => new RegExp(`\\b${k}\\b`).test(f.code))));

  for (const c of of(/상세 │ 주문 상세/)) { const v = c.files.map((f) => f.code).join('\n'); if (/<dl className="grid /.test(v) && /\.productName/.test(v)) has(`${c.name}: 안쪽 묶음은 모바일에서 한 줄에 하나`, /grid grid-cols-1 gap-x-3/.test(v)); }

  // 체크박스 · 일괄 처리
  for (const c of bulkCases) {
    const b = bulkActions(c.list, [c.list, c.api])[0];
    const got = b ? [b.many ? 'many' : 'each', b.conv, b.pick && 'pick'].filter(Boolean).join(' ') : null;
    has(`일괄 │ ${c.name}: ${got} (기대 ${c.want})`, got === c.want);
    if (!c.want) has(`일괄 │ ${c.name}: 맞지 않는 API 를 고르면 알림`, validateComponent({ ...defaultComponentInput(), ...componentFromApi(c.list, []), withSearch: false, bulk: c.api }).some((e) => e.includes('일괄 처리 API')));
  }
  has('일괄 처리는 저절로 켜지지 않음', componentFromApi(COMPONENT_SAMPLE_APIS.fetchProducts, [COMPONENT_SAMPLE_APIS.deleteProduct]).bulk === null);
  const bulkCode = (re, level, kit = 'tailwind', shape = 'table') => { const c = cases.find((x) => x.structure === 'fsd' && x.level === level && x.kit === kit && x.name.includes(`/ ${shape}`) && re.test(x.name)); return c ? main(c) : ''; };
  const sends = (re, level, want) => { const v = bulkCode(re, level); has(`일괄 │ ${re.source} L${level}: ${want}`, v.includes(want)); };
  sends(/일괄 │ 행마다 삭제/, 1, 'target.map((id) => deleteProduct(id))');
  sends(/일괄 │ 행마다 삭제/, 3, 'target.map((id) => mutateAsync(id))');
  sends(/일괄 │ 행마다 삭제/, 4, 'target.map((id) => mutateAsync({ productId: id }))');
  sends(/일괄 │ 본문 예시 productIds/, 2, 'mutateAsync({ productIds: target })');
  sends(/일괄 │ 행마다 상태 변경 \//, 3, 'mutateAsync({ productId: id, status: value })');
  sends(/일괄 │ 글자 ID → 숫자/, 3, 'mutateAsync(Number(id))');
  sends(/일괄 │ 숫자 ID → 글자 목록/, 5, 'mutateAsync({ ids: target.map(String) })');
  for (const level of [1, 2, 3, 4, 5]) for (const kit of ['sharedui', 'tailwind']) for (const shape of ['table', 'cards']) {
    const v = bulkCode(/상품 관리/, level, kit, shape);
    has(`상품 관리 L${level} ${kit} ${shape}: 체크 · 확인 창 · 다시 불러오기 · 체크 칸은 상세로 가지 않음`, /picked\.includes\(row\.id\)/.test(v) && /'?모두 선택/.test(v) && /alertdialog/.test(v) && /refetch\(\)/.test(v) && /stopPropagation/.test(v));
    has(`상품 관리 L${level} ${kit} ${shape}: 마지막 페이지를 모두 지우면 앞 페이지로`, /> totalPages\) setPage\(/.test(v));
  }
  // 목 서버 — 지우고 바꾼 결과가 다시 불러온 목록에 보인다
  {
    const spec = (api) => buildSpec(api, defaultApiSettings(), 3);
    const A = COMPONENT_SAMPLE_APIS;
    const list = spec(A.fetchOrdersByStatus);
    const body = JSON.stringify({ code: 200, message: 'OK', data: { totalCount: 9, items: [{ orderId: 'A', status: 'PAID' }, { orderId: 'B', status: 'PAID' }] } });
    const e = createRowEdits({ spec: spec(A.updateOrdersStatus), rowKey: 'orderId', idName: 'orderIds', field: 'status' });
    has('목 서버: 처리 전에는 그대로', e.apply(list, body) === body);
    e.record('PATCH', new URL('http://x/api/v1/orders/status'), JSON.stringify({ orderIds: ['B'], status: 'SHIPPING' }));
    has('목 서버: 상태 변경 반영', JSON.parse(e.apply(list, body)).data.items.map((r) => r.status).join() === 'PAID,SHIPPING');
    const d = createRowEdits({ spec: spec(A.deleteProduct), rowKey: 'orderId', idName: null, field: null });
    d.record('DELETE', new URL('http://x/api/v1/products/A'), null);
    const left = JSON.parse(d.apply(list, body)).data;
    has('목 서버: 삭제 반영 · 전체 개수도 줄어듦', left.items.length === 1 && left.items[0].orderId === 'B' && left.totalCount === 8);
  }
  // 수정 화면의 지금 값
  const src = (n) => sourceCases[n].source?.fnName ?? null;
  const srcGot = Object.keys(sourceCases).filter((n) => !/확인 창/.test(n)).map((n) => `${n}=${src(n)}`);
  has(`수정 화면이 읽는 상세 조회 (${srcGot.join(' · ')})`, srcGot.every((x) => (/짝 없음/.test(x) ? /=null$/.test(x) : !/=null$/.test(x))));
  const edit = (n, level = 3) => cases.filter((c) => c.structure === 'fsd' && c.level === level && c.name.includes(`수정 │ ${n}`)).map((c) => main(c));
  const editHas = (n, level, ...want) => { const v = edit(n, level); has(`수정 │ ${n} L${level}: ${want.map(String).join(' ')}`, v.length > 0 && v.every((code) => want.every((w) => (w instanceof RegExp ? w.test(code) : code.includes(w))))); };
  editHas('모든 값 모양', 3, 'name: data.name,', 'price: String(data.price),', 'onSale: data.onSale,', 'tags: data.tags.map(String),', "codes: data.codes.join(', '),", 'releaseDate: data.releaseDate.slice(0, 10),', 'city: data.address.city,', "password: '',", "memo: '',", 'key={thingId}');
  editHas('비어 있을 수 있는 응답', 3, "name: data.name ?? '',", "price: data.price == null ? '' : String(data.price),", 'onSale: data.onSale ?? false,', 'tags: (data.tags ?? []).map(String),', "releaseDate: data.releaseDate?.slice(0, 10) ?? '',", "city: data.address?.city ?? '',");
  // 캐시에 남은 옛값으로 폼을 열면 그 값이 다시 저장된다 — 조회가 끝난 뒤에 연다 (모든 레벨 · 구조 · 키트)
  const filled = cases.filter((c) => /initial=\{initial\}/.test(main(c)));
  const early = filled.filter((c) => !/if \(opened !== (.+) && data !== undefined && !isFetching && !isError\) setOpened\(\1\);\n\n  if \(data === undefined \|\| opened !== \1\) \{/.test(main(c)));
  has(`수정 화면은 조회가 끝난 뒤 폼을 연다 (${filled.length}개 중 ${early.length}개 빠짐: ${early[0]?.name ?? ''})`, filled.length > 0 && early.length === 0 && new Set(filled.map((c) => c.level)).size === 5);
  editHas('경로 이름이 다름', 3, '} = useNote(id);');
  editHas('경로 이름이 다름', 4, '} = useNote({ noteId: id });');
  editHas('경로 타입이 다름', 3, '} = useDoc(Number(docId));');
  editHas('이름 바꾼 경로', 3, '} = useCode(currentCode);');
  editHas('확인 창: 주문 취소', 3, 'alertdialog', "'주문 취소'", '진행할까요?');
  has('확인 창 없음: 공개 버튼', edit('확인 창 없음: 공개').every((v) => !/alertdialog/.test(v) && /'상품 공개'/.test(v)));
  for (const c of of(/입력 │ 상품 삭제/)) has(`${c.name}: 확인 창을 거쳐 보냄 · 취소가 먼저`, /alertdialog/.test(main(c)) && !/onSubmit/.test(main(c)) && main(c).indexOf('취소') < main(c).indexOf("'삭제'") && (c.kit === 'sharedui') === /<LayerPopup/.test(main(c)));
  {
    const r = generateComponent(sourceCases['모든 값 모양'], settings, 3, { kit: 'sharedui' }, 'fsd');
    has('응답에 없는 입력칸 경고', r.warnings.some((w) => w.includes('getFull') && w.includes('password') && w.includes('memo') && !w.includes('price')));
  }

  // 비밀번호 — 가림 · 자동 완성 · 보관하지 않음 · 공백 유지, 로그인 화면은 바로 폼
  for (const c of of(/입력 │ 로그인 \(비밀번호/)) {
    const v = main(c);
    has(`${c.name}: 비밀번호 가림 · 저장된 비밀번호 채우기`, /type="password" autoComplete="current-password"/.test(v) && (v.match(/type="password"/g) ?? []).length === 1);
    has(`${c.name}: 바로 폼 · 로그인 버튼 · onSuccess`, !/입력 열기|savedCount/.test(v) && /'로그인'/.test(v) && /onSuccess\?: \((result: \w+FormResult)?\) => void/.test(v) && !/import \{[^}]*Screen/.test(v));
  }
  const loginIn = COMPONENT_SAMPLES.find((s) => /입력 │ 로그인/.test(s.name)).input();
  for (const flavor of FLAVORS.map((f) => f.value)) {
    for (const level of [1, 2, 3, 4, 5]) {
      const code = generateForm(loginIn.form, defaultFormSettings(), level, { flavor, store: 'slice' }, 'fsd').files.map((f) => f.code).join('\n');
      if (level === 5) has(`로그인 L5 ${flavor}: 비밀번호를 보관하지 않음`, /SECRET_KEYS = \['password'\]/.test(code) && !/setItem\(STORAGE_KEY, JSON\.stringify/.test(code));
      has(`로그인 L${level} ${flavor}: 비밀번호 공백을 자르지 않음`, !/password[^\n]*trim\(\)/.test(code) && /loginId[^\n]*trim\(\)/.test(code));
    }
  }
  const pwName = (n) => m.controlFor('string', n, [], {}) === 'password';
  has('비밀번호 이름', ['password', 'newPassword', 'passwordConfirm', 'user_password', 'pwd', 'userPwd', 'currentPassword'].every(pwName) && !['passwordHint', 'passwordUpdatedAt', 'name', 'keyword'].some(pwName) && m.controlFor('string', 'x', [], { format: 'password' }) === 'password');
  has('본보기 행이 없으면 늘릴 수 없음', m.exampleRowCount(spec, '{"code":200,"message":"OK","data":{"totalCount":0,"items":[]}}') === 0);
}

if (fails.length) {
  console.error(`   ✘ UI 컴포넌트 검사 ${fails.length}개 실패:`);
  for (const f of fails.slice(0, 40)) console.error(`     - ${f}`);
  process.exit(1);
}
console.log(`   ✔ UI 컴포넌트 화면 분석 · 계층 규칙 · 뷰모델 실행 · 입력 · 검색 화면 · L5 경계값 점검 검사 ${checks}개 통과 (빈 값 · 0 · 모르는 코드 · 날짜 표기 · 페이지 칸 빼기).`);
