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
      "export { asPopup, baseOf, candidates, linkState, linkTo, pairReason, slotFix, slotReason } from './features/page-codegen/lib/plan';",
      "export { blockErrors, BLOCKS, moveBlock, newBlock } from './features/page-codegen/model/blocks';",
      "export { defaultPageInput, defaultPageSettings, pageFromMain, putScreen, titleOf } from './features/page-codegen/model/defaults';",
      "export { PAGE_SAMPLES } from './features/page-codegen/model/samples';",
      "export { generateComponent } from './features/component-codegen/lib/generate';",
      "export { generateForm } from './features/form-codegen/lib/generate';",
      "export { generateApiStack } from './features/api-codegen/lib/generate';",
      "export { apiItemKey, componentFromApi, defaultComponentInput, defaultComponentSettings, defaultFormSettings, FLAVORS, SCREEN_SAMPLES, screenCall, screenComponent, SHARED_UI_PARTS, STORES } from './entities/api';",
      "export { resolveSpec, relativeSpec } from './shared/lib/modulePath';",
      "export { STRUCTURES } from './shared/config/structure';",
      "export { fillPage } from './widgets/screen-preview/model/fillPage';",
      "export { createNavigation, matchRoute } from './widgets/screen-preview/model/navigation';",
    ].join('\n'),
    resolveDir: join(root, 'src'),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  external: ['react', 'react-dom'],
  loader: { '.css': 'empty', '.svg': 'dataurl' },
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
const products = optional(A.fetchProducts);
const create = { ...A.createProduct, invalidateKeys: 'fetchProducts' };
const P = (name, type = 'number', o = {}) => ({ id: `p-${name}`, name, type, in: 'path', required: true, desc: name, ...o });
const inputs = m.PAGE_SAMPLES.map((s) => ({ name: s.name, input: s.input() }));
const add = (name, input) => inputs.push({ name, input });
add('목록만', page([products]));
add('등록만', { ...m.putScreen(m.defaultPageInput(), 'form', screen(create)) });
add('상세만', { ...m.putScreen(m.defaultPageInput(), 'detail', screen(A.fetchProduct)) });
add('목록 + 등록, 저장한 뒤 그대로', page([products, create], { afterSave: 'stay' }));
add('첫 화면이 / (루트)', page([products, A.fetchProduct, create], { base: '/' }));
add('깊은 주소 /admin/orders-v2', page([A.fetchOrders, A.fetchOrderDetail], { base: '/admin/orders-v2' }));
add('꼭 넣는 조건이 있는 목록 (검색한 뒤)', page([A.fetchProducts, A.fetchProduct]));
add('더 보기 · 탭 목록', (() => {
  const v = page([A.fetchOrdersByStatus, A.fetchOrderDetail]);
  return { ...v, main: { ...v.main, withSearch: false, tabs: A.statusTabs } };
})());
// 화면끼리 이름 겹침 · 제목의 특수 글자 · 상세의 선택 쿼리 · 주소 값 이름이 이미 쓰는 변수 이름
const quoted = page([products, A.fetchProduct, create]);
add("제목에 ' { } < 가 있음", { ...quoted, titles: { main: "상품's {목록}", detail: '<상세>', form: '등록 & 저장' } });
const withLang = { ...A.fetchProduct, url: url('GET', '/products/{productId}?lang={lang}'), params: [...A.fetchProduct.params, P('lang', 'string', { in: 'query', required: false })] };
add('상세에 선택 쿼리', page([products, withLang]));
const named = (n, type) => ({ ...A.fetchProduct, url: url('GET', `/products/{${n}}`), params: [P(n, type)] });
for (const [n, type] of [['id', 'number'], ['raw', 'number'], ['router', 'string'], ['product_code', 'string']]) add(`주소 값 이름 ${n} (${type})`, m.putScreen(m.putScreen(m.defaultPageInput(), 'main', screen(products, [products])), 'detail', screen(named(n, type))));
// 블록: 종류 전부 × 위 · 아래 × 페이지마다, 선택 켬 · 끔, 특수 글자 · 여러 줄, 같은 종류 여러 개(상수 이름), 이미지 · 이동 주소 일부 · 전부
const every = (on) =>
  ['top', 'bottom'].flatMap((at, k) =>
    m.BLOCKS.map((b, i) => ({ ...m.newBlock(b.kind, at), id: `b${k * 10 + i}`, on, tone: ['info', 'warn', 'error'][(i + k) % 3], ...(b.kind === 'notice' && k ? { text: "한 줄 {값} <b> 'x'" } : {}), ...(b.kind === 'toggle' || (b.kind === 'heading' && k) ? { title: `제목 "큰" & {중} <소> '${i}'`, text: '첫 줄\n둘째 줄 `x` ${y}' } : {}) })),
  );
const slides = (...xs) => ({ ...m.newBlock('slider', 'top'), items: xs.map(([title, text, image, href]) => ({ title, text, image, href })) });
const full = page([products, A.fetchProduct, create]);
const tip = { title: '도움 "말"', text: '여러 줄\n설명 {a}' };
add('블록 모두 (켬)', { ...full, blocks: { main: every(true), detail: every(true), form: every(true) }, tips: { main: tip, detail: { title: '', text: '설명만' }, form: tip } });
add('블록 모두 (끔) · 팝업 상세', { ...full, detailAs: 'popup', blocks: { main: every(false), detail: every(false), form: every(false) }, tips: { main: tip, detail: tip } });
add('슬라이더: 이미지 · 이동 주소 일부', { ...full, blocks: { main: [slides(['가', '글', '/a.png', '/products/1'], ['나', '', '', ''])], detail: [slides(['가', '', 'https://example.com/a.png', 'https://example.com'])] } });
add('슬라이더: 이미지 · 이동 주소 전부', { ...full, blocks: { main: [slides(['가', '글', '/a.png', '/products/1'], ['나', '글', '/b.png', '/products/2'])] } });
add('팝업 상세 · 처음 열 때 코드 받기', { ...full, detailAs: 'popup', lazyDetail: true });
add('처음 열 때 코드 받기를 켰지만 상세 페이지', { ...full, lazyDetail: true });
add('팝업 상세 (글자 값) · 등록 없음', page([A.fetchOrders, A.fetchOrderDetail], { detailAs: 'popup' }));
add('팝업 상세 · 더 보기 · 페이지 번호 없음', (() => {
  const v = page([products, A.fetchProduct], { detailAs: 'popup' });
  return { ...v, main: { ...v.main, noPages: true } };
})());
const whole = { ...products, url: url('GET', '/products'), params: [], responseExample: products.responseExample.replace(/"totalCount": ?\d+,/, '') };
add('전부 돌려주는 목록 (화면에서 나눔) · 팝업 상세', page([whole, A.fetchProduct], { detailAs: 'popup' }));
const Q = (name, type = 'string') => P(name, type, { in: 'query', required: false });
const skipList = { ...products, url: url('GET', '/products?limit={limit}&skip={skip}&sortBy={sortBy}&order={order}&delay={delay}'), params: [Q('limit', 'number'), Q('skip', 'number'), Q('sortBy'), Q('order'), Q('delay', 'number')], unwrapKey: '', schema: undefined, responseExample: JSON.stringify({ products: [{ id: 1, title: 'a', price: 10 }], total: 1, skip: 0, limit: 30 }) };
add('skip · limit 페이지와 sortBy · order 정렬', page([skipList, A.fetchProduct], {}));
{
  const v = inputs[inputs.length - 1].input;
  v.main.sort = { param: 'sortBy', options: [{ value: 'price', label: '낮은 가격순', dir: 'asc' }, { value: 'price', label: '높은 가격순', dir: 'desc' }] };
}
add('팝업으로 두었지만 목록이 없음', { ...m.putScreen(m.defaultPageInput(), 'detail', screen(A.fetchProduct)), detailAs: 'popup' });
// 행의 값(글자)과 상세가 받는 값(숫자)의 타입이 다른 경우
const textId = { ...products, responseExample: products.responseExample.replace(/"id": ?(10\d)/g, '"id": "$1"') };
add('팝업 상세: 행은 글자 · 상세는 숫자', page([textId, A.fetchProduct], { detailAs: 'popup' }));
// 수정 · 삭제: 상세 있음 · 팝업 · 상세 없음 · 첫 화면 없음, 주소 값 이름 · 타입이 상세와 다름, 이름 바꾼 경로, 지금 값 없이 여는 수정, POST 삭제
const upd = { ...A.updateProduct, invalidateKeys: 'fetchProducts, fetchProduct' };
const del = { ...A.deleteProduct, invalidateKeys: 'fetchProducts' };
const crud = page([products, A.fetchProduct, create, upd, del]);
const without = (v, ...slots) => slots.reduce((x, s) => m.putScreen(x, s, null), v);
add('수정 · 삭제: 팝업 상세', { ...crud, detailAs: 'popup' });
add('수정 · 삭제: 상세 없이 목록 → 수정', without(crud, 'detail'));
add('수정 · 삭제: 첫 화면 없음', { ...without(crud, 'main', 'form'), base: '/products' });
add('삭제만: 첫 화면 없음', { ...without(crud, 'main', 'form', 'edit'), base: '/products' });
add('수정만', { ...without(crud, 'main', 'detail', 'form', 'remove'), base: '/products' });
// 버튼 조건: 상세 페이지 · 팝업 · 끄기 · 숨기기 · 하나만 · 첫 화면 없음 · 버튼이 없는 묶음 · 오류의 "목록으로"
const ruled = (v, rules, errors) => ({ ...v, detail: { ...v.detail, rules, errors } });
const rule = (values, o = {}) => ({ field: 'stock', values, reason: '', ...o });
const BACK = [{ status: 404, text: '없음', server: false, act: 'back' }];
for (const detailAs of ['page', 'popup']) {
  const v = { ...crud, detailAs };
  add(`조건 둘 다 · ${detailAs}`, ruled(v, { edit: rule('0', { reason: '같은 이유' }), remove: rule('0, 1', { reason: '같은 이유' }) }, BACK));
  add(`조건 숨기기 · ${detailAs}`, ruled(v, { edit: rule('0', { hide: true }), remove: rule('1', { hide: true }) }));
  add(`조건 삭제만 · ${detailAs}`, ruled(v, { remove: rule('0') }));
  add(`조건은 있지만 버튼이 없음 · ${detailAs}`, ruled(without(v, 'edit', 'remove'), { edit: rule('0'), remove: rule('0') }, BACK));
}
add('조건: 첫 화면 없음', ruled({ ...without(crud, 'main', 'form'), base: '/products' }, { edit: rule('0'), remove: rule('0', { hide: true }) }, BACK));
add('조건: 수정만 있는 묶음', ruled(without(crud, 'remove'), { edit: rule('0'), remove: rule('0') }));
add('수정한 뒤 목록으로 · 루트 주소', { ...crud, afterEdit: 'list', base: '/' });
add('수정 페이지의 블록 · 툴팁', { ...crud, blocks: { edit: every(true) }, tips: { edit: tip } });
const at = (a, name, type, tail = '') => ({ ...a, url: a.url.replace(/\/products\/\{productId\}$/, `/products/{${name}}${tail}`), params: [P(name, type)] });
const pairOf = (e, d, detailAs = 'page', st = [products, A.fetchProduct]) => page([...st, e, d].filter(Boolean), { detailAs });
for (const as of ['page', 'popup']) add(`수정 · 삭제: 주소 값 이름 · 타입이 상세와 다름 (${as})`, pairOf(at(upd, 'id', 'string'), at(del, 'no', 'string'), as));
const textDetail = at(A.fetchProduct, 'productId', 'string');
for (const as of ['page', 'popup']) add(`수정 · 삭제: 상세는 글자 · 수정은 숫자 (${as})`, pairOf(upd, del, as, [textId, textDetail]));
add('수정 · 삭제: 모두 글자', pairOf(at(upd, 'productId', 'string'), at(del, 'productId', 'string'), 'page', [textId, textDetail]));
add('수정 · 삭제: 글자 · 상세 없음', without(pairOf(at(upd, 'productId', 'string'), at(del, 'productId', 'string'), 'page', [textId, textDetail]), 'detail'));
add('수정: 본문에 같은 이름이 있어 이름 바꾼 경로', pairOf({ ...upd, bodyExample: JSON.stringify({ productId: 1, name: 'a', price: 1 }) }, del));
const price = { ...at(upd, 'productId', 'number', '/price'), method: 'PATCH', fnName: 'updatePrice', typeName: 'PriceSaved', description: '가격 수정', bodyExample: '{"price":1}' };
price.url = price.url.replace('PUT', 'PATCH');
add('수정: 하위 주소 PATCH', pairOf(price, null));
add('수정: 지금 값 없이 처음부터 열기', m.putScreen(pairOf(null, del), 'edit', { ...screen({ ...price, bodyExample: '{"reason":"a"}' }, [price]), openForm: true }));
const delPost = { ...at(del, 'productId', 'number', '/delete'), method: 'POST', fnName: 'removeProduct', typeName: 'Removed' };
delPost.url = delPost.url.replace('DELETE', 'POST');
add('삭제: POST', pairOf(null, delPost));
for (const [n, type] of [['id', 'number'], ['raw', 'number'], ['router', 'string'], ['product_code', 'string']]) add(`수정 · 삭제: 상세의 주소 값 이름 ${n} (${type})`, pairOf(at(upd, n, type), at(del, n, type), 'page', [products, named(n, type)]));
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
  has('경로 값 있는 상세는 첫 화면에 못 놓음', /productId/.test(why('main', screen(A.fetchProduct))));
  has('경로 값 없는 상세는 첫 화면으로', /첫 화면/.test(why('detail', screen(A.fetchDashboardSummary))) && !why('main', screen(A.fetchDashboardSummary)));
  const two = { ...A.fetchProduct, url: url('GET', '/orders/{orderId}/lines/{lineId}'), params: [P('orderId', 'string'), P('lineId')] };
  has('경로 값 두 개인 상세', /orderId · lineId/.test(why('detail', screen(two))));
  const must = { ...A.fetchProduct, url: url('GET', '/products/{productId}?lang={lang}'), params: [P('productId'), P('lang', 'string', { in: 'query' })] };
  has('필수 쿼리가 있는 상세', /lang/.test(why('detail', screen(must))));
  has('필수 조건 목록: 검색 켜면 됨 · 끄면 이유', !why('main', screen(A.fetchProducts)) && /categoryId/.test(why('main', screen(A.fetchProducts, [A.fetchProducts], { withSearch: false }))));
  const v = page([products, A.fetchProduct, create, A.updateProduct, A.deleteProduct]);
  has('짝 찾기: 상세 · 등록', v.detail?.api.fnName === 'fetchProduct' && v.form?.api.fnName === 'createProduct' && m.linkState(v).on);
  has('짝 찾기: 수정 · 삭제를 등록으로 넣지 않음', !page([products, A.updateProduct, A.deleteProduct]).form);
  has('짝 찾기: 다른 도메인의 등록은 빼 둠', !page([A.fetchOrders, create]).form);
  has('주소: /products', v.base === '/products', v.base);
  for (const [u, want] of [['/api/v2/admin/orders?page=1', '/admin/orders'], ['/shops/{shopId}/items', '/shops/items'], ['/:id/notes', '/notes'], ['/', '/']]) has(`주소 ${u}`, m.baseOf({ ...products, url: `GET https://api.example.com${u}` }) === want, m.baseOf({ ...products, url: `GET https://api.example.com${u}` }));
  has('제목', m.titleOf({ description: '상품 목록 조회', name: 'x' }) === '상품 목록');
  has('검증: 빈 입력', m.validatePage(m.defaultPageInput()).length === 1);
  has('검증: 잘못된 주소', ['products', '/a b', '/a/', '/상품', '/a/[id]'].every((base) => m.validatePage({ ...v, base }).some((e) => /주소는/.test(e))));
  has('검증: 같은 페이지 이름', m.validatePage({ ...v, detail: { ...v.detail, name: v.main.name } }).some((e) => /겹칩니다/.test(e)));
  has('검증: 다른 상세를 고르면 막음', m.validatePage({ ...v, detail: screen(A.fetchNotice) }).some((e) => /이을 수 없습니다/.test(e)));
  const gen = (x, level) => m.generatePage(x, m.defaultPageSettings(), level, { kit: 'sharedui' }, 'fsd');
  const stale = (x) => gen(x, 3).warnings.filter((w) => /^등록한 뒤.*무효화할 조회 함수명/.test(w)).length;
  has('무효화가 없으면 경고 (L3+)', stale({ ...v, form: screen({ ...create, invalidateKeys: '' }) }) === 1 && !stale(v));
}

/* ───────── 추천 · 고칠 수 있는 것 · 블록 ───────── */
{
  const stack = [products, A.fetchProduct, A.fetchNotice, create, A.updateProduct, A.deleteProduct, A.fetchDashboardSummary, A.fetchOrders];
  const of = (a) => screen(a, stack);
  const main = of(products);
  const names = (slot, mn = main, st = stack) => m.candidates(slot, { ...m.defaultPageInput(), main: mn }, st, of).map((c) => `${c.best ? '*' : c.disabled ? '-' : ''}${c.api.fnName}`).join(' ');
  has('추천: 상세 — 이어지는 것 먼저, 못 잇는 것은 끔', names('detail').startsWith('*fetchProduct ') && /-fetchNotice/.test(names('detail')), names('detail'));
  has('추천: 등록 — 수정 · 삭제는 끔', names('form') === '*createProduct -updateProduct -deleteProduct', names('form'));
  has('추천: 첫 화면 — 경로 값 있는 상세는 끔', /-fetchProduct/.test(names('main', null)) && !/-fetchProducts|-fetchDashboardSummary/.test(names('main', null)), names('main', null));
  has('추천: 다른 도메인의 등록은 고를 수 있되 추천 아님', names('form', of(A.fetchOrders)) === 'createProduct -updateProduct -deleteProduct', names('form', of(A.fetchOrders)));
  has('추천: 요약이 첫 화면이면 상세를 끔', !/(^| )[*a-z]/.test(names('detail', of(A.fetchDashboardSummary))), names('detail', of(A.fetchDashboardSummary)));
  has('추천: 못 고르는 것마다 이유', ['main', 'detail', 'form', 'edit', 'remove'].every((s) => m.candidates(s, { ...m.defaultPageInput(), main }, stack, of).every((c) => !c.disabled || c.note)));
  has('추천: 쌓인 것이 없으면 비어 있음', names('detail', main, [products]) === '' && names('form', main, []) === '');
  const closed = screen(create, [create], { openForm: undefined });
  has('고치기: 처음부터 열기', m.slotFix('form', closed)?.screen.openForm === true && !m.slotFix('form', of(A.updateProduct)) && !m.slotFix('form', of(create)));
  const bare = screen(A.fetchProducts, [A.fetchProducts], { withSearch: false });
  has('고치기: 검색 조건 켜기', m.slotFix('main', bare)?.screen.withSearch === true);
  has('고칠 수 있는 것은 고를 수 있음', !m.candidates('form', { ...m.defaultPageInput(), main }, [create], () => closed)[0].disabled);
  const off = { ...main, linkDetail: false };
  has('잇기: 꺼 둔 행 누르기 · 상세를 나중에 쌓음', m.linkTo(off, A.fetchProduct)?.linkDetail === true && m.linkState({ ...m.defaultPageInput(), main: m.linkTo(screen(products), A.fetchProduct), detail: of(A.fetchProduct) }).on);
  has('잇기: 이미 이어졌으면 그대로 · 못 잇는 상세', m.linkTo(main, A.fetchProduct) === main && m.linkTo(main, A.fetchNotice) === null);

  const kinds = (bs) => bs?.map((b) => `${b.at[0]}${b.id}`).join(' ');
  const two = [{ ...m.newBlock('heading', 'top'), id: '1' }, { ...m.newBlock('notice', 'top'), id: '2' }, { ...m.newBlock('toggle', 'bottom'), id: '3' }];
  has('블록 옮기기: 같은 자리에서', kinds(m.moveBlock(two, '2', -1)) === 't2 t1 b3');
  has('블록 옮기기: 화면을 건너', kinds(m.moveBlock(two, '2', 1)) === 't1 b2 b3' && kinds(m.moveBlock(two, '3', -1)) === 't1 t2 t3');
  has('블록 옮기기: 끝에서 멈춤', m.moveBlock(two, '1', -1) === null && m.moveBlock(two, '3', 1) === null);
  has('블록 옮기기: 원래 목록은 그대로', kinds(two) === 't1 t2 b3');
  has('새 블록은 바로 쓸 수 있음', m.BLOCKS.every((b) => !m.blockErrors(m.newBlock(b.kind, 'top')).length));
  has('새 블록 id 는 겹치지 않음', m.newBlock('notice', 'top', [{ id: 'b2' }]).id === 'b3');
  const bad = (kind, p) => m.blockErrors({ ...m.newBlock(kind, 'top'), ...p }).length > 0;
  has('빈 내용은 막음', bad('heading', { title: ' ' }) && bad('notice', { text: '' }) && bad('accordion', { items: [] }) && bad('toggle', { text: '' }));
  has('같은 제목 · 빈 항목은 막음', bad('accordion', { items: [{ title: 'a', text: '' }] }) && bad('accordion', { items: [{ title: 'a', text: 'b' }, { title: 'a', text: 'c' }] }));
  has('잘못된 주소는 막음', ['javascript:alert(1)', '//example.com', 'a.png', '/a b'].every((href) => bad('slider', { items: [{ title: 'a', text: '', image: '', href }] })));
  has('검증이 블록 오류를 알림', m.validatePage({ ...full, blocks: { main: [{ ...m.newBlock('heading', 'top'), title: '' }] } }).some((e) => /⑤ 첫 화면 · 제목/.test(e)) && m.validatePage({ ...full, tips: { main: { title: '', text: '' } } }).length === 1);
  has('뺀 페이지의 블록은 보지 않음', !m.validatePage({ ...page([products]), blocks: { form: [{ ...m.newBlock('heading', 'top'), title: '' }] } }).length);
}

/* ───────── 수정 · 삭제: 자리 · 짝 · 추천 ───────── */
{
  const why = (slot, s) => m.slotReason(slot, s) ?? '';
  has('짝 찾기: 수정 · 삭제까지', crud.edit?.api.fnName === 'updateProduct' && crud.remove?.api.fnName === 'deleteProduct' && !m.validatePage(crud).length);
  has('짝 찾기: 상세가 없으면 수정 · 삭제를 저절로 넣지 않음', !page([products, upd, del]).edit && !page([products, upd, del]).remove);
  has('수정 · 삭제 자리에 맞지 않는 API', /수정 API/.test(why('edit', screen(create))) && /수정 API/.test(why('edit', screen(del))) && /삭제 API/.test(why('remove', screen(upd))) && /변경 API/.test(why('edit', screen(A.fetchProduct))));
  has('리뷰 등록(경로 값 있는 POST)은 수정이 아님', /수정 API/.test(why('edit', screen(A.createReview))));
  const two = (a) => ({ ...a, url: a.url.replace('/products/{productId}', '/orders/{orderId}/lines/{lineId}'), params: [P('orderId', 'string'), P('lineId')] });
  has('경로 값 두 개인 수정 · 삭제', /orderId · lineId/.test(why('edit', screen(two(upd)))) && /orderId · lineId/.test(why('remove', screen(two(del)))));
  const none = (a) => ({ ...a, url: a.url.replace('/{productId}', ''), params: [] });
  has('경로 값 없는 수정 · 삭제', /주소에서 받을 값이 없/.test(why('edit', screen(none(upd)))) && /주소에서 받을 값이 없/.test(why('remove', screen(none(del)))));
  has('사유를 함께 받는 삭제', /입력칸이 있는 삭제/.test(why('remove', screen({ ...del, bodyExample: '{"reason":"a"}' }))));
  const blind = screen(price, [price], { openForm: false });
  has('지금 값도 없고 닫혀 있는 수정: 켜면 됨', /처음부터 열기/.test(why('edit', blind)) && m.slotFix('edit', blind)?.screen.openForm === true);
  const errs = (v) => m.validatePage(v).join(' / ');
  has('상세도 수정도 없는 삭제', /놓을 상세 · 수정 화면이 없습니다.*일괄 처리/.test(errs(without(crud, 'detail', 'edit'))), errs(without(crud, 'detail', 'edit')));
  has('열 곳이 없는 수정', /열 곳이 없습니다/.test(errs({ ...without(crud, 'detail', 'remove'), edit: { ...blind, openForm: true } })));
  has('다른 항목의 수정 · 삭제', /다른 항목/.test(errs({ ...page([A.fetchOrders, A.fetchOrderDetail]), edit: screen(upd, [A.fetchProduct, upd]), titles: { ...crud.titles } })) && /다른 항목/.test(errs({ ...page([A.fetchOrders, A.fetchOrderDetail]), remove: screen(del) })));
  const order = (id, dom) => m.pairReason('remove', { ...m.defaultPageInput(), detail: screen(A.fetchProduct), remove: screen({ ...del, domain: dom, url: `DELETE https://api.example.com/api/v1/${id}`, params: [P(/\{(\w+)\}/.exec(id)[1])] }) });
  has('같은 항목: 앞 주소가 달라도 이름이 같으면 · 도메인이 같고 id 면', !order('admin/products/{productId}', 'admin') && !order('admin/products/{id}', 'product'));
  has('다른 항목: 이름이 다름 · 도메인이 다른 id', !!order('products/reviews/{reviewId}', 'product') && !!order('orders/{id}', 'order'));
  const stack = [products, A.fetchProduct, create, price, upd, del, two(upd)];
  const of = (a) => screen(a, stack);
  const names = (slot, v) => m.candidates(slot, v, stack, of).map((c) => `${c.best ? '*' : c.disabled ? '-' : ''}${c.api.fnName}`).join(' ');
  has('추천: 수정 — 항목 전체를 고치는 PUT 먼저', names('edit', without(crud, 'edit')).startsWith('*updateProduct updatePrice -'), names('edit', without(crud, 'edit')));
  has('추천: 삭제', names('remove', without(crud, 'remove')).startsWith('*deleteProduct -'), names('remove', without(crud, 'remove')));
  has('추천: 상세 없이 — 목록에서 바로 여는 수정', names('edit', without(crud, 'detail', 'edit', 'remove')).startsWith('*updateProduct'), names('edit', without(crud, 'detail', 'edit', 'remove')));
  has('추천: 놓을 곳이 없으면 삭제를 끔', !/(^| )[*a-z]/.test(names('remove', without(crud, 'detail', 'edit', 'remove'))));
  // 예전에 저장한 묶음 (수정 · 삭제 자리가 없던 때)
  const old = page([products, A.fetchProduct, create]);
  const { edit: _e, remove: _r, afterEdit: _a, ...rest } = { ...old, titles: { main: old.titles.main, detail: old.titles.detail, form: old.titles.form } };
  has('예전 저장값: 검증 · 출력이 같음', !m.validatePage(rest).length && [1, 3, 5].every((L) => JSON.stringify(m.generatePage(rest, m.defaultPageSettings(), L, { kit: 'sharedui' }, 'fsd')) === JSON.stringify(m.generatePage(old, m.defaultPageSettings(), L, { kit: 'sharedui' }, 'fsd'))));
  const warn = (v, L = 3) => m.generatePage(v, m.defaultPageSettings(), L, { kit: 'sharedui' }, 'fsd').warnings.filter((w) => /무효화/.test(w)).join(' / ');
  const keys = (v, slot, invalidateKeys) => ({ ...v, [slot]: { ...v[slot], api: { ...v[slot].api, invalidateKeys } } });
  has('경고: 수정의 무효화에 빠진 조회만', /updateProduct .*에 fetchProduct 을/.test(warn(keys(crud, 'edit', 'fetchProducts'))) && /fetchProducts · fetchProduct 을/.test(warn(keys(crud, 'edit', ''))) && !warn(crud) && !warn(keys(crud, 'edit', ''), 2));
  has('경고: 삭제의 무효화 — 목록이 빠짐 · 지운 상세를 다시 조회', /deleteProduct .*fetchProducts 을/.test(warn(keys(crud, 'remove', ''))) && /404.*fetchProduct 을\(를\) 빼/.test(warn(keys(crud, 'remove', 'fetchProducts, fetchProduct'))));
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
  return file.code.replace(/(from |import\()'(@\/[^']+)'/g, (mm, head, spec) => {
    const t = m.resolveSpec(file.path, spec, exists);
    return t ? `${head}'${m.relativeSpec(file.path, t)}'` : mm;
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
    "declare module 'next/dynamic' {",
    "  import type { ComponentType, ReactNode } from 'react';",
    '  export default function dynamic<P = object>(loader: () => Promise<ComponentType<P> | { default: ComponentType<P> }>, options?: { loading?: () => ReactNode; ssr?: boolean }): ComponentType<P>;',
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
    for (const [, spec] of f.code.matchAll(/(?:from |import\()'(@\/[^']+)'/g)) {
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
        for (const s of ['main', 'detail', 'form', 'edit', 'remove']) if (input[s]) input[s] = { ...input[s], ...style };
        // app/store.ts 는 2단계를 출력할 때마다 그 슬라이스 하나로 나온다 (합치는 것은 사용자 — 경고로 알린다). 처음부터 열린 등록 폼은 store 를 쓰지 않으므로 다른 방식으로 검사
        const twoStores = level >= 2 && style.store === 'slice' && !!(input.form || input.edit) && !!input.main && m.screenCall(input.main, level).search;
        const warned = m.generatePage(input, m.defaultPageSettings(), level, { kit }, rule.id).warnings;
        has(`${name}: store 가 둘일 때만 경고`, warned.filter((w) => /store\.ts/.test(w)).length === (twoStores ? 1 : 0), warned.join(' / '));
        const popup = m.asPopup(input);
        const sliders = Object.entries(input.blocks ?? {}).some(([s, bs]) => input[s] && bs.some((b) => b.kind === 'slider'));
        has(`${name}: 슬라이더가 있을 때만 설치 안내`, warned.filter((w) => /npm install swiper/.test(w)).length === (sliders ? 1 : 0) && warned.length === Number(twoStores) + Number(sliders), warned.join(' / '));
        if (style.store === 'slice' && input.main) for (const s of ['form', 'edit', 'remove']) if (input[s]) input[s].store = 'zustand';
        const screens = [input.main, input.detail, input.form, input.edit, input.remove].filter(Boolean);
        const apis = [...new Map(screens.flatMap((s) => [s.api, ...(s.bulk ? [s.bulk] : []), ...(s.source ? [s.source] : [])]).map((a) => [m.apiItemKey(a), a])).values()];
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
          if (s.form && ([input.form, input.edit, input.remove].includes(s) || m.screenCall(s, level).search)) put(m.generateForm(s.form, m.defaultFormSettings(), level, { flavor: s.flavor, store: s.store }, rule.id).files);
          put(m.generateComponent(s, m.defaultComponentSettings(), level, { kit, shape: level % 2 ? 'table' : 'cards' }, rule.id).files);
        }
        const res = m.generatePage(input, m.defaultPageSettings(), level, { kit }, rule.id);
        const pages = m.makePages(input);
        for (const f of res.files) has(`${name}: 앞 단계 파일과 겹치지 않음 (${f.path})`, !lower.has(f.path));
        has(`${name}: 파일 경로가 서로 다름`, new Set(res.files.map((f) => f.path)).size === res.files.length);
        has(`${name}: 라우트 파일 수`, res.files.filter((f) => f.path.endsWith('/page.tsx') || f.path === 'app/page.tsx').length === pages.length);
        // 주소 글자는 L3+ 에서 경로 상수 한 곳에만
        const inCode = (f) => f.code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        if (level >= 3) has(`${name}: 이동 주소는 상수로만`, !res.files.some((f) => !/\.routes(\.check)?\.ts$/.test(f.path) && /router\.(push|replace)\(['`]/.test(inCode(f))));
        const code = res.files.map((f) => f.code).join('\n');
        if (popup) has(`${name}: 팝업이면 상세 주소가 없음`, !/\[\w+\]\/page\.tsx/.test(res.files.map((f) => f.path).join('\n')) && /<LayerPopup isOpen/.test(code) && !/router\.push\([^)]*detail/.test(code));
        {
          const lazy = popup && !!input.lazyDetail;
          const comp = input.detail && m.screenComponent(input.detail);
          has(`${name}: 지연 로딩은 팝업에서 켰을 때만`, /from 'next\/dynamic'/.test(code) === lazy && (!lazy || (new RegExp(`const ${comp} = dynamic\\(\\(\\) => import\\(`).test(code) && !new RegExp(`import \\{ ${comp} \\} from`).test(res.files.filter((f) => /ListPage|page\.tsx/.test(f.path)).map((f) => f.code).join('\n')))));
        }
        if (popup) has(`${name}: 팝업 높이 제한 · 제목과 닫기는 고정 · 본문만 스크롤`, /max-h-\[min\(80dvh,560px\)\] landscape:max-h-\[min\(80dvh,560px\)\]/.test(code) && /<LayerPopup\.Header[\s\S]*<CloseButton[\s\S]*<\/LayerPopup\.Header>\s*<LayerPopup\.Body addClass="min-h-0/.test(code));
        else has(`${name}: 팝업은 골랐을 때만`, !/LayerPopup/.test(code));
        // 블록은 키트와 상관없이 sharedUI 공통 컴포넌트로
        for (const [s, bs] of Object.entries(input.blocks ?? {})) if (input[s]) for (const b of bs) if (b.kind !== 'empty') has(`${name}: ${b.kind} 는 sharedUI`, new RegExp(`import .*\\b${{ heading: 'Title', notice: 'Notice', accordion: b.on ? 'AccordionOne' : 'Accordion', toggle: 'ToggleBox', slider: 'SwiperSlider', media: 'Title' }[b.kind]}\\b.* from '@/shared/ui/sharedUI/`).test(code));
        if (Object.values(input.tips ?? {}).some(Boolean)) has(`${name}: 툴팁은 sharedUI`, /import \{ ToolTip \} from '@\/shared\/ui\/sharedUI/.test(code));
        has(`${name}: 기본 태그로 대신하지 않음`, !/<details|snap-x|<dialog/.test(code));
        const ids = [...code.matchAll(/^\s+id="([^"]+)"/gm)].map((x) => x[1]);
        has(`${name}: 슬라이더 id 가 서로 다름`, new Set(ids).size === ids.length, ids.join(' '));
        if (input.blocks) has(`${name}: 내용 파일은 L3 부터`, res.files.some((f) => f.path.endsWith('.content.ts')) === level >= 3);
        if (input.detail && input.main && !popup && m.linkState(input).on) has(`${name}: 행 → 상세`, res.files.some((f) => /onSelect=\{\(id\) => router\.push/.test(f.code)));
        if (input.form && input.main && !input.edit && !input.remove) has(`${name}: 저장한 뒤 이동`, res.files.some((f) => /onSuccess=/.test(f.code)) === (input.afterSave === 'list'));
        if (input.edit || input.remove) {
          const views = res.files.filter((f) => /<h1/.test(f.code));
          const holder = popup ? 'main' : input.detail ? 'detail' : 'edit';
          const own = (slot) => views[pages.findIndex((p) => p.slot === slot)]?.code ?? '';
          const drop = input.remove && new RegExp(`<${m.screenComponent(input.remove)} `);
          if (drop) has(`${name}: 삭제 버튼은 한 곳(${holder})에만`, views.filter((f) => drop.test(f.code)).length === 1 && drop.test(own(holder)));
          if (drop) has(`${name}: 삭제한 뒤`, popup ? /onSuccess=\{\(\) => (\{\n\s+)?setSelected\(null\)/.test(own('main')) && /queryClient\.invalidateQueries/.test(own('main')) === (level <= 2) : input.main ? /router\.replace\(/.test(own(holder)) : /router\.back\(\)/.test(own(holder)));
          if (input.edit) {
            has(`${name}: 수정 페이지 주소`, /\[\w+\]\/edit$/.test(pages.find((p) => p.slot === 'edit').url));
            // Next.js 는 같은 자리의 주소 값 이름이 하나여야 한다
            has(`${name}: 주소 값 이름이 하나`, new Set(pages.flatMap((p) => p.url.match(/\[\w+\]/g) ?? [])).size === 1);
            const saved = /onSuccess=\{\(\) => router\.push\(([^\n]*)\)\} \/>/.exec(own('edit'))?.[1] ?? '';
            const toDetail = !!input.detail && !popup && input.afterEdit !== 'list';
            has(`${name}: 수정한 뒤 ${toDetail ? '상세' : '첫 화면'}`, toDetail ? /\.detail\(|\$\{/.test(saved) : input.main ? /\.main|^'/.test(saved) : saved === '', saved);
            if (input.detail) has(`${name}: "수정" 버튼`, />\s*수정\s*</.test(own(holder)));
            else if (input.main) has(`${name}: 행 → 수정`, /onSelect=\{\(id\) => router\.push\((\w+\.edit|`[^`]*\/edit`)/.test(own('main')));
          }
          has(`${name}: 쓰지 않는 import 없음`, res.files.every((f) => [...f.code.matchAll(/^import (?:\{ ([^}]+) \}|(\w+)) from/gm)].every(([, a, b]) => (a ? a.split(',') : [b]).every((x) => { const n = x.trim().replace(/^type /, ''); return (f.code.match(new RegExp(`\\b${n}\\b`, 'g')) ?? []).length > 1; }))));
        }
        {
          const r = input.detail?.rules ?? {};
          const on = ['remove', 'edit'].filter((k) => r[k] && input[k]);
          has(`${name}: 버튼 조건은 버튼이 있을 때만`, (code.match(/renderActions=/g) ?? []).length === (on.length ? 1 : 0));
          for (const k of ['remove', 'edit']) has(`${name}: ${k} 조건`, new RegExp(`blocked\\.${k}`).test(code) === on.includes(k));
          for (const k of on) has(`${name}: ${k} ${r[k].hide ? '숨기기' : '끄기'}`, r[k].hide ? code.includes(`{!blocked.${k} && (`) : code.includes(`{blocked.${k} ? (`) && /disabled[ >]/.test(code));
          has(`${name}: 오류의 "목록으로" 는 갈 곳이 있을 때만`, /onBack=/.test(code) === (!!input.detail?.errors && !!input.main));
          if (on.length && popup) has(`${name}: 팝업 아래 버튼 줄이 없음`, !/LayerPopup\.Footer/.test(code));
        }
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
/* ───────── API 테스트 저장값이 4단계 미리 보기까지 ───────── */
{
  const listApi = { ...A.fetchOrders, fnName: 'fetchShopOrders', url: url('GET', '/orders?categoryId={categoryId}&page={page}'), params: [P('categoryId', 'number', { in: 'query' }), P('page', 'number', { in: 'query', required: false })], responseExample: JSON.stringify({ pageSize: 20, page: 1, rows: [{ id: 1, name: 'a' }] }) };
  delete listApi.schema;
  const base = page([listApi]);
  const values = (v, saved) => m.fillPage(v, (api) => saved[m.apiItemKey(api)] ?? {});
  const def = (s, name) => s.form.fields.find((f) => f.name === name)?.defaultValue;
  const saved = { [m.apiItemKey(listApi)]: { categoryId: '77', page: '3' } };
  const got = values(base, saved);
  has('저장값: 필수 검색 조건', base.main.withSearch && def(got.input.main, 'categoryId') === '77' && got.applied.map((a) => `${a.name}=${a.value}`).join() === 'categoryId=77', JSON.stringify(got.applied));
  has('저장값: 원래 입력 · 출력 코드는 그대로', def(base.main, 'categoryId') !== '77');
  has('저장값: 없으면 그대로', values(base, {}).applied.length === 0 && values(base, {}).input.main === base.main);
  has('저장값: 검색 조건을 끄면 채울 칸이 없음', values({ ...base, main: { ...base.main, withSearch: false } }, saved).applied.length === 0);
  for (const { value: flavor } of m.FLAVORS) for (const { value: store } of m.STORES) for (const level of [1, 2, 3, 4, 5]) {
    const code = m.generateForm(got.input.main.form, m.defaultFormSettings(), level, { flavor, store }).files.map((f) => f.code).join('\n');
    has(`저장값: 폼 코드에 들어감 ${flavor} · ${store} · L${level}`, /categoryId: '?77/.test(code));
  }
  // 등록 (본문 JSON 통째로 저장) — 여러 화면이면 이름 앞에 화면
  const field = base && screen(create).form.fields.find((f) => f.in === 'body' && f.type === 'string' && f.control === 'text').name;
  const both = values(page([listApi, create], { form: screen(create, [create], { openForm: true }) }), { ...saved, [m.apiItemKey(create)]: { __body: JSON.stringify({ [field]: '저장한 이름' }) } });
  has('저장값: 등록 본문', def(both.input.form, field) === '저장한 이름' && both.applied.some((a) => a.name === `등록 ${field}`) && both.applied.some((a) => a.name === '첫 화면 categoryId'), JSON.stringify(both.applied));
  // 상세 · 수정부터 여는 묶음은 주소 값으로, 목록이 있으면 고른 행의 값으로
  const id = m.screenCall(screen(A.fetchProduct), 3).spec.pathParams[0].name;
  const one = { [m.apiItemKey(A.fetchProduct)]: { [id]: '205' } };
  const alone = m.putScreen(m.defaultPageInput(), 'detail', screen(A.fetchProduct));
  has('저장값: 상세만이면 주소 값', values(alone, one).item === '205' && values(alone, {}).item === undefined);
  has('저장값: 목록이 있으면 주소 값은 행에서', values(page([products, A.fetchProduct]), one).item === undefined);
}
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
  has(`${c.name}: 점검 파일은 상세 주소가 있을 때`, !!f === ((!!c.input.detail && !m.asPopup(c.input)) || !!c.input.edit));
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
