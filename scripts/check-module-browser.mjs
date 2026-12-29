// 모듈 조립 화면 점검 — 실제 브라우저에서 편집 화면과 만든 사이트를 움직여 본다. (npm run build 뒤에)
//   node scripts/check-module-browser.mjs [--shots 폴더]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openBrowser, sleep } from './browser.mjs';

const shotDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const b = await openBrowser();
const fails = [];
let checks = 0;
const has = (name, ok, got = '') => {
  checks++;
  if (!ok) fails.push(`${name}${got === '' ? '' : ` — ${typeof got === 'string' ? got : JSON.stringify(got)}`}`);
};
const { ev, waitFor } = b;
const S = JSON.stringify;
const saveShot = async (name) => { if (shotDir) { await ev(`(document.querySelector('iframe')?.scrollIntoView({ block: 'end', behavior: 'instant' }), true)`); await sleep(1500); mkdirSync(shotDir, { recursive: true }); writeFileSync(join(shotDir, `${name}.png`), await b.shot()); } };
/** iframe 안에서 실행 */
const inner = (expr) => ev(`document.querySelector('iframe[title="사이트 미리 보기"]').contentWindow.eval(${S(expr)})`);
const innerWait = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 60) { if (await inner(expr).catch(() => false)) return true; await sleep(60); } throw new Error(`미리 보기에서 기다리다 시간 초과: ${expr}`); };
const TOOLS = `window.__t = {
  btn: (text) => [...document.querySelectorAll('button, a')].filter((e) => e.offsetParent && e.textContent.trim().startsWith(text)),
  click: (text) => { const e = window.__t.btn(text)[0]; if (!e) throw new Error('버튼 없음: ' + text); e.click(); return true; },
  chip: (text) => { const e = [...document.querySelectorAll('[role=radio], [role=checkbox]')].find((x) => x.offsetParent && x.textContent.trim() === text); if (!e) throw new Error('칩 없음: ' + text); e.click(); return true; },
  sample: (text) => { const box = document.querySelector('div.sticky [role=combobox]'); box.querySelector('button').click(); return new Promise((r) => setTimeout(() => { const o = [...document.querySelectorAll('li[role=option]')].find((x) => x.textContent.includes(text)); if (!o) throw new Error('예시 없음: ' + text); o.click(); r(true); }, 60)); },
}; true`;
const open = async (sample) => {
  await ev(`window.__t.sample(${S(sample)})`);
  await sleep(150);
  if (await ev(`!window.__t.btn('출력').length`)) await ev(`window.__t.chip?.('입력')`).catch(() => {});
  await ev(`window.__t.click('출력')`);
  await waitFor(`[...document.querySelectorAll('[role=radio]')].some((e) => e.textContent.includes('미리 보기 (실제로'))`);
  await ev(`window.__t.chip('미리 보기 (실제로 그려 보기)')`);
  await innerWait(`!!document.querySelector('main')`);
};
const go = async (href) => {
  const bar = `document.querySelector('[aria-label="미리 보기 주소"]')`;
  if ((await ev(`${bar}.value`)) === href) return;
  await ev(`(window.__url = '', window.__on ??= (window.addEventListener('message', (e) => { if (e.data?.url) window.__url = e.data.url; }), 1), true)`);
  await ev(`(() => { const i = ${bar}; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${S(href)}); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await sleep(120);
  await ev(`(window.__t.btn('이동').find((e) => e.textContent.trim() === '이동').click(), true)`);
  await waitFor(`window.__url === ${S(href)}`);
  await sleep(100);
};
/** 화면 너비보다 넓은 요소 — 가로로 넘기는 칸(overflow-x) 안은 뺀다 */
const OVER = `(() => { const w = document.documentElement.clientWidth; const inScroll = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(o.overflowX)) return true; } return false; }; return document.documentElement.scrollWidth > w ? [...document.body.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > w + 1 && !inScroll(e) && getComputedStyle(e).position !== 'fixed').slice(0, 3).map((e) => e.tagName + '.' + String(e.className).slice(0, 60)).concat(document.documentElement.scrollWidth + '>' + w) : []; })()`;
/** 모바일에서 누르는 곳이 44px 보다 낮은 것 (글 안의 링크 · 화면 밖 · 숨김은 뺀다) */
const SMALL = `[...document.querySelectorAll('header a, header button, nav a, footer button, [data-bottom-menu] a')].filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && e.offsetParent && !e.closest('[aria-label="이동 경로"]') && r.height < 43.5; }).map((e) => e.textContent.trim() + ' ' + e.getBoundingClientRect().height)`;

try {
  await b.size(1440, 1000);
  await b.send('Page.navigate', { url: `${b.origin}/index.html#/module` });
  await waitFor(`document.body?.innerText.includes('사이트 이름')`);
  await ev(TOOLS);
  // 처음 한 번 뜨는 폴더 구조 고르기를 닫는다
  await sleep(300);
  await ev(`(window.__t.btn('나중에')[0]?.click(), true)`);

  /* ───── M1 공통 틀 ───── */
  await open('공통 틀만');
  await inner(TOOLS);
  await sleep(200);
  // 스크롤할 거리를 만든다 — 빈 페이지라 짧다
  const tall = () => inner(`(() => { document.querySelector('main').style.minHeight = '3000px'; return true; })()`);
  const scroll = async (y) => { await inner(`(window.scrollTo({ top: ${y}, behavior: 'instant' }), true)`); await sleep(420); };
  const hidden = () => inner(`({ h: getComputedStyle(document.querySelector('header')).visibility, b: getComputedStyle(document.querySelector('[data-bottom-menu]')).visibility })`);
  for (const [chip, width] of [['PC 1280', 1280], ['태블릿 768', 768], ['모바일 390', 390]]) {
    await ev(`window.__t.chip(${S(chip)})`);
    await sleep(250);
    has(`${chip}: 화면 너비`, (await inner('window.innerWidth')) === width, await inner('window.innerWidth'));
    for (const url of ['/', '/about', '/about/history', '/notices']) {
      await go(url);
      has(`${chip} ${url}: 가로 넘침 없음`, !(await inner(OVER)).length, await inner(OVER));
    }
    has(`${chip}: 메뉴 · 햄버거`, (await inner(`!!document.querySelector('nav[aria-label="주 메뉴"]').offsetParent`)) === width >= 768 && (await inner(`!!document.querySelector('[aria-label="메뉴 열기"]').offsetParent`)) === width < 768);
    has(`${chip}: 하단 메뉴 모양`, (await inner(`[...document.querySelectorAll('[data-bottom-menu] nav')].filter((n) => n.offsetParent !== null || n.getClientRects().length).length`)) === 1);
    await go('/about');
    has(`${chip}: 옆 메뉴`, (await inner(`document.querySelectorAll('nav[aria-label="회사 소개 하위 메뉴"] a[aria-current=page]').length`)) === 1);
    if (width === 390) has('모바일: 누르는 곳 44px', !(await inner(SMALL)).length, await inner(SMALL));
    await tall();
    await scroll(0);
    has(`${chip}: 맨 위에서는 보임`, S(await hidden()) === S({ h: 'visible', b: 'visible' }), await hidden());
    await scroll(600);
    has(`${chip}: 내리면 숨음`, S(await hidden()) === S({ h: 'hidden', b: 'hidden' }), await hidden());
    has(`${chip}: 맨 위로 버튼`, (await inner(`getComputedStyle(document.querySelector('[aria-label="맨 위로"]')).visibility`)) === (600 > (await inner('window.innerHeight')) * 0.8 ? 'visible' : 'hidden'));
    await scroll(597);
    has(`${chip}: 조금 움직인 것은 무시`, (await hidden()).h === 'hidden');
    await scroll(500);
    has(`${chip}: 올리면 나옴`, S(await hidden()) === S({ h: 'visible', b: 'visible' }), await hidden());
    await scroll(99999);
    has(`${chip}: 맨 끝에서는 보임`, (await hidden()).b === 'visible');
    has(`${chip}: 마지막 내용이 하단 메뉴에 가리지 않음`, await inner(`document.querySelector('footer').getBoundingClientRect().bottom <= document.querySelector('[data-bottom-menu]').getBoundingClientRect().top + 1`));
    if (width === 1280 || width === 390) { await scroll(0); await saveShot(`frame-${width}`); }
  }
  // 햄버거 메뉴 (모바일)
  await scroll(0);
  await inner(`(document.querySelector('[aria-label="메뉴 열기"]').focus(), document.querySelector('[aria-label="메뉴 열기"]').click(), true)`);
  await innerWait(`!!document.querySelector('dialog[open]')`);
  await sleep(400);
  has('햄버거: 화면 안에 있음', await inner(`(() => { const r = document.querySelector('dialog').getBoundingClientRect(); return r.left >= 0 && r.right > innerWidth - 20 && r.right <= innerWidth; })()`), await inner(`(() => { const r = document.querySelector('dialog').getBoundingClientRect(); return [r.left, r.right, innerWidth]; })()`));
  has('햄버거: 뒤 화면 멈춤', (await inner(`document.body.style.overflow`)) === 'hidden');
  has('햄버거: 초점이 안에', await inner(`document.querySelector('dialog').contains(document.activeElement)`));
  has('햄버거: 지금 메뉴는 펼침', await inner(`document.querySelector('dialog details').open`));
  await saveShot('drawer');
  await inner(`(document.querySelector('dialog').dispatchEvent(new Event('cancel', { cancelable: true, bubbles: false })), true)`);
  await sleep(100);
  has('햄버거: Esc 로 닫힘 · 초점 되돌림 · 스크롤 되돌림', await inner(`!document.querySelector('dialog') && document.activeElement?.getAttribute('aria-label') === '메뉴 열기' && document.body.style.overflow !== 'hidden'`));
  await inner(`(document.querySelector('[aria-label="메뉴 열기"]').click(), true)`);
  await innerWait(`!!document.querySelector('dialog[open]')`);
  await inner(`([...document.querySelectorAll('dialog a')].find((a) => a.textContent.trim() === '공지사항').click(), true)`);
  await sleep(200);
  has('햄버거: 메뉴를 누르면 옮기고 닫힘', (await inner(`!document.querySelector('dialog') && document.querySelector('h1').textContent`)) === '공지사항');
  has('이동 경로', /홈.*공지사항/s.test(await inner(`document.querySelector('[aria-label="이동 경로"]').textContent`)));
  await inner(`(document.querySelector('[aria-label="공지 닫기"]').click(), true)`);
  await sleep(80);
  has('띠 공지: 닫힘', await inner(`!document.querySelector('[aria-label="공지"]')`));

  has('콘솔 오류 없음', !b.errors.length, b.errors.slice(0, 5));
} catch (e) {
  fails.push(`멈춤: ${e.message}`);
  await saveShot('error').catch(() => {});
} finally {
  await b.close();
}
if (fails.length) {
  console.log(`   ✘ 모듈 조립 화면 점검 실패 ${fails.length}건 (${checks}개 중)`);
  for (const f of fails) console.log(`   - ${f}`);
  process.exit(1);
}
console.log(`   ✔ 모듈 조립 화면 점검 ${checks}개 통과`);
