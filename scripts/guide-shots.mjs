/**
 * 사용 설명서 이미지 다시 찍기 — public/guide/*.webp
 *
 *   npm run guide:shots          (빌드 → 촬영 → 다시 빌드해 dist/guide 에도 복사)
 *   CHROME_PATH=... npm run guide:shots
 *   node scripts/guide-shots.mjs --only module   (빌드 뒤, 모듈 조립 이미지만)
 *
 * 하는 일: 게이트(dist)와 예시 Swagger 문서 서버를 잠깐 띄우고, 헤드리스 Chrome 으로 화면을 조작하며
 * 설명서(src/pages/guide/model/content.ts)가 가리키는 이미지를 찍는다. 예시 데이터만 쓴다 (상품 · 주문, example.com).
 * 끝나면 띄운 게이트 · 문서 서버 · Chrome 을 모두 끈다.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'guide');
const GATE_PORT = 5197;
const DOC_PORT = 5198;
const CDP_PORT = 9341;
const onlyModule = process.argv.includes('--only') && process.argv.at(-1) === 'module';
const W = 1440;
const SCALE = 2; // 선명하게 2배로 찍고 화면에서는 절반 크기로 보여 준다

const chrome =
  process.env.CHROME_PATH ||
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].find((p) => existsSync(p));
if (!chrome) throw new Error('Chrome(또는 Edge)을 찾지 못했습니다. CHROME_PATH=경로 로 알려 주세요.');
if (!existsSync(join(ROOT, 'dist', 'index.html'))) throw new Error('dist/index.html 이 없습니다. npm run build 먼저.');
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cleanup = [];
const stopAll = () => cleanup.splice(0).reverse().forEach((f) => { try { f(); } catch { /* 이미 꺼짐 */ } });
process.on('exit', stopAll);

/* ── 예시 Swagger 문서 서버 (문서 2개: 상품 · 주문) */
const shop = JSON.parse(readFileSync(join(ROOT, 'scripts', 'fixtures', 'openapi-sample.json'), 'utf8'));
const order = {
  openapi: '3.0.1',
  info: { title: 'Order API', version: '1.0.0' },
  paths: { '/shop/api/orders': { get: { tags: ['주문'], summary: '주문 목록', operationId: 'getOrderList', responses: { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'array', items: { type: 'object', properties: { orderId: { type: 'integer' }, status: { type: 'string' } } } } } } } } } } },
};
const docs = { '/shop/v3/api-docs': shop, '/order/v3/api-docs': order };
const docSrv = http.createServer((req, res) => {
  const body = docs[req.url.split('?')[0]];
  res.writeHead(body ? 200 : 404, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body ?? { message: 'not found' }));
});
await new Promise((r) => docSrv.listen(DOC_PORT, '127.0.0.1', r));
cleanup.push(() => docSrv.close());

/* ── 게이트 (dist 를 그대로 띄움) */
const gate = spawn(process.execPath, [join(ROOT, 'scripts', 'gate.mjs')], { env: { ...process.env, GATE_PORT: String(GATE_PORT) }, stdio: 'ignore' });
cleanup.push(() => gate.kill());

/* ── Chrome */
const profile = mkdtempSync(join(tmpdir(), 'guide-shots-'));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
cleanup.push(() => { proc.kill(); setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500); });

let target;
for (let i = 0; i < 60 && !target; i++) {
  try {
    target = (await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json()).find((t) => t.type === 'page');
  } catch { await sleep(200); }
}
if (!target) throw new Error('Chrome 디버깅 포트에 연결하지 못했습니다.');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const pending = new Map();
const errors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
};
const send = (method, params = {}) => new Promise((r) => { const i = ++seq; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(`${r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text}\n${expr.slice(0, 200)}`);
  return r.result?.result?.value;
};
const viewport = (height) => send('Emulation.setDeviceMetricsOverride', { width: W, height, deviceScaleFactor: SCALE, mobile: false });
const waitFor = async (expr, ms = 15000) => {
  for (let t = 0; t < ms; t += 150) { if (await ev(expr)) return true; await sleep(150); }
  throw new Error(`기다리다 시간 초과: ${expr}`);
};

/* ── 페이지 안에서 쓰는 도구 (window.__g) */
const installHelpers = () => ev(`window.__g = {
  section: (title) => [...document.querySelectorAll('section')].find((s) => [...(s.firstElementChild?.querySelectorAll('*') ?? [])].some((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim().startsWith(title))),
  smallest: (must) => [...document.querySelectorAll('body *')].filter((e) => must.every((m) => e.innerText?.includes(m))).sort((a, b) => a.innerText.length - b.innerText.length)[0],
  /** 화면에 보이는 요소인가 — 서랍 · 팝업은 늘 그려 두고 투명(opacity 0) · hidden 으로 숨기므로 조상까지 본다 */
  visible: (el) => { if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') return false; for (let e = el; e; e = e.parentElement) { const st = getComputedStyle(e); if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) === 0) return false; } return true; },
  /** 글자로 시작하는 버튼 — 숨겨 둔 서랍 · 팝업 안의 같은 이름 버튼(예: 메뉴 서랍 "닫기 ✕")은 건너뛴다 */
  button: (text) => [...document.querySelectorAll('button, a')].find((b) => b.textContent.trim().startsWith(text) && !b.disabled && window.__g.visible(b)),
  click: (text) => { const b = window.__g.button(text); if (!b) throw new Error('버튼 없음: ' + text); b.click(); return true; },
  setValue: (el, v) => { const p = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(p, 'value').set.call(el, v); el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })); return true; },
  /** 툴바 "예시 불러오기" 드롭다운 — 펼치고 이름이 같은 항목을 (없으면 글자가 들어 있는 항목을) 누른다 */
  pickSample: (includes) => { const box = [...document.querySelectorAll('div.sticky [role=combobox]')][0]; /* 툴바 첫 상자 — 고르면 글자가 그 API 로 바뀜 */ if (!box) throw new Error('예시 드롭다운 없음'); box.querySelector('button').click(); const all = [...box.querySelectorAll('li[role=option]')]; const o = all.find((x) => [...x.querySelectorAll('*')].some((e) => e.textContent.trim() === includes)) ?? all.find((x) => x.textContent.includes(includes)); if (!o) throw new Error('예시 없음: ' + includes); o.click(); return true; },
  /** ApiSelect 드롭다운에서 메서드 · 경로가 같은 항목 고르기 (root 안의 첫 combobox) */
  pickApi: (root, method, path) => { const box = root.querySelector('[role=combobox]'); if (!box) throw new Error('API 드롭다운 없음'); box.querySelector('button').click(); const o = [...box.querySelectorAll('li[role=option]')].find((x) => x.querySelector('.ds-lead')?.textContent.startsWith(method) && x.querySelector('.ds-label')?.textContent === path); if (!o) throw new Error('API 없음: ' + method + ' ' + path); o.click(); return true; },
  pickOption: (sel, includes) => { const o = [...sel.options].find((o) => o.textContent.includes(includes)); if (!o) throw new Error('옵션 없음: ' + includes); return window.__g.setValue(sel, o.value); },
  /** 두 칸이 따로 스크롤되면 긴 화면이 잘려 찍힌다 — 찍을 때만 페이지 스크롤로 되돌린다 */
  flat: document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '.split{height:auto!important}.split>*{overflow:visible!important}' })),
  rect: (els, pad = 0, maxH = 0) => { const rs = els.filter(Boolean).map((e) => e.getBoundingClientRect()); if (!rs.length) return null; const x = Math.min(...rs.map((r) => r.left)) - pad, y = Math.min(...rs.map((r) => r.top)) - pad; const r = Math.max(...rs.map((r) => r.right)) + pad, b = Math.max(...rs.map((r) => r.bottom)) + pad; return { x: Math.max(0, x + scrollX), y: Math.max(0, y + scrollY), width: r - x, height: maxH ? Math.min(b - y, maxH) : b - y }; },
}; true`);
const click = (text) => ev(`window.__g.click(${JSON.stringify(text)})`);
const navigate = async (menu) => { await ev(`window.dispatchEvent(new CustomEvent('dev-generator:navigate', { detail: ${JSON.stringify(menu)} })); true`); await sleep(500); };

/** 이름(aria-label)으로 스위치 켜기 — 이미 켜져 있으면 그대로 */
const toggleOn = async (label) => {
  await ev(`(() => { const t = document.querySelector('[aria-label=' + JSON.stringify(${JSON.stringify(label)}) + ']'); if (!t) throw new Error('스위치 없음: ' + ${JSON.stringify(label)}); if (!t.checked) t.click(); return true; })()`);
  await sleep(300);
};

const shots = [];
/** 요소 영역 찍기 — rectExpr: window.__g.rect([...]) 을 돌려주는 식 */
const shot = async (name, rectExpr) => {
  await sleep(250);
  const clip = rectExpr ? await ev(rectExpr) : null;
  if (rectExpr && !clip) throw new Error(`찍을 영역을 찾지 못함: ${name}`);
  const r = await send('Page.captureScreenshot', { format: 'webp', quality: 80, ...(clip ? { clip: { ...clip, scale: 1 }, captureBeyondViewport: true } : {}) });
  if (!r.result?.data) throw new Error(`캡처 실패: ${name} ${JSON.stringify(r.error ?? {})}`);
  const buf = Buffer.from(r.result.data, 'base64');
  writeFileSync(join(OUT, name), buf);
  shots.push(`${name} (${Math.round(buf.length / 1024)}KB)`);
};

try {
  await send('Runtime.enable');
  await send('Page.enable');
  await viewport(900);
  await send('Page.navigate', { url: `http://127.0.0.1:${GATE_PORT}/` });
  await sleep(1500);
  await ev(`localStorage.clear(); localStorage.setItem('dev-generator:theme', JSON.stringify('light')); localStorage.setItem('dev-generator:menu', JSON.stringify('api-query')); location.reload(); true`);
  await sleep(1500);
  await installHelpers();

  /* ── 처음 열면 뜨는 폴더 구조 고르기 창 → "나중에" (FSD) */
  await waitFor(`!!document.querySelector('[role=radiogroup][aria-label="폴더 구조"]')`);
  await sleep(400);
  await shot('02b-structure.webp', `window.__g.rect([document.querySelector('[role=radiogroup][aria-label="폴더 구조"]').closest('[class*="w-[92vw]"]')], 8)`);
  await click('나중에');
  await sleep(400);

  // 알림(토스트)은 이미지에서 가린다
  await ev(`document.head.insertAdjacentHTML('beforeend', '<style>.fixed.bottom-6, .fixed.bottom-20 { visibility: hidden !important; }</style>'); true`);

  if (!onlyModule) {
  /* ── API 연동: 예시 2개 쌓고 다시 첫 예시 */
  const sample = async (name) => { await ev(`window.__g.pickSample(${JSON.stringify(name)})`); await sleep(300); await click('출력'); await sleep(500); };
  await sample('상품 목록');
  await sample('상품 상세');
  await sample('상품 전체 수정');
  await sample('상품 목록');
  await sleep(300);
  await ev(`window.__g.button('L3')?.click(); [...document.querySelectorAll('button')].find((b) => b.innerText.startsWith('L3'))?.click(); scrollTo(0, 0); true`);
  await shot('01-overview.webp');
  await shot('03-toolbar.webp', `window.__g.rect([document.querySelector('header'), window.__g.button('예시 불러오기')?.closest('div.sticky') ?? document.querySelector('div.sticky')])`);

  await ev(`[...document.querySelectorAll('header button')].find((b) => b.innerText.includes('메뉴')).click(); true`);
  await sleep(500);
  await shot('02-menu.webp');
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true`);
  await sleep(300);
  await ev(`(() => { const d = [...document.querySelectorAll('div.fixed')].find((e) => e.innerText.startsWith('메뉴')); d?.firstElementChild?.click(); return true; })()`);
  await sleep(400);

  // 긴 화면으로 바꿔 섹션별로
  await viewport(3600);
  await sleep(400);
  await ev(`(() => { const s = window.__g.section('API 주소'); const t = s.querySelector('textarea'); window.__g.setValue(t, 'GET https://api.example.com/shop/api/products?categoryId={categoryId}&page=1&size=20'); return true; })()`);
  await sleep(200);
  await click('URL 분석');
  await sleep(500);
  await shot('04-url.webp', `window.__g.rect([window.__g.section('API 주소')])`);
  await shot('05-method-name.webp', `window.__g.rect([window.__g.section('메서드 · 용도'), window.__g.section('이름 · 설명')])`);
  await shot('06-params.webp', `window.__g.rect([window.__g.section('파라미터')])`);
  await shot('07-options.webp', `window.__g.rect([window.__g.section('queryKey')])`);
  await shot('08-response.webp', `window.__g.rect([window.__g.section('응답 타입')], 0, 1300)`);
  await click('출력');
  await sleep(500);
  await shot('09-output.webp', `window.__g.rect([document.querySelector('.split > div:nth-child(2)')], 0, 1300)`);
  await shot('10-stack.webp', `window.__g.rect([window.__g.smallest(['쌓인 API', '비우기', '전체'])], 2)`);
  await click('⚙ 프로젝트 설정');
  await sleep(600);
  await shot('11-settings.webp', `(() => { let e = window.__g.smallest(['apiClient import 문']); while (e && !(e.innerText.includes('기본값으로') && e.innerText.includes('프로젝트 설정'))) e = e.parentElement; return window.__g.rect([e]); })()`);
  await click('닫기');
  await sleep(400);

  /* ── API 테스트 */
  await click('다음 단계');
  await sleep(800);
  await click('테스트 실행');
  await waitFor(`!document.body.innerText.includes('실행 중…') && document.body.innerText.includes('실행 순서')`);
  await sleep(400);
  await shot('14-test-form.webp', `window.__g.rect([window.__g.section('테스트할 API').parentElement])`);
  await shot('15-test-result.webp', `window.__g.rect([window.__g.section('테스트할 API').closest('.split > div').nextElementSibling], 0, 1000)`);
  // 사용 가이드 팝업 (요청 값 머리의 버튼)
  await click('사용 가이드');
  await sleep(700);
  await shot('14b-test-guide.webp', `window.__g.rect([[...document.querySelectorAll('h2')].find((h) => h.textContent.startsWith('사용 가이드')).closest('[class*="w-[92vw]"]')], 8)`);
  await click('닫기');
  // 팝업이 닫혀야 다음 이미지(16 · 17)가 어두운 배경 없이 찍힌다
  await waitFor(`![...document.querySelectorAll('h2')].some((h) => h.textContent.startsWith('사용 가이드') && window.__g.visible(h))`);
  await sleep(400);
  // 오류가 난 곳 상자 — 목 서버 400
  await click('400');
  await sleep(200);
  await click('테스트 실행');
  await waitFor(`!document.body.innerText.includes('실행 중…') && [...document.querySelectorAll('span')].some((e) => e.textContent === '오류가 난 곳')`);
  await sleep(400);
  await shot('15b-test-error.webp', `window.__g.rect([[...document.querySelectorAll('span')].find((e) => e.textContent === '오류가 난 곳').closest('.flex-col')], 8)`);
  await click('정상');
  await sleep(200);
  await click('시나리오 전체');
  await waitFor(`!document.body.innerText.includes('실행 중…') && document.body.innerText.includes('시나리오 전체 —')`, 60000);
  await sleep(400);
  await shot('16-test-matrix.webp', `window.__g.rect([window.__g.smallest(['시나리오 전체 —', '네트워크 오류', '시간 초과'])])`);
  await click('실사용 화면');
  await waitFor(`document.body.innerText.includes('이 화면의 코드')`);
  await sleep(800);
  await shot('17-test-usage.webp', `window.__g.rect([window.__g.section('테스트할 API').closest('.split > div').nextElementSibling], 0, 1300)`);
  await click('실행 결과');

  /* ── 상태 · 폼: 예시(상품 등록) 출력 */
  await navigate('state');
  await sleep(300);
  await ev(`window.__g.pickSample('상품 등록')`);
  await sleep(300);
  await click('출력');
  await sleep(600);
  await ev(`window.__createApi = JSON.parse(localStorage.getItem('dev-generator:state-form:input')).api; window.__createApi.fnName`);
  await shot('18-state-input.webp', `window.__g.rect([window.__g.section('API 가져오기'), window.__g.section('종류 · 이름')])`);
  await shot('19-state-fields.webp', `window.__g.rect([window.__g.section('입력칸')], 0, 900)`);
  await shot('20-state-output.webp', `window.__g.rect([document.querySelector('.split > div:nth-child(2)')], 0, 900)`);
  // 경로 값 → 화면 props 토글 · 파일 입력칸
  await ev(`window.__g.pickSample('상품 이미지 등록')`);
  await sleep(400);
  await shot('19b-state-props.webp', `window.__g.rect([window.__g.section('입력칸')], 0, 900)`);
  // 입력칸 조건 — 할부 개월 칸 하나
  await ev(`window.__g.pickSample('주문 결제')`);
  await sleep(400);
  await shot('19c-state-when.webp', `window.__g.rect([document.querySelector('[aria-label="installment 조건"]').closest('.border')], 4)`);
  // 검색 조건 — 입력을 멈추면 바로 검색
  await ev(`window.__g.pickSample('상품 검색')`);
  await sleep(400);
  await toggleOn('입력을 멈추면 바로 검색');
  await shot('18b-state-auto-search.webp', `window.__g.rect([window.__g.section('종류 · 이름')])`);
  await ev(`window.__g.pickSample('상품 등록')`);
  await sleep(300);
  await click('출력');
  await sleep(600);
  // 미리 보기 — 입력 열기 → 상품명만 넣고 등록 → 검증 오류 문구
  await ev(`[...document.querySelectorAll('[role=radio]')].find((b) => (b.getAttribute('title') || b.textContent).trim().startsWith('미리 보기')).click(); true`);
  await sleep(600);
  await ev(`(() => { const box = document.querySelector('.border-blue-600.border-2'); [...box.querySelectorAll('button')].find((b) => b.textContent.trim() === '입력 열기').click(); return true; })()`);
  await sleep(300);
  await ev(`(() => { const box = document.querySelector('.border-blue-600.border-2'); window.__g.setValue(box.querySelector('input'), '무선 마우스'); return true; })()`);
  await sleep(200);
  await ev(`(() => { const box = document.querySelector('.border-blue-600.border-2'); [...box.querySelectorAll('button')].find((b) => b.textContent.trim() === '등록').click(); return true; })()`);
  await sleep(500);
  await shot('21-state-preview.webp', `window.__g.rect([document.querySelector('.split > div:nth-child(2)')], 0, 1100)`);

  /* ── UI 컴포넌트(3단계): 예시(상품 목록 → 상세로 이어짐) 출력 · 미리 보기 */
  await navigate('component');
  await sleep(300);
  await ev(`window.__g.pickSample('관리자 주문 목록')`);
  await sleep(400);
  await shot('22b-component-list.webp', `window.__g.rect([window.__g.section('분석 결과 · 이름')], 0, 1300)`);
  // 목록 아래 › 더 보기 — 자동으로 더 보기를 켠 상태
  await ev(`window.__g.pickSample('상품 리뷰 목록')`);
  await sleep(400);
  await toggleOn('스크롤하면 자동으로 더 보기');
  await shot('22c-component-more.webp', `window.__g.rect([document.querySelector('[aria-label="목록 위에 탭"]').closest('.border')])`);
  // 조건 — 상태별 안내 · 버튼 막기 · 오류 번호별 안내
  await ev(`window.__g.pickSample('주문 상세 + 조건')`);
  await sleep(400);
  await shot('22d-component-rules.webp', `window.__g.rect(['상태별 안내 문구', '상태에 따라 삭제 버튼 막기', '오류 번호별 안내'].map((l) => document.querySelector('[aria-label="' + l + '"]').closest('label').parentElement.closest('label').parentElement), 8)`);
  // 1단계에서 가져온 목록처럼 "모두 보이기" 를 켜서 찍고, 출력 · 미리 보기는 예시 그대로
  await ev(`window.__g.pickSample('상품 목록')`);
  await sleep(400);
  await toggleOn('2단계 결과 화면처럼 모두 보이기');
  await shot('22-component-input.webp', `window.__g.rect([window.__g.section('API 가져오기'), window.__g.section('분석 결과 · 이름'), window.__g.section('화면 설계표')], 0, 1700)`);
  await ev(`window.__g.pickSample('상품 목록')`);
  await sleep(300);
  await click('출력');
  await sleep(600);
  await shot('23-component-output.webp', `window.__g.rect([document.querySelector('.split > div:nth-child(2)')], 0, 1000)`);
  // 미리 보기용 — 열리지 않는 예시 썸네일(example.com)은 끄고, 페이지 번호까지 한 장에 들어오게 5개씩
  await ev(`document.querySelector('[aria-label="thumbnailUrl 보이기"]').click(); window.__g.setValue(document.querySelector('[aria-label="한 페이지 개수"]'), '5')`);
  await sleep(300);
  await click('출력');
  await sleep(600);
  await ev(`[...document.querySelectorAll('[role=radio]')].find((b) => (b.getAttribute('title') || b.textContent).trim().startsWith('미리 보기')).click(); true`);
  // 데이터 개수를 늘려 페이지 번호까지 보이게
  await sleep(500);
  await click('30개');
  await sleep(500);
  // 목록 위 검색 조건(카테고리 ID) → 값을 넣고 검색해야 목록이 나온다
  await waitFor(`!!document.querySelector('.border-blue-600.border-2')?.querySelector('input')`);
  await ev(`(() => { const box = document.querySelector('.border-blue-600.border-2'); window.__g.setValue(box.querySelector('input'), '3'); return true; })()`);
  await sleep(200);
  await ev(`(() => { const box = document.querySelector('.border-blue-600.border-2'); [...box.querySelectorAll('button')].find((b) => b.textContent.trim() === '검색').click(); return true; })()`);
  await waitFor(`document.querySelector('.border-blue-600.border-2').innerText.includes('무선 키보드')`);
  await sleep(600);
  await shot('24-component-preview.webp', `window.__g.rect([document.querySelector('.split > div:nth-child(2)')], 0, 1100)`);

  /* ── 페이지 조립(4단계): 상품 관리 묶음 → 미리 보기에서 상세로, 블록 조립 예시 */
  await navigate('api-query');
  await sleep(300);
  await sample('상품 삭제');
  await sleep(600);
  // 1단계 예시에 없는 등록 API 는 2단계 예시(상품 등록)의 것을 쌓는다 — 등록 자리가 추천으로 채워진 모습을 찍기 위해
  await ev(`(() => { const k = 'dev-generator:api-query:stack'; const list = JSON.parse(localStorage.getItem(k)); list.push(window.__createApi); localStorage.setItem(k, JSON.stringify(list)); return list.length; })()`);
  await navigate('page');
  await sleep(300);
  await ev(`window.__g.pickSample('상품 관리')`);
  await sleep(300);
  await click('출력');
  await sleep(800);
  await shot('25-page-input.webp', `window.__g.rect([window.__g.section('화면 고르기')])`);
  await shot('25b-page-link.webp', `window.__g.rect([window.__g.section('주소 · 제목'), window.__g.section('연결')])`);
  await ev(`[...document.querySelectorAll('[role=radio]')].find((b) => (b.getAttribute('title') || b.textContent).trim().startsWith('미리 보기')).click(); true`);
  await waitFor(`!!document.querySelector('.border-blue-600.border-2')?.innerText.includes('무선 키보드')`);
  await sleep(400);
  await ev(`(() => { const box = document.querySelector('.border-blue-600.border-2'); const row = [...box.querySelectorAll('tr, li')].find((x) => x.innerText.includes('무선 키보드')); ([...row.querySelectorAll('button')].find((b) => b.innerText.includes('무선 키보드')) ?? row).click(); return true; })()`);
  await waitFor(`[...document.querySelectorAll('.border-blue-600.border-2 button')].some((b) => b.textContent.trim() === '삭제')`);
  await sleep(800);
  await shot('27-page-preview.webp', `window.__g.rect([document.querySelector('.split > div:nth-child(2)')], 0, 1200)`);
  await ev(`window.__g.pickSample('상품 목록 조립')`);
  await sleep(500);
  await toggleOn('팝업을 처음 열 때 상세 코드 받기');
  await shot('25c-page-popup.webp', `window.__g.rect([window.__g.section('연결')])`);
  await shot('26-page-blocks.webp', `window.__g.rect([window.__g.section('목록 기능'), window.__g.section('꾸밈 블록')])`);

  /* ── 목 데이터 · 테스트(5단계) */
  await navigate('mock-test');
  await sleep(300);
  await ev(`window.__g.pickSample('상품 관리')`);
  await sleep(400);
  await click('출력');
  await sleep(600);
  await shot('28-mock-input.webp', `window.__g.rect([window.__g.section('시험할 API')])`);
  await shot('29-mock-output.webp', `window.__g.rect([document.querySelector('.split > div:nth-child(2)')], 0, 1000)`);

  }

  /* ── 모듈 조립: 쇼핑몰 예시 → 상품 페이지 · 미리 보기(PC 목록 · 모바일 장바구니) */
  await navigate('module');
  await sleep(300);
  await ev(`window.__g.pickSample('쇼핑몰')`);
  await sleep(500);
  await ev(`[...document.querySelectorAll('[aria-label="페이지 목록"] button')].find((b) => b.textContent.includes('/products') && window.__g.visible(b)).click(); true`);
  await sleep(300);
  await shot('30-module-pages.webp', `window.__g.rect([window.__g.section('페이지')])`);
  await ev(`[...document.querySelectorAll('[aria-label="쓸 공통 틀"] [role=checkbox]')].find((x) => x.textContent.trim() === '플로팅 버튼').click(); true`);
  await sleep(300);
  await click('모바일과 같게 채우기');
  await click('누르면 펼치기');
  await sleep(300);
  await shot('32-module-frame.webp', `window.__g.rect([window.__g.section('공통 틀')], 0, 1700)`);
  await click('다음 단계');
  await sleep(600);
  await ev(`(() => { const m = [...document.querySelectorAll('[data-item]')].find((e) => e.ariaLabel.startsWith('목록 세트')); m.focus(); m.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
  await waitFor(`!!document.querySelector('[aria-label="모듈 제목"]')`);
  // 창에 가득 차는 화면이라 창을 보통 높이로 줄여 통째로
  await viewport(900);
  await sleep(300);
  await shot('31-module-canvas.webp');
  await viewport(3600);
  await click('출력');
  await sleep(800);
  await ev(`[...document.querySelectorAll('[role=radio]')].find((b) => (b.getAttribute('title') || b.textContent).trim().startsWith('미리 보기')).click(); true`);
  await waitFor(`!!document.querySelector('[aria-label="미리 보기 주소"]')?.value`);
  const site = async (width, href, name, words) => {
    await click(width);
    await ev(`(window.__g.setValue(document.querySelector('[aria-label="미리 보기 주소"]'), ${JSON.stringify(href)}), true)`);
    await sleep(200);
    // "이동 경로" 칩과 헷갈리지 않게 글자가 똑같은 버튼만
    await ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '이동' && window.__g.visible(b)).click(); true`);
    await waitFor(`document.querySelector('[aria-label="미리 보기 주소"]').value === ${JSON.stringify(href)} && document.querySelector('iframe[title="사이트 미리 보기"]').contentDocument.body.innerText.includes(${JSON.stringify(words)})`);
    await sleep(700);
    if (name) await shot(name, `(() => { const box = document.querySelector('iframe[title="사이트 미리 보기"]').parentElement; return window.__g.rect([window.__g.button('전체 화면').parentElement, box], 8); })()`);
  };
  await click('화면 높이 (스크롤)');
  await site('PC 1280', '/products', '33-module-preview.webp', '무선 키보드');
  await site('모바일 390', '/cart', '34-module-mobile.webp', '합계');
  // 전체 화면 — 보통 창 크기에서
  await site('패널 너비', '/products', null, '무선 키보드');
  await viewport(900);
  await click('전체 화면');
  await sleep(700);
  await shot('36-module-full.webp');
  await click('전체 화면 닫기');
  await viewport(3600);
  // 목록 세트의 기능 — 다섯이 모두 되는 예시 API 로
  await ev(`[...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.includes('레이아웃')).click(); true`);
  await sleep(600);
  await ev(`(() => { const m = [...document.querySelectorAll('[data-item]')].find((e) => e.ariaLabel.startsWith('목록 세트')); m.focus(); m.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
  await waitFor(`!!document.querySelector('[aria-label="모듈 제목"]')`);
  await ev(`(() => { const box = [...document.querySelectorAll('[role=combobox]')].filter((b) => window.__g.visible(b) && /GET/.test(b.textContent)).at(-1); box.id = 'g-pick'; box.querySelector('button').click(); return true; })()`);
  await sleep(300);
  await ev(`(() => { const o = [...document.querySelectorAll('#g-pick li[role=option]')].find((x) => x.textContent.includes('상품 찾기')); if (!o) throw new Error('예시 "상품 찾기" 없음: ' + [...document.querySelectorAll('#g-pick li')].map((x) => x.textContent).join(' / ')); o.click(); return true; })()`);
  await waitFor(`document.querySelector('[data-search-fields]')?.textContent.includes('minPrice')`);
  await waitFor(`!!document.querySelector('[data-search-fields]')`);
  await sleep(300);
  await shot('35-module-features.webp', `window.__g.rect([document.querySelector('[aria-label="붙일 기능"]').parentElement.parentElement, document.querySelector('[data-search-fields]')], 10, 860)`);

  if (!onlyModule) {
  /* ── Swagger 연결 (게이트) — 주소 2개 */
  await navigate('swagger');
  const connect = async (url) => {
    await ev(`window.__g.setValue([...document.querySelectorAll('input')].find((i) => i.placeholder === 'https://api.example.com/swagger'), ${JSON.stringify(url)})`);
    await sleep(200);
    await click('연결');
    await waitFor(`!document.body.innerText.includes('불러오는 중…') && /API \\d+개를 불러왔습니다/.test(document.body.innerText)`);
    await sleep(300);
  };
  await connect(`http://127.0.0.1:${DOC_PORT}/shop/v3/api-docs`);
  await connect(`http://127.0.0.1:${DOC_PORT}/order/v3/api-docs`);
  // 드롭다운에서 첫 번째(상품) 문서를 골라 다시 연결
  await ev(`window.__g.pickOption([...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === '__new' && o.textContent.includes('새 Swagger'))), 'Sample Shop API')`);
  // 받아 둔 문서가 바로 보임 (버튼은 "연결 끊기")
  await waitFor(`document.body.innerText.includes('/shop/api/products/{productId}') && [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === '연결 끊기')`);
  await sleep(300);
  await shot('12-swagger-connect.webp', `window.__g.rect([window.__g.section('Swagger 연결')])`);
  await ev(`(() => { const li = [...document.querySelectorAll('li')].find((l) => l.innerText.includes('/shop/api/products/{productId}') && !l.innerText.includes('stock')); (li.querySelector('button') ?? li).click(); return true; })()`);
  await sleep(600);
  await shot('13-swagger-list.webp', `window.__g.rect([window.__g.section('API 목록')], 0, 1000)`);
  // 하나를 쌓고 API 연동으로 → ① API 주소 위 드롭다운에서 다른 API 를 고른 상태 (연동 누르기 전)
  await ev(`(() => { const li = [...document.querySelectorAll('li')].find((l) => l.innerText.includes('상품 목록')); li.querySelector('input[type=checkbox]').click(); return true; })()`);
  await sleep(200);
  await click('선택 1개 쌓고 API 연동으로');
  await waitFor(`!!document.querySelector('[aria-label="Swagger API 검색"]')`);
  await sleep(500);
  await ev(`window.__g.pickApi(window.__g.section('API 주소'), 'POST', '/shop/api/products')`); // 상품 등록
  await sleep(300);
  // 목록을 펼쳐 ✓ 쌓임 배지까지 보이게
  await ev(`window.__g.section('API 주소').querySelector('[role=combobox] > button').click(); true`);
  await sleep(400);
  await shot('13b-swagger-picker.webp', `window.__g.rect([window.__g.section('API 주소'), window.__g.section('API 주소').querySelector('[role=combobox] .inner-box')])`);

  }

  if (errors.length) console.warn('화면 오류:', errors);
  console.log(`사용 설명서 이미지 ${shots.length}장 → public/guide\n  ${shots.join('\n  ')}`);
} catch (e) {
  console.error('촬영 실패:', e.message);
  process.exitCode = 1;
} finally {
  ws.close();
  stopAll();
}
