// 어떤 API 문서가 들어와도 3 · 4단계가 맞는지: 문서 모양을 조합해 실제 사용 순서대로 끝까지 통과시킨다
//   문서 읽기(readOpenApi) → 1단계 입력 → 3단계 화면(정렬 · 검색 켬) → 4단계 페이지(팝업 / 상세) → 코드 → tsc
//   1) 화면 판단 기대값 — 페이지 번호 방식 · 정렬(필드 · 방향) · 날짜 칸 · 지연 파라미터 빼기
//   2) 목 서버에 그 화면이 보내는 요청을 그대로 보내 본다 — 페이지가 겹치거나 빠지지 않고, 정렬이 이어지고, 기간이 맞게 걸러지는지
//   조합은 두 축씩 모든 짝이 한 번은 나오게 (pairwise) 고른다 — 실행마다 같다
//   node scripts/verify-matrix.mjs   (npm run verify 가 함께 실행)
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out', 'matrix');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
await build({
  stdin: {
    contents: [
      "export { generatePage } from './features/page-codegen/lib/generate';",
      "export { validatePage } from './features/page-codegen/lib/validate';",
      "export { linkState, slotFix, slotReason } from './features/page-codegen/lib/plan';",
      "export { defaultPageSettings, pageFromMain } from './features/page-codegen/model/defaults';",
      "export { generateComponent } from './features/component-codegen/lib/generate';",
      "export { validateComponent } from './features/component-codegen/lib/validate';",
      "export { generateForm } from './features/form-codegen/lib/generate';",
      "export { generateApiStack } from './features/api-codegen/lib/generate';",
      "export { readOpenApi, toApiInput, uniqueFnNames } from './features/swagger-import';",
      "export { createEnv } from './features/api-test/model/env';",
      "export { analyzeScreen, buildSpec, componentFromApi, controlPlan, defaultApiSettings, defaultComponentInput, defaultComponentSettings, defaultFormSettings, FLAVORS, screenCall, STORES } from './entities/api';",
      "export { resolveSpec, relativeSpec } from './shared/lib/modulePath';",
      "export { STRUCTURES } from './shared/config/structure';",
    ].join('\n'),
    resolveDir: join(root, 'src'),
    loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', external: ['react'], outfile: join(out, 'gen.mjs'), logLevel: 'error',
});
const m = await import(pathToFileURL(join(out, 'gen.mjs')).href);
const fails = [];
let checks = 0;
const has = (name, ok, got = '') => {
  checks++;
  if (!ok) fails.push(`${name}${got === '' ? '' : ` — ${got}`}`);
};

/* ───────── 문서 모양의 축 ───────── */
const AXES = {
  version: ['2.0', '3.0', '3.1'],
  wrapper: ['', 'data', 'result'],
  list: ['array', 'items', 'content', 'products'],
  total: ['totalCount', 'total', 'totalElements', 'totalPages', 'none'],
  paging: ['none', 'page+size', 'pageNo+pageSize(0부터)', 'limit+skip', 'limit+offset', 'cursor', 'limit만'],
  sort: ['none', 'sort 선택지', 'sort 자유', 'sortBy+order', 'orderBy+direction(대문자)', 'sort_by+sort_order'],
  date: ['none', 'from+to date', 'startDate+endDate date-time', 'modifiedAfter+modifiedBefore ISO', 'createdFrom+createdTo 시간대 없음', 'startYmd+endYmd 표기 모름'],
  id: ['숫자 id', '글자 productNo', '없음'],
  method: ['GET', 'POST 본문'],
  required: ['선택', '필수'],
  sample: ['실제 응답', '구조만'],
};
const names = Object.keys(AXES);
/** 모든 두 축의 값 짝이 나올 때까지 — 아직 안 나온 짝을 가장 많이 담는 줄을 고른다 */
function pairwise() {
  const left = new Set();
  names.forEach((a, i) => names.slice(i + 1).forEach((b) => AXES[a].forEach((x) => AXES[b].forEach((y) => left.add(`${a}=${x}|${b}=${y}`)))));
  let seed = 7;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const pairs = (row) => names.flatMap((a, i) => names.slice(i + 1).map((b) => `${a}=${row[a]}|${b}=${row[b]}`));
  const rows = [];
  while (left.size) {
    const [p, q] = [...left][0].split('|').map((s) => [s.slice(0, s.indexOf('=')), s.slice(s.indexOf('=') + 1)]);
    let best = null;
    for (let k = 0; k < 60; k++) {
      const row = Object.fromEntries(names.map((nm) => [nm, AXES[nm][rnd(AXES[nm].length)]]));
      row[p[0]] = p[1];
      row[q[0]] = q[1];
      const score = pairs(row).filter((x) => left.has(x)).length;
      if (!best || score > best.score) best = { row, score };
    }
    pairs(best.row).forEach((x) => left.delete(x));
    rows.push(best.row);
  }
  return rows;
}

/* ───────── 조합 → OpenAPI 문서 ───────── */
const ID = { '숫자 id': 'id', '글자 productNo': 'productNo', 없음: null };
function makeDoc(x) {
  const real = {};
  const v2 = x.version === '2.0';
  const idKey = ID[x.id];
  const str = (o = {}) => ({ type: 'string', ...o });
  const int = { type: 'integer' };
  const item = { type: 'object', required: [...(idKey ? [idKey] : []), 'name', 'price'], properties: { ...(idKey ? { [idKey]: idKey === 'id' ? int : str() } : {}), name: str({ description: '상품명' }), price: { type: 'number' }, soldOut: { type: 'boolean' }, createdAt: str({ format: 'date-time' }), meta: { type: 'object', properties: { updatedAt: str({ format: 'date-time' }) } } } };
  const row = (i) => ({ ...(idKey ? { [idKey]: idKey === 'id' ? i + 1 : `P-${i + 1}` } : {}), name: `상품 ${String.fromCharCode(65 + ((i * 7) % 26))}`, price: [39000, 25000, 89000][i % 3], soldOut: i % 2 === 0, createdAt: `2026-12-${String(20 - i).padStart(2, '0')}T10:00:00`, meta: { updatedAt: `2026-12-${String(22 - i).padStart(2, '0')}T10:00:00` } });
  const rows = [0, 1, 2].map(row);
  const totals = x.total === 'none' ? {} : { [x.total]: x.total === 'totalPages' ? 1 : 3 };
  const listBody = x.list === 'array' ? rows : { [x.list]: rows, ...totals };
  const listSchema = x.list === 'array' ? { type: 'array', items: item } : { type: 'object', properties: { [x.list]: { type: 'array', items: item }, ...Object.fromEntries(Object.keys(totals).map((k) => [k, int])) } };
  const wrap = (schema, ex) => (x.wrapper ? [{ type: 'object', properties: { success: { type: 'boolean' }, [x.wrapper]: schema } }, { success: true, [x.wrapper]: ex }] : [schema, ex]);
  const respond = ([schema]) => ({ 200: v2 ? { description: 'ok', schema } : { description: 'ok', content: { 'application/json': { schema } } } });
  // 실제 응답을 1단계에 붙여 넣은 경우 — 없으면 문서 구조로 만든 예시(숫자 0 · 행 1개) 그대로
  if (x.sample === '실제 응답') Object.assign(real, { list: wrap(listSchema, listBody)[1], item: wrap(item, rows[0])[1] });
  const req = x.required === '필수';
  const P = [];
  const add = (name, schema, o = {}) => P.push({ name, schema, required: req, ...o });
  const pg = x.paging;
  if (pg === 'page+size') { add('page', int, { description: '페이지 (1부터)' }); add('size', int); }
  if (pg.startsWith('pageNo')) { add('pageNo', int, { description: '페이지 번호 (0부터)' }); add('pageSize', int); }
  if (pg.startsWith('limit')) add('limit', int);
  if (pg === 'limit+skip') add('skip', int);
  if (pg === 'limit+offset') add('offset', int);
  if (pg === 'cursor') { add('cursor', str()); add('size', int); }
  if (x.sort === 'sort 선택지') add('sort', str({ enum: ['priceAsc', 'priceDesc'] }));
  if (x.sort === 'sort 자유') add('sort', str());
  if (x.sort === 'sortBy+order') { add('sortBy', str()); add('order', str()); }
  if (x.sort.startsWith('orderBy')) { add('orderBy', str({ enum: ['name', 'price'] })); add('direction', str({ enum: ['ASC', 'DESC'] })); }
  if (x.sort === 'sort_by+sort_order') { add('sort_by', str()); add('sort_order', str()); }
  const day = (a, b, schema, da, db) => { add(a, schema, { description: da, required: false }); add(b, schema, { description: db, required: false }); };
  if (x.date === 'from+to date') day('from', 'to', str({ format: 'date' }), '시작일', '종료일');
  if (x.date.startsWith('startDate')) day('startDate', 'endDate', str({ format: 'date-time' }), undefined, undefined);
  if (x.date.startsWith('modifiedAfter')) day('modifiedAfter', 'modifiedBefore', str(), 'ISO 8601 date; return items updated after this time.', 'ISO 8601 date; return items updated before this time.');
  if (x.date.startsWith('createdFrom')) day('createdFrom', 'createdTo', str(), "등록 시작 (yyyy-MM-dd'T'HH:mm:ss)", "등록 끝 (yyyy-MM-dd'T'HH:mm:ss)");
  if (x.date.startsWith('startYmd')) day('startYmd', 'endYmd', str(), undefined, undefined);
  add('delay', int, { required: false, description: 'Artificial response delay in milliseconds (0–5000).' });
  add('keyword', str(), { required: false, description: '검색어' });
  const post = x.method !== 'GET';
  const params = P.map(({ schema, ...p }) => ({ in: 'query', ...p, ...(v2 ? schema : { schema }) }));
  const bodySchema = { type: 'object', required: P.filter((p) => p.required).map((p) => p.name), properties: Object.fromEntries(P.map((p) => [p.name, { ...p.schema, description: p.description }])) };
  const list = { tags: ['products'], operationId: post ? 'searchProducts' : 'getProducts', responses: respond(wrap(listSchema, listBody)), ...(post ? (v2 ? { parameters: [{ in: 'body', name: 'body', schema: bodySchema }] } : { requestBody: { content: { 'application/json': { schema: bodySchema } } } }) : { parameters: params }) };
  const paths = { [post ? '/products/search' : '/products']: { [post ? 'post' : 'get']: list } };
  if (idKey) paths[`/products/{${idKey}}`] = { get: { tags: ['products'], operationId: 'getProduct', parameters: [{ in: 'path', name: idKey, required: true, ...(v2 ? { type: idKey === 'id' ? 'integer' : 'string' } : { schema: idKey === 'id' ? int : str() }) }], responses: respond(wrap(item, rows[0])) } };
  return { real, doc: { ...(v2 ? { swagger: '2.0' } : { openapi: x.version === '3.0' ? '3.0.3' : '3.1.0' }), info: { title: 'm', version: '1' }, paths } };
}

/* ───────── 입력 만들기 ───────── */
const rowsPick = pairwise();
const items = rowsPick.map((x, i) => {
  const name = `#${i + 1} ${names.map((k) => x[k] || '감싸개 없음').join(' · ')}`;
  const made = makeDoc(x);
  const doc = m.readOpenApi(made.doc);
  const stack = doc.ops.map((op) => m.toApiInput(doc, op, undefined, { unwrapKey: x.wrapper }).input);
  m.uniqueFnNames(stack);
  for (const a of stack) {
    const v = /Products$/.test(a.fnName) ? made.real.list : made.real.item;
    if (v) a.responseExample = JSON.stringify(v);
  }
  // 조회 POST 는 사용자가 용도를 "조회용" 으로 고른다 (이름으로 이미 조회용이면 그대로)
  for (const a of stack) if (/^search/.test(a.fnName)) a.purpose = 'query';
  const api = stack.find((a) => /Products$/.test(a.fnName)) ?? stack[0];
  const all = [api, ...stack.filter((a) => a !== api)];
  const screen = (a) => ({ ...m.defaultComponentInput(), ...m.componentFromApi(a, all), pageSize: 5 });
  const main = screen(api);
  const a = m.analyzeScreen(api, all);
  // 화면에서 정렬 스위치를 켠다 — 선택지를 모르면 추천을, 추천도 없으면 직접 적은 두 개
  const hint = a.sortParams?.[0];
  if (hint) {
    const known = hint.options.length ? m.controlPlan(hint).options : hint.suggest?.length ? hint.suggest : [{ value: 'price,asc', label: '낮은 가격순' }, { value: 'price,desc', label: '높은 가격순' }];
    main.sort = { param: hint.param.name, options: known };
  }
  // 필수 정렬 칸은 검색 화면에 보이지 않으므로 2단계에서 기본값을 넣는다 (안내대로)
  const own = [hint?.param.name, hint?.dir?.param.name];
  if (main.form) main.form = { ...main.form, fields: main.form.fields.map((f) => (f.required && own.includes(f.name) && !f.defaultValue ? { ...f, defaultValue: hint.dir?.param.name === f.name ? hint.dir.asc : main.sort.options[0].value } : f.required && f.name === 'cursor' ? { ...f, defaultValue: 'c' } : f)) };
  // 셋에 하나는 검색 조건 없이 (조건을 밖에서 받는 목록)
  if (i % 3 === 2) {
    main.withSearch = false;
    // 꼭 넣어야 하는 조건이 남으면 4단계가 막고 "검색 조건" 켜기를 권한다 — 권한 대로 켠다
    const why = m.slotReason('main', main);
    const fix = why && m.slotFix('main', main);
    if (why) has(`${name}: 막은 이유와 고치기`, /검색 조건/.test(why) && !!fix, why);
    if (fix) Object.assign(main, fix.screen);
  }
  const page = { ...m.pageFromMain(api, all, (s) => (s === api ? main : screen(s))), main, detailAs: i % 2 ? 'popup' : 'page' };
  return { name, x, api, all, main, a, page, hint };
});

/* ───────── 1) 판단 기대값 ───────── */
for (const { name, x, main, a, page, hint } of items) {
  has(`${name}: 목록으로 읽음`, a.kind === 'list', `${a.kind} ${a.why.join(' / ')}`);
  if (a.kind !== 'list') continue;
  const count = x.list !== 'array' && !['none', 'totalPages'].includes(x.total);
  const pages = x.list !== 'array' && x.total === 'totalPages';
  const numbered = /^page/.test(x.paging); // 전체 개수가 없으면 다음 여부로 한 쪽씩 (openEnd)
  if (numbered) has(`${name}: 전체 개수를 모르는 페이지`, !!a.openEnd === !(count || pages), `${a.openEnd}`);
  const skip = /skip|offset/.test(x.paging) && count;
  has(`${name}: 페이지 번호`, (a.paging === 'pages') === (numbered || skip), `${a.paging} — ${a.why.join(' / ')}`);
  has(`${name}: 화면에서 나누기는 전부 주는 API 만`, !!a.whole === (x.paging === 'none' && !pages) && !!main.clientPages === !!a.whole, `${a.whole}`);
  has(`${name}: 정렬을 켤 수 있음`, !!hint === (x.sort !== 'none'), JSON.stringify(a.sortParams?.map((h) => h.param.name)));
  if (x.sort.includes('+')) has(`${name}: 정렬 방향을 함께`, !!hint?.dir && main.sort.options.some((o) => o.dir === hint.dir.desc) && main.sort.options.some((o) => o.dir === hint.dir.asc), JSON.stringify(main.sort));
  const f = (n) => main.form?.fields.find((y) => y.name === n);
  has(`${name}: 응답 지연은 검색 조건이 아님`, !f('delay') && !!f('keyword'));
  const want = { 'from+to date': ['from', 'to', 'date', undefined, undefined], 'startDate+endDate date-time': ['startDate', 'endDate', 'date', 'start', 'end'], 'modifiedAfter+modifiedBefore ISO': ['modifiedAfter', 'modifiedBefore', 'date', 'start', 'end'], 'createdFrom+createdTo 시간대 없음': ['createdFrom', 'createdTo', 'date', 'startLocal', 'endLocal'], 'startYmd+endYmd 표기 모름': ['startYmd', 'endYmd', 'text', undefined, undefined] }[x.date];
  if (want) has(`${name}: 날짜 칸 · 보내는 시각`, f(want[0])?.control === want[2] && f(want[1])?.control === want[2] && f(want[0])?.sendAs === want[3] && f(want[1])?.sendAs === want[4], JSON.stringify([f(want[0]), f(want[1])]));
  if (x.date.startsWith('modified')) has(`${name}: 영어 설명 대신 짧은 라벨`, f('modifiedAfter')?.label === '수정일 시작' && f('modifiedBefore')?.label === '수정일 끝', f('modifiedAfter')?.label);
  has(`${name}: 3단계 입력 검증`, !m.validateComponent(main).length, m.validateComponent(main).join(' / '));
  has(`${name}: 4단계 입력 검증`, !m.validatePage(page).length, m.validatePage(page).join(' / '));
  if (ID[x.id]) has(`${name}: 상세가 추천되고 이어짐`, !!page.detail && m.linkState(page).on, JSON.stringify(m.linkState(page)));
}

/* ───────── 2) 목 서버 — 화면이 보내는 요청 그대로 ───────── */
const ROWS = 23;
const SIZE = 5;
let asked = 0;
for (const { name, x, api, main, a, hint } of items) {
  if (a.kind !== 'list') continue;
  const st = m.defaultApiSettings();
  const spec = m.buildSpec(api, st, 2);
  const cols = a.columns.map((c) => ({ key: c.key, role: c.role, options: [] }));
  const env = m.createEnv({ settings: st, all: [{ input: api, spec }], mode: 'mock', scenario: 'ok', baseUrl: '', headers: {}, searchMock: { ignore: [] }, listMock: { pageStart: a.pageStart, grow: { count: ROWS, idKey: a.idKey, columns: cols } } });
  const must = (main.form?.fields ?? []).filter((f) => f.required).map((f) => [f.name, f.type === 'number' ? Number(f.defaultValue || 1) : f.defaultValue || 'x']);
  const send = async (q) => {
    asked++;
    const all = Object.fromEntries(Object.entries({ ...Object.fromEntries(must), ...q }).filter(([, v]) => v !== undefined));
    const post = x.method !== 'GET';
    const qs = new URLSearchParams(Object.entries(all).map(([k, v]) => [k, String(v)])).toString();
    const r = await env.tracedFetch(`${spec.rawPath.startsWith('/') ? '' : '/'}${spec.rawPath}${post ? '' : `?${qs}`}`, post ? { method: 'POST', body: JSON.stringify(all), headers: { 'content-type': 'application/json' } } : undefined);
    const j = await r.json();
    const d = spec.wrapper ? j[spec.wrapper.key] : j;
    return { ok: r.ok, list: Array.isArray(d) ? d : a.rowsKey ? d?.[a.rowsKey] : undefined, d, j };
  };
  const key = (r) => (a.idKey ? r[a.idKey] : JSON.stringify(r));
  const pageOf = (k) => (a.paging !== 'pages' ? {} : { [a.pageParam.name]: a.offset ? (k - 1) * SIZE : a.pageStart + k - 1, ...(a.sizeParam ? { [a.sizeParam.name]: SIZE } : x.paging.startsWith('pageNo') ? { pageSize: SIZE } : { size: SIZE }) });
  const first = await send(pageOf(1));
  has(`${name}: 요청이 통과함`, first.ok && Array.isArray(first.list), JSON.stringify(first.j).slice(0, 200));
  if (!first.ok || !Array.isArray(first.list)) continue;
  const readAll = async (extra) => {
    if (a.paging !== 'pages') return (await send(extra)).list;
    const got = [];
    for (let k = 1; k <= Math.ceil(ROWS / SIZE); k++) got.push(...(await send({ ...pageOf(k), ...extra })).list);
    return got;
  };
  const whole = await readAll({});
  if (a.paging === 'pages' || a.whole) has(`${name}: 모든 페이지를 이으면 빠짐 · 겹침 없이 ${ROWS}개`, whole.length === ROWS && (!a.idKey || new Set(whole.map(key)).size === ROWS), `${whole.length} / ${new Set(whole.map(key)).size}`);
  if (a.paging === 'pages' && !a.openEnd) has(`${name}: 화면의 전체 페이지 수`, (a.totalPagesKey ? first.d[a.totalPagesKey] : Math.ceil(first.d[a.totalKey] / SIZE)) === Math.ceil(ROWS / SIZE), JSON.stringify({ ...first.d, [a.rowsKey]: undefined }));
  if (hint) for (const o of main.sort.options) {
    const got = await readAll({ [hint.param.name]: o.value, ...(hint.dir ? { [hint.dir.param.name]: o.dir } : {}) });
    const field = /price/i.test(o.value) ? 'price' : o.value;
    const down = /desc/i.test(o.dir ?? o.value);
    const vals = got.map((r) => r[field]);
    has(`${name}: 정렬 ${o.label} 이 페이지를 넘어 이어짐`, vals.length > 1 && new Set(vals).size > 1 && vals.every((v, i) => !i || (down ? vals[i - 1] >= v : vals[i - 1] <= v)), vals.slice(0, 8).join());
  }
  const days = (main.form?.fields ?? []).filter((f) => f.control === 'date');
  if (days.length === 2) {
    const text = (f, d) => (!f.sendAs ? d : ((t) => (f.sendAs.endsWith('Local') ? t : new Date(t).toISOString()))(`${d}T${f.sendAs.startsWith('start') ? '00:00:00' : '23:59:59'}`));
    const at = (r) => (/modified/.test(days[0].name) ? r.meta?.updatedAt : r.createdAt)?.slice(0, 10);
    const dates = [...new Set(whole.map(at))].sort();
    const [lo, hi] = [dates[Math.floor(dates.length / 4)], dates[Math.floor((dates.length * 3) / 4)]];
    const got = await readAll({ [days[0].name]: text(days[0], lo), [days[1].name]: text(days[1], hi) });
    const expected = whole.filter((r) => at(r) >= lo && at(r) <= hi).length;
    if (whole.length === ROWS) has(`${name}: 기간 ${days[0].name} ~ ${days[1].name} (양 끝 날 포함)`, got.every((r) => at(r) >= lo && at(r) <= hi) && got.length === expected && expected > 0 && expected < ROWS, `${got.length} / ${expected}`);
  }
}

/* ───────── 3) 코드 → tsc ───────── */
const write = (p, c) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, c); };
const apiSettings = { apiClientImport: "import apiClient from '@/shared/api';", apiClientCall: 'apiClient()', typesImportPath: '../model/{domain}.types', apiImportPath: '../api', stripPrefix: '/api/v1' };
write(join(out, 'stubs/next-navigation.d.ts'), "declare module 'next/navigation' {\n  export function useRouter(): { push(href: string): void; replace(href: string): void; back(): void; refresh(): void };\n  export function usePathname(): string | null;\n  export function useSearchParams(): URLSearchParams | null;\n  export function useParams<T = Record<string, string | string[]>>(): T | null;\n  export function notFound(): never;\n}\n");
write(join(out, 'stubs/next.d.ts'), "declare module 'next' {\n  export interface Metadata { title?: string; description?: string }\n}\n");
write(join(out, 'cases/shared/api/index.ts'), "import ky, { type KyInstance } from 'ky';\nexport default function apiClient(): KyInstance {\n  return ky.create({ prefixUrl: '/' });\n}\n");
const localize = (file, files) => file.code.replace(/from '(@\/[^']+)'/g, (mm, spec) => { const t = m.resolveSpec(file.path, spec, (p) => files.some((f) => f.path === p)); return t ? `from '${m.relativeSpec(file.path, t)}'` : mm; });
const cases = [];
for (const [i, it] of items.entries()) {
  if (it.a.kind !== 'list') continue;
  for (const level of [1, 2, 3, 4, 5]) {
    // 키트 · 구조 · 폼 방식 · 화면 상태는 돌려 가며 — 모두 나온다
    const k = i + level;
    const kit = ['sharedui', 'tailwind'][k % 2];
    const rule = m.STRUCTURES[(i + (level >> 1)) % m.STRUCTURES.length];
    const style = { flavor: m.FLAVORS[(k >> 1) % 2].value, store: m.STORES[k % m.STORES.length].value };
    const input = { ...it.page, main: { ...it.main, ...style }, ...(it.page.detail ? { detail: { ...it.page.detail, ...style } } : {}), form: null };
    const files = new Map();
    const put = (r) => r.files.forEach((f) => files.has(f.path) || files.set(f.path, f));
    const screens = [input.main, input.detail].filter(Boolean);
    const name = `${it.name} / L${level} ${kit} ${rule.id} ${style.flavor} ${style.store}`;
    try {
      put(m.generateApiStack(screens.map((s) => s.api), { ...apiSettings, structure: rule.id }, level));
      for (const s of screens) {
        if (s.form && m.screenCall(s, level).search) put(m.generateForm(s.form, m.defaultFormSettings(), level, style, rule.id));
        put(m.generateComponent(s, m.defaultComponentSettings(), level, { kit, shape: k % 3 ? 'table' : 'cards' }, rule.id));
      }
      const res = m.generatePage(input, m.defaultPageSettings(), level, { kit }, rule.id);
      has(`${name}: 페이지 파일`, res.files.length > 0, res.warnings.join(' / '));
      put(res);
    } catch (e) {
      has(`${name}: 생성`, false, e.message);
      continue;
    }
    const all = [...files.values()];
    const dir = join(out, 'cases', `k${String(cases.length).padStart(4, '0')}`);
    for (const f of all) write(join(dir, f.path), /\.tsx?$/.test(f.path) ? localize(f, all) : f.code);
    const code = all.map((f) => f.code).join('\n');
    if (it.main.withSearch && /^(startDate|modifiedAfter)/.test(it.x.date)) has(`${name}: 고른 날을 시각으로 바꿔 보냄`, /T00:00:00`\)\.toISOString\(\)/.test(code) && /T23:59:59`\)\.toISOString\(\)/.test(code));
    if (it.a.offset) has(`${name}: 건너뛸 개수`, /\(page - 1\) \* PAGE_SIZE/.test(code));
    cases.push({ name, dir });
  }
}
writeFileSync(join(out, 'index.txt'), cases.map((c) => `${c.dir}  ←  ${c.name}`).join('\n'));
writeFileSync(join(out, 'pages.json'), JSON.stringify(items.map((it) => ({ name: it.name, x: it.x, page: it.page }))));
const PARTS = 2;
const codes = await Promise.all(Array.from({ length: PARTS }, (_, k) => {
  const include = cases.filter((_, i) => i % PARTS === k).map((c) => `${relative(out, c.dir).replace(/\\/g, '/')}/**/*`);
  write(join(out, `tsconfig.${k}.json`), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true, noEmit: true, skipLibCheck: true, types: ['node', 'react'], typeRoots: [join(root, 'node_modules/@types')], baseUrl: '.', paths: { '@/shared/api': ['cases/shared/api/index.ts'], '@/shared/ui/sharedUI/*': [join(root, 'src/shared/ui/sharedUI/*')], 'next/link': [join(root, 'src/shared/lib/next-link.tsx')] } }, include: [...include, 'cases/shared/**/*', 'stubs/*.d.ts'] }));
  return new Promise((done) => spawn(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(out, `tsconfig.${k}.json`)], { stdio: 'inherit' }).on('close', (c) => done(c ?? 1)).on('error', () => done(1)));
}));
console.log(`   · API 문서 조합: ${names.length}개 축의 모든 두 값 짝 → 문서 ${items.length}개 × 레벨 5 = ${cases.length}개 코드 묶음, 목 서버 요청 ${asked}번`);
if (codes.some(Boolean)) fails.push(`생성 코드에 타입 오류가 있습니다. 케이스 목록: ${join(out, 'index.txt')}`);
if (fails.length) {
  console.error(`   ✘ API 문서 조합 검사 ${fails.length}개 실패\n${fails.slice(0, 200).map((f) => `     - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`   ✔ API 문서 조합 검사 ${checks}개 통과 (화면 판단 · 페이지 · 정렬 · 기간 · 타입).`);
