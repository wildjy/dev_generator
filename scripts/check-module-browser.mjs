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

  /* ───── M2 격자 ───── */
  await ev(`(window.scrollTo({ top: 0, behavior: 'instant' }), true)`);
  await ev(`(window.__t.click('초기화'), true)`);
  await sleep(300);
  await ev(`([...document.querySelectorAll('button')].filter((e) => e.offsetParent && e.textContent.trim() === '초기화').pop().click(), true)`);
  await sleep(300);
  const rectOf = (sel) => ev(`(() => { const r = document.querySelector(${S(sel)}).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()`);
  await ev(`(document.querySelector('[data-canvas]').scrollIntoView({ block: 'center', behavior: 'instant' }), true)`);
  await sleep(200);
  const [cx, cy, cw] = await rectOf('[data-canvas]');
  const at = (x, y) => [cx + (cw / 12) * (x - 0.5), cy + 44 * (y - 0.5)];
  const count = (sel) => ev(`document.querySelectorAll(${S(sel)}).length`);
  const label = (sel) => ev(`document.querySelector(${S(sel)})?.getAttribute('aria-label') ?? ''`);
  has('격자: 처음은 영역 하나', (await count('[data-area]')) === 1);
  // 영역을 줄이고 그 아래에 새로 그린다
  await b.drag(await ev(`(() => { const r = document.querySelector('[data-area] [data-handle]').getBoundingClientRect(); return [r.left + 14, r.top + 14]; })()`), at(12, 4));
  has('격자: 영역 크기 줄이기', /12 × 4칸/.test(await label('[data-area]')), await label('[data-area]'));
  await b.drag(at(1, 5), at(4, 10));
  await b.drag(at(5, 5), at(12, 10));
  has('격자: 빈 곳을 끌어 영역 둘 더', (await count('[data-area]')) === 3 && (await ev(`[...document.querySelectorAll('[data-area]')].map((e) => /(\\d+ × \\d+)칸/.exec(e.getAttribute('aria-label'))[1]).join()`)) === '12 × 4,4 × 6,8 × 6', await ev(`[...document.querySelectorAll('[data-area]')].map((e) => e.getAttribute('aria-label')).join()`));
  await b.drag(at(3, 11), at(6, 8));
  has('격자: 겹치면 놓이지 않고 까닭을 보임', (await count('[data-area]')) === 3 && (await ev(`document.body.innerText.includes('겹쳐 놓을 수 없습니다')`)));
  const palette = async (text) => { const p = await ev(`(() => { const e = [...document.querySelectorAll('[role=radio]')].find((x) => x.offsetParent && x.textContent.trim() === '꾸밈'); e?.click(); const b = document.querySelector('[data-palette="block-${text}"]'); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`); await sleep(120); return p; };
  await palette('slider');
  await b.drag(await palette('slider'), at(1, 1));
  await b.drag(await palette('accordion'), at(5, 5));
  await b.drag(await palette('empty'), at(1, 5));
  has('격자: 모듈 세 개를 끌어다 놓기', (await count('[data-item]')) === 3 && (await ev(`[...document.querySelectorAll('[data-item]')].map((e) => e.getAttribute('aria-label')).join()`)) === '슬라이더 모듈 — 12 × 4칸,빈 상자 모듈 — 4 × 3칸,아코디언 모듈 — 8 × 3칸', await ev(`[...document.querySelectorAll('[data-item]')].map((e) => e.getAttribute('aria-label')).join()`));
  await b.drag(at(3, 6), at(7, 9));
  has('격자: 다른 영역으로 옮기기', /영역/.test(await ev(`(() => { const i = [...document.querySelectorAll('[data-item]')].find((e) => /빈 상자/.test(e.ariaLabel)).getBoundingClientRect(); return i.left > ${at(4.4, 1)[0]} ? '영역' : i.left; })()`)));
  await ev(`(window.__t.click('되돌리기'), true)`);
  await sleep(120);
  has('격자: 되돌리기', await ev(`[...document.querySelectorAll('[data-item]')].find((e) => /빈 상자/.test(e.ariaLabel)).getBoundingClientRect().left < ${at(2, 1)[0]}`));
  await b.drag(await ev(`(() => { const r = [...document.querySelectorAll('[data-item]')].find((e) => /아코디언/.test(e.ariaLabel)).querySelector('[data-handle]').getBoundingClientRect(); return [r.left + 14, r.top + 14]; })()`), at(10, 9));
  has('격자: 모듈 크기 — 가로 · 세로 함께', (await ev(`[...document.querySelectorAll('[data-item]')].find((e) => /아코디언/.test(e.ariaLabel)).ariaLabel`)) === '아코디언 모듈 — 6 × 5칸', await ev(`[...document.querySelectorAll('[data-item]')].map((e) => e.ariaLabel).join()`));
  await ev(`([...document.querySelectorAll('[data-item]')].find((e) => /아코디언/.test(e.ariaLabel)).focus(), true)`);
  await b.key('ArrowRight', 'ArrowRight', 39);
  has('격자: 화살표로 옮기기', await ev(`Math.abs([...document.querySelectorAll('[data-item]')].find((e) => /아코디언/.test(e.ariaLabel)).getBoundingClientRect().left - ${at(6, 1)[0] - cw / 24}) < 3`));
  await saveShot('canvas');
  // 그린 자리 = 미리 보기 자리
  const drawn = await ev(`[...document.querySelectorAll('[data-item]')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round((r.left - ${cx}) / (${cw} / 12)) + 1, Math.round(r.width / (${cw} / 12)), Math.round((r.top - document.querySelector('[data-canvas]').getBoundingClientRect().top) / 44) + 1]; })`);
  await ev(`(window.__t.click('출력'), true)`);
  await waitFor(`!!document.querySelector('iframe[title="사이트 미리 보기"]') || [...document.querySelectorAll('[role=radio]')].some((e) => e.textContent.includes('미리 보기 (실제로'))`);
  if (!(await ev(`!!document.querySelector('iframe')`))) await ev(`window.__t.chip('미리 보기 (실제로 그려 보기)')`);
  await innerWait(`!!document.querySelector('main section')`);
  for (const [chip, width] of [['PC 1280', 1280], ['태블릿 768', 768], ['모바일 390', 390]]) {
    await ev(`window.__t.chip(${S(chip)})`);
    await sleep(700);
    has(`격자 ${chip}: 넘침 없음`, !(await inner(OVER)).length, await inner(OVER));
    const real = await inner(`(() => { const g = document.querySelector('main .grid').getBoundingClientRect(); const step = (g.width + 16) / 12; return [...document.querySelectorAll('main :is(section, aside, header) > div')].filter((d) => d.parentElement.parentElement.classList.contains('grid') && d.parentElement.parentElement.parentElement.tagName === 'MAIN').map((d) => { const r = d.getBoundingClientRect(); return [Math.round((r.left - g.left) / step) + 1, Math.round((r.width + 16) / step), Math.round(r.top)]; }); })()`);
    if (width >= 768) has(`격자 ${chip}: 그린 자리와 미리 보기 자리가 같음`, S(real.map((r) => r.slice(0, 2))) === S(drawn.map((r) => r.slice(0, 2))), { real, drawn });
    else has(`격자 ${chip}: 한 줄로 쌓임`, real.every((r, i) => r[0] === 1 && r[1] === 12 && (!i || r[2] > real[i - 1][2])), real);
    if (width === 1280) await saveShot('grid-1280');
  }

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
