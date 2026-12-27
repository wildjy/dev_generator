// 페이지 조립(4단계) 생성기 검증: 예시 + 경우의 수 × 레벨(1~5) × UI 키트 × 폴더 구조
//   1) 1 · 2 · 3단계 코드와 함께 실제 타입으로 tsc — 페이지가 화면에 넘기는 props 가 그 레벨의 화면과 맞는지
//   2) FSD 계층(app → pages → widgets, 공개 API 로만) · 라우트 파일 자리 · 주소 글자가 한 곳에만
//   3) 놓을 수 없는 화면의 이유 · 짝 찾기 · 주소 만들기
//   4) L4 주소 값 해석 · L5 주소 값 점검 파일 실행
//   node scripts/verify-page.mjs [--print]   (npm run verify 가 함께 실행)
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out', 'page');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const print = process.argv.includes('--print');

await build({
  stdin: {
    contents: [
      "export { generatePage, makePages, pageRoutes } from './features/page-codegen/lib/generate';",
      "export { validatePage } from './features/page-codegen/lib/validate';",
      "export { slotReason, linkState } from './features/page-codegen/lib/plan';",
      "export { baseOf, defaultPageInput, defaultPageSettings, pageFromMain, putScreen, titleOf } from './features/page-codegen/model/defaults';",
      "export { PAGE_SAMPLES } from './features/page-codegen/model/samples';",
      "export { generateComponent } from './features/component-codegen/lib/generate';",
      "export { generateForm } from './features/form-codegen/lib/generate';",
      "export { generateApiStack } from './features/api-codegen/lib/generate';",
      "export { apiItemKey, componentFromApi, defaultComponentInput, defaultComponentSettings, defaultFormSettings, FLAVORS, SCREEN_SAMPLES, screenCall, STORES } from './entities/api';",
      "export { resolveSpec, relativeSpec } from './shared/lib/modulePath';",
      "export { STRUCTURES } from './shared/config/structure';",
      "export { createNavigation, matchRoute } from './widgets/screen-preview/model/navigation';",
    ].join('\n'),
    resolveDir: join(root, 'src'),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  external: ['react'],
  outfile: join(out, 'gen.mjs'),
  logLevel: 'error',
});
const m = await import(pathToFileURL(join(out, 'gen.mjs')).href);
const { SCREEN_SAMPLES: A } = m;
const fails = [];
let checks = 0;
const has = (name, ok, got = '') => {
  checks++;
  if (!ok) fails.push(`${name}${got === '' ? '' : ` — ${got}`}`);
};

/* ───────── 입력: 예시 + 경우의 수 ───────── */
const url = (method, path) => `${method} https://api.example.com/api/v1${path}`;
const screen = (api, stack = [api], patch = {}) => ({ ...m.defaultComponentInput(), ...m.componentFromApi(api, stack), ...patch });
const page = (stack, patch = {}) => ({ ...m.pageFromMain(stack[0], stack, (a) => screen(a, stack)), ...patch });
const optional = (api) => ({ ...api, params: api.params.map((p) => (p.in === 'path' ? p : { ...p, required: false })) });
const products = optional(A.getProducts);
const create = { ...A.createProduct, invalidateKeys: 'getProducts' };
const P = (name, type = 'number', o = {}) => ({ id: `p-${name}`, name, type, in: 'path', required: true, desc: name, ...o });
const inputs = m.PAGE_SAMPLES.map((s) => ({ name: s.name, input: s.input() }));
const add = (name, input) => inputs.push({ name, input });
add('목록만', page([products]));
add('등록만', { ...m.putScreen(m.defaultPageInput(), 'form', screen(create)) });
add('상세만', { ...m.putScreen(m.defaultPageInput(), 'detail', screen(A.getProduct)) });
add('목록 + 등록, 저장한 뒤 그대로', page([products, create], { afterSave: 'stay' }));
add('첫 화면이 / (루트)', page([products, A.getProduct, create], { base: '/' }));
add('깊은 주소 /admin/orders-v2', page([A.getOrders, A.getOrderDetail], { base: '/admin/orders-v2' }));
add('꼭 넣는 조건이 있는 목록 (검색한 뒤)', page([A.getProducts, A.getProduct]));
add('더 보기 · 탭 목록', (() => {
  const v = page([A.getOrdersByStatus, A.getOrderDetail]);
  return { ...v, main: { ...v.main, withSearch: false, tabs: A.statusTabs } };
})());
// 화면끼리 이름 겹침 · 제목의 특수 글자 · 상세의 선택 쿼리 · 주소 값 이름이 이미 쓰는 변수 이름
const quoted = page([products, A.getProduct, create]);
add("제목에 ' { } < 가 있음", { ...quoted, titles: { main: "상품's {목록}", detail: '<상세>', form: '등록 & 저장' } });
const withLang = { ...A.getProduct, url: url('GET', '/products/{productId}?lang={lang}'), params: [...A.getProduct.params, P('lang', 'string', { in: 'query', required: false })] };
add('상세에 선택 쿼리', page([products, withLang]));
const named = (n, type) => ({ ...A.getProduct, url: url('GET', `/products/{${n}}`), params: [P(n, type)] });
for (const [n, type] of [['id', 'number'], ['raw', 'number'], ['router', 'string'], ['product_code', 'string']]) add(`주소 값 이름 ${n} (${type})`, m.putScreen(m.putScreen(m.defaultPageInput(), 'main', screen(products, [products])), 'detail', screen(named(n, type))));
// 같은 이름의 화면 (목록 이름 = 상세 이름) 은 검증에서 막는다

/** 목록 → 상세가 이어지지 않는 묶음은 검증이 막는다 (생성은 되므로 tsc 는 함께) */
const UNLINKED = /^주소 값 이름/;
for (const it of inputs) {
  const errs = m.validatePage(it.input);
  if (UNLINKED.test(it.name)) has(`${it.name}: 이어지지 않으면 검증이 막음`, m.linkState(it.input).on || errs.some((e) => /이을 수 없습니다/.test(e)), errs.join(' / '));
  else has(`${it.name}: 입력 검증 통과`, !errs.length, errs.join(' / '));
}

/* ───────── 판단: 놓을 수 없는 이유 · 짝 찾기 · 주소 ───────── */
{
  const why = (slot, s) => m.slotReason(slot, s) ?? '';
  has('수정 화면은 등록 자리에 못 놓음', /productId/.test(why('form', screen(A.updateProduct))));
  has('삭제 화면은 등록 자리에 못 놓음', /productId/.test(why('form', screen(A.deleteProduct))));
  has('"처음부터 열기" 가 꺼진 등록', /처음부터 열기/.test(why('form', screen(create, [create], { openForm: false }))));
  has('예전에 저장한 등록 (값 없음)', /처음부터 열기/.test(why('form', screen(create, [create], { openForm: undefined }))));
  has('로그인은 등록 자리에 놓을 수 있음 (늘 열린 폼)', !why('form', screen(A.login, [A.login], { openForm: undefined })));
  has('목록은 상세 자리에 못 놓음', !!why('detail', screen(products)));
  has('경로 값 있는 상세는 첫 화면에 못 놓음', /productId/.test(why('main', screen(A.getProduct))));
  has('경로 값 없는 상세는 첫 화면으로', /첫 화면/.test(why('detail', screen(A.getDashboardSummary))) && !why('main', screen(A.getDashboardSummary)));
  const two = { ...A.getProduct, url: url('GET', '/orders/{orderId}/lines/{lineId}'), params: [P('orderId', 'string'), P('lineId')] };
  has('경로 값 두 개인 상세', /orderId · lineId/.test(why('detail', screen(two))));
  const must = { ...A.getProduct, url: url('GET', '/products/{productId}?lang={lang}'), params: [P('productId'), P('lang', 'string', { in: 'query' })] };
  has('필수 쿼리가 있는 상세', /lang/.test(why('detail', screen(must))));
  has('필수 조건 목록: 검색 켜면 됨 · 끄면 이유', !why('main', screen(A.getProducts)) && /categoryId/.test(why('main', screen(A.getProducts, [A.getProducts], { withSearch: false }))));
  const v = page([products, A.getProduct, create, A.updateProduct, A.deleteProduct]);
  has('짝 찾기: 상세 · 등록', v.detail?.api.fnName === 'getProduct' && v.form?.api.fnName === 'createProduct' && m.linkState(v).on);
  has('짝 찾기: 수정 · 삭제를 등록으로 넣지 않음', !page([products, A.updateProduct, A.deleteProduct]).form);
  has('짝 찾기: 다른 도메인의 등록은 빼 둠', !page([A.getOrders, create]).form);
  has('주소: /products', v.base === '/products', v.base);
  for (const [u, want] of [['/api/v2/admin/orders?page=1', '/admin/orders'], ['/shops/{shopId}/items', '/shops/items'], ['/:id/notes', '/notes'], ['/', '/']]) has(`주소 ${u}`, m.baseOf({ ...products, url: `GET https://api.example.com${u}` }) === want, m.baseOf({ ...products, url: `GET https://api.example.com${u}` }));
  has('제목', m.titleOf({ description: '상품 목록 조회', name: 'x' }) === '상품 목록');
  has('검증: 빈 입력', m.validatePage(m.defaultPageInput()).length === 1);
  has('검증: 잘못된 주소', ['products', '/a b', '/a/', '/상품', '/a/[id]'].every((base) => m.validatePage({ ...v, base }).some((e) => /주소는/.test(e))));
  has('검증: 같은 페이지 이름', m.validatePage({ ...v, detail: { ...v.detail, name: v.main.name } }).some((e) => /겹칩니다/.test(e)));
  has('검증: 다른 상세를 고르면 막음', m.validatePage({ ...v, detail: screen(A.getNotice) }).some((e) => /이을 수 없습니다/.test(e)));
  const gen = (x, level) => m.generatePage(x, m.defaultPageSettings(), level, { kit: 'sharedui' }, 'fsd');
  const stale = (x) => gen(x, 3).warnings.filter((w) => /무효화할 조회 함수명/.test(w)).length;
  has('무효화가 없으면 경고 (L3+)', stale({ ...v, form: screen({ ...create, invalidateKeys: '' }) }) === 1 && !stale(v));
}

/* ───────── 미리 보기 주소 흉내 ───────── */
{
  const routes = ['/products/[productId]', '/products', '/products/new', '/'];
  const at = (u) => JSON.stringify(m.matchRoute(routes, u));
  has('주소 맞추기: 고정 주소 먼저', at('/products/new') === '{"route":"/products/new","params":{}}', at('/products/new'));
  has('주소 맞추기: 주소 값 (% 표기 그대로)', at('/products/A%201') === '{"route":"/products/[productId]","params":{"productId":"A%201"}}', at('/products/A%201'));
  has('주소 맞추기: 루트 · 없는 주소', at('/') === '{"route":"/","params":{}}' && at('/none') === 'null');
  const nav = m.createNavigation({ start: '/products', routes });
  nav.go('?page=2');
  nav.go('/products/3');
  has('주소 이동', nav.getUrl() === '/products/3');
  nav.back();
  has('뒤로: 조건까지 되살림', nav.getUrl() === '/products?page=2', nav.getUrl());
  const one = m.createNavigation();
  one.go('/preview?keyword=a');
  has('한 화면 미리 보기는 경로 그대로', one.getUrl() === '/preview?keyword=a', one.getUrl());
  one.back();
  has('한 화면: 뒤로', one.getUrl() === '/preview' && !one.canBack());
}

/* ───────── 1) 생성 → tsc ───────── */
const write = (p, c) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, c);
};
const localize = (file, files) => {
  const exists = (p) => files.some((f) => f.path === p);
  return file.code.replace(/from '(@\/[^']+)'/g, (mm, spec) => {
    const t = m.resolveSpec(file.path, spec, exists);
    return t ? `from '${m.relativeSpec(file.path, t)}'` : mm;
  });
};
write(
  join(out, 'stubs/next.d.ts'),
  [
    "declare module 'next' {",
    '  export interface Metadata { title?: string; description?: string }',
    '}',
    // null 이 섞인 타입 — pages 폴더가 함께 있는 프로젝트(FSD)의 Next.js 와 같게 (더 엄격한 쪽)
    "declare module 'next/navigation' {",
    '  export function useRouter(): { push(href: string): void; replace(href: string): void; back(): void; refresh(): void };',
    '  export function usePathname(): string | null;',
    '  export function useSearchParams(): URLSearchParams | null;',
    '  export function useParams<T extends Record<string, string | string[]> = Record<string, string | string[]>>(): T | null;',
    '}',
    '',
  ].join('\n'),
);
write(join(out, 'cases/shared/api/index.ts'), "import ky, { type KyInstance } from 'ky';\nexport default function apiClient(): KyInstance {\n  return ky.create({ prefixUrl: '/' });\n}\n");
const apiSettings = { apiClientImport: "import apiClient from '@/shared/api';", apiClientCall: 'apiClient()', typesImportPath: '../model/{domain}.types', apiImportPath: '../api', stripPrefix: '/api/v1' };
const RANK = { shared: 0, entities: 1, features: 2, widgets: 3, pages: 4, app: 5 };
/** FSD: 루트 app/ → src/pages → 그 아래 공개 API 로만 */
function fsdCheck(name, files) {
  for (const f of files) {
    const mine = /^app\//.test(f.path) ? 'app' : /^src\/(\w+)\//.exec(f.path)?.[1];
    if (!(mine in RANK)) continue;
    for (const [, spec] of f.code.matchAll(/from '(@\/[^']+)'/g)) {
      const [, layer, , deep] = /^@\/(\w+)\/([^/]+)(\/.+)?$/.exec(spec) ?? [];
      has(`${name} · ${f.path}: 아래 계층만 (${spec})`, RANK[layer] < RANK[mine]);
      if (layer !== 'shared') has(`${name} · ${f.path}: 공개 API 로만 (${spec})`, !deep);
    }
  }
  for (const f of files.filter((x) => /^src\/pages\/[^/]+\/ui\//.test(x.path))) has(`${name}: ${f.path} 의 index.ts`, files.some((x) => x.path === f.path.replace(/ui\/.*/, 'index.ts')));
}
const cases = [];
const sameFile = new Map();
for (const rule of m.STRUCTURES)
  for (const [ii, it] of inputs.entries())
    for (const level of [1, 2, 3, 4, 5])
      for (const kit of rule.id === 'fsd' ? ['sharedui', 'tailwind'] : [['sharedui', 'tailwind'][(level + ii) % 2]]) {
        const name = `${rule.id} │ ${it.name} / L${level} / ${kit}`;
        const pick = level + ii + cases.length;
        const style = { flavor: m.FLAVORS[pick % 2].value, store: m.STORES[pick % m.STORES.length].value };
        const input = { ...it.input };
        for (const s of ['main', 'detail', 'form']) if (input[s]) input[s] = { ...input[s], ...style };
        // app/store.ts 는 2단계를 출력할 때마다 그 슬라이스 하나로 나온다 (합치는 것은 사용자 — 경고로 알린다). 처음부터 열린 등록 폼은 store 를 쓰지 않으므로 다른 방식으로 검사
        const twoStores = level >= 2 && style.store === 'slice' && !!input.form && !!input.main && m.screenCall(input.main, level).search;
        const warned = m.generatePage(input, m.defaultPageSettings(), level, { kit }, rule.id).warnings;
        has(`${name}: store 가 둘일 때만 경고`, warned.length === (twoStores ? 1 : 0) && (!twoStores || /store\.ts/.test(warned[0])), warned.join(' / '));
        if (style.store === 'slice' && input.form && input.main) input.form.store = 'zustand';
        const screens = [input.main, input.detail, input.form].filter(Boolean);
        const apis = [...new Map(screens.flatMap((s) => [s.api, ...(s.bulk ? [s.bulk] : [])]).map((a) => [m.apiItemKey(a), a])).values()];
        const lower = new Map();
        const put = (files) => {
          for (const f of files) {
            const old = lower.get(f.path);
            if (old && old.code !== f.code) sameFile.set(f.path.split('/').pop(), name);
            if (!old) lower.set(f.path, f);
          }
        };
        put(m.generateApiStack(apis, { ...apiSettings, structure: rule.id }, level).files);
        for (const s of screens) {
          if (s.form && (s === input.form || m.screenCall(s, level).search)) put(m.generateForm(s.form, m.defaultFormSettings(), level, { flavor: s.flavor, store: s.store }, rule.id).files);
          put(m.generateComponent(s, m.defaultComponentSettings(), level, { kit, shape: level % 2 ? 'table' : 'cards' }, rule.id).files);
        }
        const res = m.generatePage(input, m.defaultPageSettings(), level, { kit }, rule.id);
        const pages = m.makePages(input);
        for (const f of res.files) has(`${name}: 앞 단계 파일과 겹치지 않음 (${f.path})`, !lower.has(f.path));
        has(`${name}: 파일 경로가 서로 다름`, new Set(res.files.map((f) => f.path)).size === res.files.length);
        has(`${name}: 라우트 파일 수`, res.files.filter((f) => f.path.endsWith('/page.tsx') || f.path === 'app/page.tsx').length === pages.length);
        // 주소 글자는 L3+ 에서 경로 상수 한 곳에만
        const inCode = (f) => f.code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        if (level >= 3) has(`${name}: 이동 주소는 상수로만`, !res.files.some((f) => !/\.routes(\.check)?\.ts$/.test(f.path) && /router\.push\(['`]/.test(inCode(f))));
        if (input.detail && input.main && m.linkState(input).on) has(`${name}: 행 → 상세`, res.files.some((f) => /onSelect=\{\(id\) => router\.push/.test(f.code)));
        if (input.form && input.main) has(`${name}: 저장한 뒤 이동`, res.files.some((f) => /onSuccess=/.test(f.code)) === (input.afterSave === 'list'));
        for (const f of res.files) if (/use(Router|Params)\(/.test(f.code)) has(`${name} · ${f.path}: 'use client'`, f.code.startsWith("'use client';"));
        for (const f of res.files) if (/export const metadata/.test(f.code)) has(`${name} · ${f.path}: metadata 는 서버 파일에만`, !/use client/.test(f.code));
        if (rule.id === 'fsd') fsdCheck(name, res.files);
        const dir = join(out, 'cases', `k${String(cases.length).padStart(4, '0')}`);
        const all = [...lower.values(), ...res.files];
        for (const f of all) write(join(dir, f.path), /\.tsx?$/.test(f.path) ? localize(f, all) : f.code);
        if (print) for (const f of res.files) console.log(`\n===== ${name} / ${f.path} =====\n${f.code}`);
        cases.push({ name, dir, level, structure: rule.id, input, files: res.files });
      }
writeFileSync(join(out, 'index.txt'), cases.map((c) => `${c.dir}  ←  ${c.name}`).join('\n'));
if (print) console.log('앞 단계 파일끼리 내용이 다른 것:', [...sameFile]);
const PARTS = 2;
const parts = Array.from({ length: PARTS }, (_, k) => cases.filter((_, i) => i % PARTS === k).map((c) => `${relative(out, c.dir).replace(/\\/g, '/')}/**/*`));
parts.forEach((include, k) =>
  write(
    join(out, `tsconfig.${k}.json`),
    JSON.stringify({
      compilerOptions: {
        target: 'ES2022', module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true, noEmit: true, skipLibCheck: true,
        types: ['node', 'react'], typeRoots: [join(root, 'node_modules/@types')], baseUrl: '.',
        paths: { '@/shared/api': ['cases/shared/api/index.ts'], '@/shared/ui/sharedUI/*': [join(root, 'src/shared/ui/sharedUI/*')], 'next/link': [join(root, 'src/shared/lib/next-link.tsx')] },
      },
      include: [...include, 'cases/shared/**/*', 'stubs/*.d.ts'],
    }),
  ),
);
console.log(`   · 페이지 조립: 묶음 ${inputs.length}개 × 레벨 · UI 키트 × 폴더 구조 ${m.STRUCTURES.length}가지 → ${cases.length}개 조합 (1 · 2 · 3단계 코드 포함)`);
const codes = await Promise.all(parts.map((_, k) => new Promise((done) => spawn(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(out, `tsconfig.${k}.json`)], { stdio: 'inherit' }).on('close', (code) => done(code ?? 1)).on('error', () => done(1)))));
if (codes.some((c) => c !== 0)) {
  console.error(`   ✘ 페이지 조립 생성 코드에 타입 오류가 있습니다. 케이스 목록: ${join(out, 'index.txt')}`);
  process.exitCode = 1;
}

/* ───────── 4) 주소 값 점검 파일 실행 ───────── */
let ran = 0;
for (const c of cases.filter((x) => x.level === 5 && x.structure === 'fsd')) {
  const f = c.files.find((x) => x.path.endsWith('.routes.check.ts'));
  has(`${c.name}: 점검 파일은 상세가 있을 때`, !!f === !!c.input.detail);
  if (!f) continue;
  const outfile = join(out, 'run', `${relative(join(out, 'cases'), c.dir)}.mjs`);
  await build({ entryPoints: [join(c.dir, f.path)], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error' });
  const mod = await import(pathToFileURL(outfile).href);
  const got = Object.values(mod).find((v) => typeof v === 'function')();
  has(`${c.name}: 주소 값 점검 통과`, Array.isArray(got) && got.length === 0, JSON.stringify(got));
  ran++;
}
if (fails.length) {
  console.error(`   ✘ 페이지 조립 검사 ${fails.length}개 실패\n${fails.slice(0, 30).map((f) => `     - ${f}`).join('\n')}`);
  process.exit(1);
}
if (process.exitCode) process.exit(1);
console.log(`   ✔ 페이지 조립 타입 · 계층 규칙 · 이어짐 · 주소 판단 검사 ${checks}개 통과 (L5 주소 값 점검 ${ran}개 실행).`);
