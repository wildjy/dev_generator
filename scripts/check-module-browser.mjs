// 모듈 조립 화면 점검 — 실제 브라우저에서 편집 화면과 만든 사이트를 움직여 본다. (npm run build 뒤에)
//   node scripts/check-module-browser.mjs [--shots 폴더] [--part base|strip|float|edit|touch|company|board|facility|admin|shop]   (부분을 안 정하면 모두 — 브라우저를 따로 열어 동시에)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openBrowser, sleep } from './browser.mjs';

const PARTS = ['base', 'strip', 'float', 'edit', 'touch', 'panes', 'company', 'board', 'facility', 'admin', 'shop'];
const part = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1] : null;
if (!part) {
  const codes = await Promise.all(PARTS.map((p) => new Promise((done) => spawn(process.execPath, [fileURLToPath(import.meta.url), '--part', p, ...process.argv.slice(2)], { stdio: 'inherit' }).on('exit', done))));
  process.exit(codes.some(Boolean) ? 1 : 0);
}

const shotDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const b = await openBrowser();
// 화면이 멈추면(끝없는 다시 그리기 등) 응답을 영영 기다리지 않게 — 브라우저를 닫고 실패로 끝낸다
const LIMIT = 150_000;
let step = '시작';
setTimeout(async () => { console.log(`   ✘ ${part}: ${LIMIT / 1000}초 안에 끝나지 않음 — 마지막 확인 "${step}"${fails.length ? `\n   - ${fails.join('\n   - ')}` : ''}`); await b.close(); process.exit(1); }, LIMIT).unref();
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => { await b.close(); process.exit(1); });
const fails = [];
let checks = 0;
const has = (name, ok, got = '') => {
  checks++;
  step = name;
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
/** 단계 화면으로 — 0 페이지 · 메뉴 / 1 레이아웃 / 2 결과. 밀리는 동안 기다린다 */
const pane = async (i) => { await ev(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.startsWith('${i + 1} ')).click(), true)`); await sleep(480); };
/** 미리 보기를 화면 높이(스크롤)로 — 처음은 전체 높이로 펼쳐 보인다 */
const toScreen = async () => { await waitFor(`!!document.querySelector('iframe[title="사이트 미리 보기"]')`); await ev(`window.__t.chip('화면 높이 (스크롤)')`); await sleep(150); };
const open = async (sample) => {
  if (await ev(`!document.querySelector('div.sticky [role=combobox]')?.offsetParent`)) await pane(0);
  await ev(`window.__t.sample(${S(sample)})`);
  await sleep(150);
  await pane(1);
  await ev(`window.__t.click('출력')`);
  await waitFor(`[...document.querySelectorAll('[role=radio]')].some((e) => e.offsetParent && e.textContent.includes('미리 보기 (실제로'))`);
  await sleep(450);
  await ev(`window.__t.chip('미리 보기 (실제로 그려 보기)')`);
  await innerWait(`!!document.querySelector('main')`);
  await toScreen();
};
/** to = 화면이 주소를 바로 고칠 때 마지막에 남을 주소 */
const go = async (href, to = href) => {
  const bar = `document.querySelector('[aria-label="미리 보기 주소"]')`;
  if ((await ev(`${bar}.value`)) === href) return;
  await ev(`(window.__url = '', window.__on ??= (window.addEventListener('message', (e) => { if (e.data?.url) window.__url = e.data.url; }), 1), true)`);
  await ev(`(() => { const i = ${bar}; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${S(href)}); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await sleep(120);
  await ev(`(window.__t.btn('이동').find((e) => e.textContent.trim() === '이동').click(), true)`);
  await waitFor(`window.__url === ${S(to)}`);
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

  if (['base', 'strip', 'float'].includes(part)) {
  /* ───── M1 공통 틀 ───── */
  await open('공통 틀만');
  await inner(TOOLS);
  await sleep(200);
  // 스크롤할 거리를 만든다 — 빈 페이지라 짧다
  const tall = () => inner(`(() => { document.querySelector('main').style.minHeight = '3000px'; return true; })()`);
  const scroll = async (y) => { await inner(`(window.scrollTo({ top: ${y}, behavior: 'instant' }), true)`); await sleep(420); };
  const hidden = () => inner(`({ h: getComputedStyle(document.querySelector('header')).visibility, b: getComputedStyle(document.querySelector('[data-bottom-menu]')).visibility })`);
  if (part === 'base') {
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
  await inner(`(document.querySelector('[aria-label^="공지 닫기"]').click(), true)`);
  await sleep(80);
  has('띠 공지: 닫힘', await inner(`!document.querySelector('[aria-label="공지"]')`));

  }
  /* ───── 스크롤할 때 — 푸터 · 하단 메뉴를 편집 화면에서 바꾼다 ───── */
  const inPanel = (panel, chip) => ev(`(() => { const e = [...document.querySelectorAll('[aria-label="${panel} 설정"] [role=radio]')].find((x) => x.textContent.trim() === '${chip}'); e.click(); return true; })()`);
  const frameChip = (text) => ev(`(() => { const e = [...document.querySelectorAll('[aria-label="쓸 공통 틀"] [role=checkbox]')].find((x) => x.textContent.trim() === '${text}'); e.click(); return true; })()`);
  const again = async () => { await pane(1); await ev(`window.__t.click('출력')`); await sleep(700); if (!(await ev(`!!document.querySelector('iframe')?.offsetParent`))) await ev(`window.__t.chip('미리 보기 (실제로 그려 보기)')`); await innerWait(`!!document.querySelector('main')`); await sleep(500);  await toScreen(); };
  if (part === 'base') {
  await pane(0);
  has('공통 틀: 두 칸의 끝 선이 맞고 사이가 비지 않음', await ev(`(() => { const g = document.querySelector('[data-packed] > .grid'); if (innerWidth < 1280 || g?.children.length !== 2) return false; const c = [...g.children].map((x) => [...x.children].map((y) => y.firstElementChild.getBoundingClientRect())); return Math.abs(c[0].at(-1).bottom - c[1].at(-1).bottom) < 1 && c.every((l) => l.every((r, i) => !i || Math.abs(r.top - l[i - 1].bottom - 12) < 1)); })()`), await ev(`innerWidth + 'px'`));
  has('공통 틀: 켠 것의 설정이 함께 보임', await ev(`['헤더', '푸터', '하단 메뉴'].every((x) => document.querySelector('[aria-label="' + x + ' 설정"]')?.getClientRects().length)`));
  for (const [name, footer, bottom] of [['고정', '늘 아래에 고정', '늘 아래에 고정'], ['숨김', '내리면 숨고 올리면 보임', '내리면 숨고 올리면 보임'], ['고정 안 함', '고정하지 않음', '고정하지 않음']]) {
    await pane(0);
    await inPanel('푸터', footer);
    await inPanel('하단 메뉴', bottom);
    await again();
    for (const [chip, width] of [['PC 1280', 1280], ['모바일 390', 390]]) {
      await ev(`window.__t.chip(${S(chip)})`);
      await sleep(300);
      await go('/about');
      await tall();
      const look = () => inner(`(() => { const f = document.querySelector('footer').getBoundingClientRect(), m = document.querySelector('[data-bottom-menu]').getBoundingClientRect(), t = [...document.querySelectorAll('footer p')].pop().getBoundingClientRect(); return { f: getComputedStyle(document.querySelector('footer')).visibility === 'visible' && f.top < innerHeight && f.bottom > 0, m: getComputedStyle(document.querySelector('[data-bottom-menu]')).visibility === 'visible' && m.top < innerHeight && m.bottom > 0, share: f.height / innerHeight, clear: t.bottom <= m.top + 1 || t.top >= m.bottom }; })()`);
      await scroll(0);
      await scroll(700);
      const down = await look();
      const stuck = name === '고정';
      has(`스크롤 ${name} ${chip}: 내린 뒤 푸터 · 하단 메뉴`, down.f === stuck && down.m === stuck, down);
      if (stuck) has(`스크롤 ${name} ${chip}: 푸터가 화면을 다 가리지 않고 하단 메뉴에 덮이지 않음`, down.share < 0.65 && down.clear, down);
      await scroll(500);
      const up = await look();
      has(`스크롤 ${name} ${chip}: 올린 뒤`, up.f === (name !== '고정 안 함') && up.m === (name !== '고정 안 함'), up);
      await scroll(99999);
      const end = await look();
      has(`스크롤 ${name} ${chip}: 맨 끝에서는 둘 다 보이고 겹치지 않음`, end.f && end.m && end.clear, end);
      has(`스크롤 ${name} ${chip}: 넘침 없음`, !(await inner(OVER)).length, await inner(OVER));
      if (stuck) await saveShot(`stuck-${width}`);
    }
  }
  }
  if (part === 'strip') {
  /* 반전 · 띠 공지 자리 — 넷이 함께 움직이고 서로 덮지 않는다 */
  await inner(`(localStorage.clear(), true)`);
  await pane(0);
  if (!(await ev(`!!document.querySelector('[aria-label="띠 공지 설정"]')`))) { await frameChip('띠 공지'); await sleep(100); }
  for (const [place, how] of [['헤더 위', '내리면 보이고 올리면 숨음'], ['헤더 아래', '내리면 보이고 올리면 숨음'], ['화면 아래', '내리면 보이고 올리면 숨음'], ['헤더 위', '늘 위에 고정'], ['헤더 아래', '늘 위에 고정'], ['화면 아래', '늘 아래에 고정']]) {
    const flip = how.startsWith('내리면');
    await pane(0);
    for (const p of ['헤더', '푸터', '하단 메뉴']) await inPanel(p, flip ? how : p === '헤더' ? '늘 위에 고정' : '늘 아래에 고정');
    await inPanel('띠 공지', place);
    await sleep(80);
    await inPanel('띠 공지', how);
    await sleep(80);
    await again();
    for (const [chip, width] of [['PC 1280', 1280], ['모바일 390', 390]]) {
      await ev(`window.__t.chip(${S(chip)})`);
      await sleep(300);
      await go('/about');
      await tall();
      const at = () => inner(`(() => { const o = {}; for (const [k, s] of [['헤더', 'header'], ['띠', '[role=region][aria-label^="공지"]'], ['메뉴', '[data-bottom-menu]'], ['푸터', 'footer']]) { const e = document.querySelector(s), r = e.getBoundingClientRect(); o[k] = { on: getComputedStyle(e).visibility === 'visible' && r.top < innerHeight - 1 && r.bottom > 1, t: Math.round(r.top), b: Math.round(r.bottom) }; } o.h = innerHeight; return o; })()`);
      const apart = (z) => { const [h, s, m] = [z.헤더, z.띠, z.메뉴]; return !s.on || ((!h.on || s.b <= h.t + 1 || s.t >= h.b - 1) && (!m.on || m.b <= s.t + 1 || s.b <= m.t + 1)); };
      const tag = `띠 ${place} ${flip ? '반전' : '고정'} ${chip}`;
      await scroll(0); await sleep(350);
      has(`${tag}: 맨 위에서는 보임 · 안 겹침`, (await at()).헤더.on && (place === '화면 아래' ? true : (await at()).띠.on) && apart(await at()), await at());
      await scroll(500); await sleep(350);
      const down = await at();
      has(`${tag}: 내리면 모두 보이고 안 겹침`, ['헤더', '띠', '메뉴'].every((k) => down[k].on) && apart(down), down);
      if (chip === 'PC 1280' || place === '화면 아래') await saveShot(`strip-${['헤더 위', '헤더 아래', '화면 아래'].indexOf(place)}-${flip ? 'flip' : 'fixed'}-${width}`);
      await scroll(350); await sleep(350);
      const up = await at();
      has(`${tag}: 올린 뒤`, ['헤더', '띠', '메뉴'].every((k) => up[k].on === !flip), up);
      await scroll(99999); await sleep(350);
      const end = await at();
      has(`${tag}: 맨 끝에서 보이고 안 겹침`, end.띠.on && end.메뉴.on && apart(end), end);
      has(`${tag}: 넘침 없음`, !(await inner(OVER)).length, await inner(OVER));
    }
  }
  }
  if (part === 'float') {
  /* 띠 공지 세 자리를 함께 · 플로팅 버튼 */
  await pane(0);
  for (const x of ['헤더', '푸터', '하단 메뉴']) await inPanel(x, x === '헤더' ? '늘 위에 고정' : '늘 아래에 고정');
  await sleep(80);
  const ground = `[aria-label="띠 공지 설정"]`;
  for (const [i, text] of ['둘째 띠', '셋째 띠'].entries()) {
    await ev(`([...document.querySelectorAll('${ground} button')].find((x) => x.textContent.trim() === '띠 공지 추가').click(), true)`);
    await sleep(100);
    await ev(`(() => { const e = document.querySelector('[aria-label="띠 공지 ${i + 2} 글"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, '${text}'); e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  }
  await ev(`(() => { for (const f of document.querySelectorAll('${ground} [role=radio]')) if (/^늘 (위|아래)에 고정$/.test(f.textContent.trim())) f.click(); return true; })()`);
  await sleep(100);
  for (const k of [0, 1, 2]) { await ev(`([...document.querySelectorAll('${ground} [role=radio]')].filter((x) => /^늘 (위|아래)에 고정$/.test(x.textContent.trim()))[${k}].click(), true)`); await sleep(80); }
  has('띠 공지: 자리 셋에 하나씩', (await ev(`document.querySelectorAll('${ground} [data-strip]').length`)) === 3);
  await frameChip('플로팅 버튼');
  await sleep(100);
  for (const [side, look] of [['오른쪽 아래', '늘 펼쳐 두기'], ['왼쪽 아래', '누르면 펼치기'], ['오른쪽 아래', '누르면 펼치기']]) {
    await pane(0);
    await inPanel('플로팅 버튼', side);
    await sleep(80);
    await inPanel('플로팅 버튼', look);
    await again();
    for (const [chip, width] of [['PC 1280', 1280], ['모바일 390', 390]]) {
      const tag = `플로팅 ${side} ${look} ${chip}`;
      await ev(`window.__t.chip(${S(chip)})`);
      await sleep(300);
      await go('/about');
      await tall();
      await scroll(700); await sleep(400);
      if (look === '누르면 펼치기') {
        has(`${tag}: 처음에는 접힘`, await inner(`getComputedStyle(document.querySelector('nav[aria-label="플로팅 버튼"] ul')).visibility === 'hidden'`));
        await inner(`(document.querySelector('nav[aria-label="플로팅 버튼"] > button').click(), true)`);
        // 다 펼쳐진 뒤에 잰다 — 정한 시간만 쉬면 컴퓨터가 바쁠 때 펼치기 전에 재게 된다
        await innerWait(`getComputedStyle(document.querySelector('nav[aria-label="플로팅 버튼"] ul')).visibility === 'visible'`);
        await sleep(350);
      }
      const z = await inner(`(() => { const r = (e) => { const x = e.getBoundingClientRect(); return { l: x.left, r: x.right, t: x.top, b: x.bottom }; }; const n = document.querySelector('nav[aria-label="플로팅 버튼"]'); return { bars: [...document.querySelectorAll('[role=region][aria-label^="공지"]')].map(r), head: r(document.querySelector('header')), nav: r(n), all: [...n.querySelectorAll('a, button')].filter((e) => getComputedStyle(e).visibility === 'visible').map(r), top: r(document.querySelector('[aria-label="맨 위로"]')), menu: [...document.querySelectorAll('[data-bottom-menu] nav')].filter((e) => e.getClientRects().length).map(r)[0], w: document.documentElement.clientWidth, h: innerHeight }; })()`);
      const off = (a, c) => a.b <= c.t + 1 || c.b <= a.t + 1 || a.r <= c.l + 1 || c.r <= a.l + 1;
      has(`${tag}: 띠 셋 · 헤더가 차례로`, z.bars.length === 3 && z.bars[0].t <= 1 && Math.abs(z.head.t - z.bars[0].b) <= 1 && Math.abs(z.bars[1].t - z.head.b) <= 1 && Math.abs(z.bars[2].b - z.h) <= 1, z);
      has(`${tag}: 화면 안 · 맨 위로 · 하단 메뉴 · 띠와 안 겹침`, z.all.length >= 2 && z.all.every((e) => e.l >= 0 && e.r <= z.w && e.t >= z.bars[1].b && off(e, z.top) && off(e, z.menu) && off(e, z.bars[2])), z);
      has(`${tag}: 자리`, side === '왼쪽 아래' ? z.nav.l < 30 : z.nav.b <= z.top.t && z.w - z.nav.r < 30, z);
      await saveShot(`float-${side === '왼쪽 아래' ? 'left' : 'right'}-${look === '누르면 펼치기' ? 'fold' : 'open'}-${width}`);
      if (look === '누르면 펼치기') {
        await inner(`(document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), true)`);
        await sleep(350);
        has(`${tag}: Esc 로 접힘`, await inner(`document.querySelector('nav[aria-label="플로팅 버튼"] > button').getAttribute('aria-expanded') === 'false'`));
      }
      has(`${tag}: 넘침 없음`, !(await inner(OVER)).length, await inner(OVER));
    }
  }
  /* 하단 메뉴 — 한쪽 너비만 있으면 알리고 채워 준다 */
  await pane(0);
  while (await ev(`(() => { const f = [...document.querySelectorAll('[aria-label="하단 메뉴 설정"] [aria-label$="삭제"], [aria-label="하단 메뉴 설정"] [aria-label$="지우기"]')]; const n = window.__pcCount ??= f.length / 2; window.__done = (window.__done ?? 0) + 1; if (window.__done > n) return false; f.at(-1).click(); return true; })()`)) await sleep(80);
  has('하단 메뉴: PC 가 비면 알림', await ev(`/768px 이상 화면/.test(document.querySelector('[aria-label="하단 메뉴 설정"]').textContent)`), await ev(`document.querySelector('[aria-label="하단 메뉴 설정"]').textContent`));
  await ev(`(window.__t.click('모바일과 같게 채우기'), true)`);
  await sleep(100);
  has('하단 메뉴: 같게 채우면 알림이 사라짐', await ev(`!/768px 이상 화면/.test(document.querySelector('[aria-label="하단 메뉴 설정"]').textContent)`));

  /* 전체 화면 — 브라우저 창 전체로 넓히고, 안쪽 사이트는 다시 열리지 않는다 */
  await again();
  await go('/about');
  await inner(`(window.__keep = 1, true)`);
  await ev(`(window.__t.click('전체 화면'), true)`);
  await sleep(400);
  await ev(`window.__t.chip('창 너비')`);
  await sleep(300);
  const big = await ev(`(() => { const d = document.querySelector('[aria-label="미리 보기 전체 화면"]').getBoundingClientRect(), f = document.querySelector('iframe[title="사이트 미리 보기"]').getBoundingClientRect(); return { d: [d.left, d.top, d.width, d.height], f: [f.left, f.width, Math.round(f.bottom)], w: innerWidth, h: innerHeight }; })()`);
  has('전체 화면: 창 전체를 덮고 사이트가 창 너비 · 아래 끝까지', S(big.d) === S([0, 0, big.w, big.h]) && big.f[0] === 0 && big.f[1] === big.w && big.f[2] === big.h, big);
  has('전체 화면: 안쪽 사이트 상태 그대로', await inner(`window.__keep === 1 && !!document.querySelector('nav[aria-label="회사 소개 하위 메뉴"]')`));
  await saveShot('wide');
  await ev(`(window.__t.click('도구 접기'), true)`);
  await sleep(200);
  has('전체 화면: 도구를 접으면 넓어짐', await ev(`document.querySelector('iframe[title="사이트 미리 보기"]').getBoundingClientRect().height >= innerHeight - 56`), await ev(`document.querySelector('iframe[title="사이트 미리 보기"]').getBoundingClientRect().height`));
  await inner(`(window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })), true)`);
  await sleep(300);
  has('전체 화면: 사이트 안에서 Esc 로 닫힘 · 뒤 화면 되돌림', await ev(`!document.querySelector('[aria-label="미리 보기 전체 화면"]') && !document.querySelector('[popover]') && document.body.style.overflow !== 'hidden'`) && (await inner(`window.__keep === 1`)));
  }
  if (part === 'base') {
  await pane(0);
  await frameChip('하단 메뉴');
  await frameChip('푸터');
  has('공통 틀: 끄면 설정이 사라지고 다시 켜면 그대로', await (async () => { const off = await ev(`!document.querySelector('[aria-label="하단 메뉴 설정"]')`); await frameChip('하단 메뉴'); await sleep(80); return off && (await ev(`document.querySelectorAll('[aria-label="하단 메뉴 설정"] input').length > 1`)); })());

  /* ───── M2 격자 ───── */
  await ev(`(window.scrollTo({ top: 0, behavior: 'instant' }), true)`);
  await pane(0);
  await ev(`(window.__t.click('초기화'), true)`);
  await sleep(300);
  await ev(`([...document.querySelectorAll('button')].filter((e) => e.offsetParent && e.textContent.trim() === '초기화').pop().click(), true)`);
  await sleep(300);
  has('단계: 페이지와 메뉴가 한 화면에', await ev(`['페이지', '사이트 메뉴', '공통 틀'].every((t) => [...document.querySelectorAll('h3')].some((h) => h.textContent.startsWith(t) && h.getClientRects().length))`));
  // 페이지를 더하면 메뉴에도 — 제목을 고치면 따라가고, 스위치로 뺀다
  {
    const menus = () => ev(`[...document.querySelectorAll('input[aria-label$=" 이름"]')].filter((e) => e.offsetParent && e.ariaLabel !== '사이트 이름' && e.placeholder === '이름').map((e) => e.value).join()`);
    const was = await menus();
    await ev(`(window.__t.click('페이지 추가'), true)`);
    await sleep(100);
    await ev(`(() => { const i = document.querySelector('[aria-label="페이지 제목"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '이벤트'); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(100);
    has('메뉴 연동: 추가한 페이지가 새 제목으로 메뉴에', (await menus()).split(',').includes('이벤트') && !was.includes('이벤트'), await menus());
    await ev(`(document.querySelector('[aria-label="메뉴에 넣기"]').click(), true)`);
    await sleep(100);
    has('메뉴 연동: 빼면 목록에 표시', !(await menus()).split(',').includes('이벤트') && /메뉴에 없음/.test(await ev(`document.querySelector('[data-page][aria-pressed=true]').textContent`)));
    await ev(`([...document.querySelectorAll('button')].find((e) => e.offsetParent && /페이지 삭제/.test(e.outerHTML.split('>')[0] + (e.parentElement?.title ?? ''))).click(), true)`);
    await sleep(150);
    has('메뉴 연동: 페이지를 지우면 처음으로', (await menus()) === was && (await ev(`document.querySelectorAll('[data-page]').length`)) === 1, await menus());
  }
  // 하단 메뉴에도 — 다섯 개까지만, 그 뒤는 직접 바꾼다
  {
    const rows = () => ev(`[...document.querySelectorAll('[aria-label="하단 메뉴 설정"] input[aria-label$=" 이름"]')].map((e) => e.value).join()`);
    const sw = (x) => ev(`(() => { const e = document.querySelector('[aria-label="하단 메뉴에 넣기"]'); return e && (e.disabled ? 'full' : e.checked) === ${JSON.stringify(x)}; })()`);
    await frameChip('하단 메뉴');
    for (let i = 0; i < 6; i++) {
      await ev(`(window.__t.click('페이지 추가'), true)`);
      await sleep(80);
    }
    const names = (await rows()).split(',');
    has('하단 메뉴 연동: 일곱 페이지여도 너비마다 다섯 개', names.length === 10 && names[4] === '새 페이지 5' && names[9] === '새 페이지 5', names);
    // 사이트 메뉴가 길어져도 카드는 페이지 카드와 같은 높이 — 메뉴 줄만 스크롤, 새 줄 · 새 페이지가 보임
    for (const w of [1440, 1100, 390]) {
      await b.size(w, 1000);
      await sleep(150);
      const z = await ev(`(() => { const l = document.querySelector('[aria-label="사이트 메뉴 목록"]'); const p = document.querySelector('[aria-label="페이지 목록"]'); const r = (e) => e.getBoundingClientRect(); const [a, c] = [r(p.closest('section')), r(l.closest('section'))]; const add = r([...l.closest('section').querySelectorAll('button')].find((e) => e.textContent.trim() === '메뉴 추가')); const seen = (box, e) => r(e).bottom <= r(box).bottom + 1 && r(e).top >= r(box).top - 1; return { rem: parseFloat(getComputedStyle(document.documentElement).fontSize), gap: Math.abs(a.bottom - c.bottom), side: Math.abs(a.top - c.top) < 2, h: r(l).height, scroll: l.scrollHeight > l.clientHeight + 50, addH: [add.height, r(l.querySelector('li > button')).height], add: Math.abs(add.height - r(l.querySelector('li > button')).height) < 1 && add.top >= r(l).bottom - 5 && add.bottom < c.bottom, end: seen(l, l.lastElementChild), page: seen(p, p.querySelector('[aria-pressed=true]')), over: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
      has(`사이트 메뉴 ${w}: 길면 안에서 스크롤 · 높이 맞춤`, z.scroll && z.add && z.over <= 0 && (w === 1440 ? z.side && z.gap < 2 && z.h > 150 : z.h <= 22 * z.rem + 1), z);
      if (w === 1440) has('사이트 메뉴: 추가한 줄과 페이지가 보임', z.end && z.page, z);
    }
    await b.size(1440, 1000);
    has('하단 메뉴 연동: 다 차면 스위치가 막히고 이유가 보임', (await sw('full')) && (await ev(`/개가 모두 찼습니다/.test(document.body.textContent)`)));
    await ev(`(document.querySelectorAll('[data-page]')[2].click(), true)`);
    await sleep(80);
    const was = await sw(true);
    await ev(`(document.querySelector('[aria-label="하단 메뉴에 넣기"]').click(), true)`);
    await sleep(80);
    await ev(`([...document.querySelectorAll('[data-page]')].pop().click(), true)`);
    await sleep(80);
    await ev(`(document.querySelector('[aria-label="하단 메뉴에 넣기"]').click(), true)`);
    await sleep(80);
    const next = (await rows()).split(',');
    has('하단 메뉴 연동: 하나를 빼고 뒤의 페이지로 바꿔 넣음', was && next.length === 10 && next[4] === '새 페이지 7' && !next.includes('새 페이지 3'), next);
    await ev(`(window.__t.click('초기화'), true)`);
    await sleep(300);
    await ev(`([...document.querySelectorAll('button')].filter((e) => e.offsetParent && e.textContent.trim() === '초기화').pop().click(), true)`);
    await sleep(300);
  }
  has('단계: 출력 전에는 결과로 못 감', await ev(`[...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.startsWith('3 ')).disabled`));
  // 옆으로 밀리는 중 — 두 화면이 함께 보이고 새 화면은 오른쪽에서
  await ev(`(window.__t.click('다음 단계'), true)`);
  await sleep(90);
  has('단계: 다음을 누르면 왼쪽으로 밀림', await ev(`!!document.querySelector('.pane-slide-out-left') && document.querySelector('.pane-slide-in-right').getBoundingClientRect().left > 60`));
  await sleep(450);
  // 버튼 · 칩 · 입력칸 · 선택 상자는 높이가 하나, 모바일 기준 글자는 너비와 상관없이 15px
  for (const w of [1440, 768, 700, 430, 360]) {
    await b.size(w, 1000);
    await sleep(150);
    const z = await ev(`(() => { const card = document.querySelector('[data-canvas]').closest('.rounded-xl'); const list = [...card.querySelectorAll('[role=radio], [role=checkbox]:not(input), button, input:not([type=checkbox]), select')].filter((e) => e.offsetParent && getComputedStyle(e).visibility === 'visible' && !e.closest('[data-canvas]') && !e.matches('[data-palette], [aria-label*="지우기"]') && !e.closest('[data-palette]')); const hs = [...new Set(list.map((e) => Math.round(e.getBoundingClientRect().height)))]; return { n: list.length, hs, rem: getComputedStyle(document.documentElement).fontSize, over: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
    has(`크기 ${w}: 버튼 · 칩 · 입력칸 높이가 하나 · 기준 글자`, z.n > 12 && z.hs.length === 1 && z.rem === (w < 768 ? '15px' : '16px') && z.over <= 0, z);
  }
  await b.size(1440, 1000);
  await sleep(150);
  const look = await ev(`(() => { const c = document.querySelector('[data-canvas]'); const css = (e, k) => getComputedStyle(e)[k]; const undo = window.__t.btn('레이아웃 초기화')[0]; return { bg: css(c, 'backgroundColor'), card: css(c.closest('.rounded-xl'), 'backgroundColor'), line: parseFloat(css(c.parentElement.parentElement, 'borderTopWidth')), danger: css(undo, 'color') !== css(window.__t.btn('+ 영역 추가')[0], 'color') }; })()`);
  has('격자는 바탕 · 테두리로 구분, 초기화는 다른 색', look.bg !== look.card && look.line >= 2 && look.danger, look);
  for (const [w, h] of [[1440, 1000], [1920, 1080], [1100, 800]]) {
    await b.size(w, h);
    await sleep(200);
    const full = await ev(`(() => { const s = document.querySelector('[data-canvas]').parentElement.getBoundingClientRect(); return { page: document.documentElement.scrollHeight - innerHeight, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, share: s.height / innerHeight, bottom: innerHeight - s.bottom }; })()`);
    has(`레이아웃 ${w}: 창에 가득 (페이지 스크롤 없음)`, full.page <= 0 && full.over <= 0 && full.share > 0.65 && full.bottom < 40, full);
  }
  await b.size(1440, 1000);
  await sleep(200);
  const rectOf = (sel) => ev(`(() => { const r = document.querySelector(${S(sel)}).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()`);
  await sleep(200);
  const [cx, cy, cw] = await rectOf('[data-canvas]');
  const at = (x, y) => [cx + (cw / 12) * (x - 0.5), cy + 36 * (y - 0.5)];
  /** 시작 틀 · 숫자 입력 · 알맞은 API · 겹치는 팝업 · 조합 모듈 · 초기화 — 끝나면 되돌려 그린 것을 그대로 둔다 */
  const part2 = async () => {
    const text = () => ev(`document.body.innerText`);
    const areas = () => ev(`[...document.querySelectorAll('[data-area]')].map((e) => /(\\d+ × \\d+)칸/.exec(e.ariaLabel)[1]).join()`);
    const items = () => ev(`[...document.querySelectorAll('[data-item]')].map((e) => e.ariaLabel).join()`);
    const before = [await areas(), await items()];
    const startChip = (t) => ev(`([...document.querySelectorAll('[aria-label="시작 틀"] [role=checkbox]')].find((x) => x.textContent.trim() === '${t}').click(), true)`);
    const group = (t) => ev(`([...document.querySelectorAll('[role=radio]')].find((x) => x.offsetParent && x.textContent.trim() === '${t}').click(), true)`);
    const type = async (name, value) => { await ev(`(() => { const i = document.querySelector('[aria-label="${name}"]'); i.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '${value}'); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`); await ev(`(document.activeElement.blur(), true)`); await sleep(80); };
    await ev(`(window.__t.click('레이아웃 초기화'), true)`);
    await sleep(80);
    has('초기화: 비우고 되돌리는 법을 알림', (await count('[data-area]')) === 0 && /되돌리기/.test(await ev(`document.querySelector('[role=status]').textContent`)));
    const box = () => rectOf('[data-canvas]');
    const zoomTo = (n) => ev(`(() => { const e = document.querySelector('select[name="격자 보기 크기"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, '${n}'); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    const wide = await box();
    await zoomTo(50);
    await sleep(120);
    const half = await box();
    has('격자 크기: 50% 면 가로 · 세로 절반', Math.abs(half[2] / wide[2] - 0.5) < 0.02 && Math.abs(half[3] / wide[3] - 0.5) < 0.02, [wide, half]);
    await b.drag([half[0] + half[2] * 0.02, half[1] + 9], [half[0] + half[2] * 0.48, half[1] + 18 * 3 - 9]);
    has('격자 크기: 줄여도 끈 자리에 그려짐', (await areas()) === '24 × 3' || (await areas()) === '23 × 3', await areas());
    await ev(`(window.__t.click('되돌리기'), true)`);
    await zoomTo(100);
    await type('격자 줄 수', 12);
    has('격자 줄 수: 적은 만큼', Math.abs((await box())[3] - 12 * 36) < 3, await box());
    await ev(`(window.__t.click('자동'), true)`);
    await sleep(80);
    has('격자 줄 수: 자동으로 되돌림', Math.abs((await box())[3] - 20 * 36) < 3, await box());
    await startChip('한 칸');
    await startChip('두 칸');
    await sleep(80);
    has('시작 틀: 둘을 함께 켬', (await count('[data-area]')) === 3 && (await ev(`document.querySelectorAll('[aria-label="시작 틀"] [aria-checked=true]').length`)) === 2, await areas());
    await startChip('한 칸');
    await sleep(80);
    has('시작 틀: 하나만 끔', (await count('[data-area]')) === 2, await areas());
    await startChip('두 칸');
    await startChip('한 칸');
    await sleep(80);
    await group('목록 · 내용');
    await sleep(80);
    const put = async (key) => { await ev(`(document.querySelector('[data-palette="${key}"]').focus(), document.activeElement.click(), true)`); await sleep(200); };
    await put('list');
    has('선택 상자: 빈 값의 글자가 보임', await ev(`/아무 일도 하지 않기/.test(document.body.innerText)`));
    has('알맞은 API: 목록 세트를 놓으면 채워짐', !(await text()).includes('목록 API를 고르세요') && (await count('[data-item]')) === 1);
    await ev(`(document.querySelector('[role=combobox][aria-label="API 선택"], [data-item]') && [...document.querySelectorAll('[role=combobox]')].filter((x) => x.offsetParent).find((x) => /api\\/v1/.test(x.textContent)).querySelector('button').click(), true)`);
    await sleep(200);
    const list = await ev(`[...document.querySelectorAll('li[role=option]')].filter((x) => x.offsetParent).map((x) => ({ t: x.textContent, off: x.ariaDisabled === 'true' }))`);
    has('추천: 맨 앞에 추천 표시, 맞지 않는 것은 없음', list.length > 3 && /추천/.test(list[0].t) && list.filter((x) => /추천/.test(x.t)).length <= 3 && !list.some((x) => x.off), list.slice(0, 4));
    has('추천: 뺀 API 의 이유', /맞지 않아 뺀 API \d+개/.test(await text()));
    await ev(`(document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), document.body.click(), true)`);
    await sleep(150);
    await type('너비', 20);
    has('숫자 입력: 너비', /— 20 × /.test(await items()), await items());
    await type('시작 칸', 40);
    has('숫자 입력: 벗어나면 이유와 함께 그대로', /벗어나/.test(await text()) && /— 20 × /.test(await items()));
    await group('팝업');
    await sleep(80);
    for (const k of ['popup', 'alert', 'confirm']) await put(k);
    has('팝업: 셋을 놓음', /공지 팝업.*알림창.*확인창/.test(await items()), await items());
    await type('시작 줄', 1);
    await type('시작 칸', 1);
    has('팝업: 다른 모듈과 겹쳐 놓임', await ev(`(() => { const r = (re) => [...document.querySelectorAll('[data-item]')].find((e) => re.test(e.ariaLabel)).getBoundingClientRect(); const a = r(/목록 세트/), c = r(/확인창/); return Math.abs(a.left - c.left) < 2 && Math.abs(a.top - c.top) < 2; })()`));
    await ev(`(document.querySelector('[aria-label="오늘 하루 보지 않기 버튼"]').click(), true)`);
    await sleep(80);
    await group('조합');
    await sleep(80);
    await put('custom');
    has('조합 모듈: 부품 고르기 · 순서', await ev(`['붙일 부품', '놓는 순서', '목록 모양', '내 모듈로 저장'].every((x) => document.body.innerText.includes(x))`));
    await saveShot('custom');
    await ev(`([...document.querySelectorAll('[aria-label="붙일 부품"] [role=checkbox]')].find((x) => x.textContent.trim() === '검색').click(), true)`);
    // 만든 사이트에서 — 창이 뜨고, 닫고, 조합 모듈의 검색 · 페이지 번호가 움직인다
    await inner(`(localStorage.removeItem('x'), Object.keys(localStorage).filter((k) => /^(popup|message)-hidden-/.test(k)).forEach((k) => localStorage.removeItem(k)), true)`).catch(() => {});
    await again();
    await innerWait(`document.querySelectorAll('[role=alertdialog]').length === 2`);
    await inner(TOOLS);
    const dialogs = () => inner(`document.querySelectorAll('[role=alertdialog]').length`);
    has('창: 알림창은 확인만, 확인창은 취소 · 오늘 보지 않기까지', await inner(`(() => { const t = [...document.querySelectorAll('[role=alertdialog]')].map((d) => [...d.querySelectorAll('button')].map((x) => x.textContent.trim()).filter(Boolean).join('/')).sort().join(' | '); return t; })()`) === '오늘 하루 보지 않기/취소/확인 | 확인', await inner(`[...document.querySelectorAll('[role=alertdialog]')].map((d) => [...d.querySelectorAll('button')].map((x) => x.textContent.trim()).join('/')).join(' | ')`));
    await saveShot('dialogs');
    await inner(`([...document.querySelectorAll('[role=alertdialog] button')].find((x) => x.textContent.trim() === '오늘 하루 보지 않기').click(), true)`);
    await sleep(120);
    await inner(`(document.querySelector('[role=alertdialog] button:last-of-type').click(), true)`);
    await sleep(120);
    has('창: 닫히고 오늘 보지 않기는 기억', (await dialogs()) === 0 && (await inner(`Object.keys(localStorage).filter((k) => /^message-hidden-/.test(k)).length`)) === 1);
    await inner(`(window.__t.btn('닫기')[0]?.click(), true)`);
    const board = `document.querySelector('main form[role=search]:has(input[placeholder="검색어"])')?.parentElement`;
    await innerWait(`(${board})?.querySelectorAll('ul > li').length > 0`);
    has('조합 모듈: 고른 차례대로 놓임', await inner(`(() => { const c = [...(${board}).children].map((x) => x.tagName + (x.tagName === 'UL' ? '' : ':' + x.textContent.trim().slice(0, 3))); return c[0].startsWith('FORM') && c.findIndex((x) => /전체/.test(x)) < c.indexOf('UL') && c.indexOf('UL') > 0; })()`), await inner(`[...(${board}).children].map((x) => x.tagName + x.textContent.slice(0, 12)).join()`));
    await inner(`(() => { const i = (${board}).querySelector('input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'zzz없는말'); i.dispatchEvent(new Event('input', { bubbles: true })); i.form.requestSubmit(); return true; })()`);
    await innerWait(`/보일 내용이 없습니다/.test((${board}).textContent) || (${board}).querySelectorAll('ul > li').length > 0`);
    await sleep(500);
    has('조합 모듈: 검색어를 보냄', await ev(`decodeURIComponent(document.body.innerText).includes('zzz없는말')`));
    has('조합 모듈: 넘침 없음', !(await inner(OVER)).length, await inner(OVER));
    await pane(1);
    await type('내 모듈 이름', '내 목록');
    await ev(`([...document.querySelector('[aria-label="내 모듈 이름"]').closest('.flex.items-center').querySelectorAll('button')].find((e) => e.textContent.trim() === '저장').click(), true)`);
    await sleep(150);
    has('내 모듈: 목록에 나옴', /내 목록/.test(await ev(`document.querySelector('[data-palette^="mine-"]')?.textContent ?? ''`)));
    const n = await count('[data-item]');
    await put(await ev(`document.querySelector('[data-palette^="mine-"]').dataset.palette`));
    has('내 모듈: 놓으면 API 까지', (await count('[data-item]')) === n + 1 && !(await text()).includes('목록 API를 고르세요'), await items());
    await ev(`(document.querySelector('[aria-label^="내 모듈"][aria-label$="지우기"]').click(), true)`);
    await sleep(100);
    has('내 모듈: 지우기', (await count('[data-palette^="mine-"]')) === 0);
    has('화면 오류 없음', !b.errors.length, b.errors.slice(0, 2));
    // 그린 것이 돌아올 때까지 되돌린다
    for (let i = 0; i < 30 && S([await areas(), await items()]) !== S(before); i++) { await ev(`(window.__t.click('되돌리기'), true)`); await sleep(60); }
    has('되돌리기: 초기화 앞으로', S([await areas(), await items()]) === S(before), [await areas(), await items()]);
  };
  /** 12칸으로 센 자리의 첫 칸 · 끝 칸 가운데 (한 칸 = 48칸의 네 칸) */
  const first = (x, y) => [at(x, y)[0] - (cw / 48) * 1.5, at(x, y)[1]];
  const edge = (x, y) => [at(x, y)[0] + (cw / 48) * 1.5, at(x, y)[1]];
  const count = (sel) => ev(`document.querySelectorAll(${S(sel)}).length`);
  const label = (sel) => ev(`document.querySelector(${S(sel)})?.getAttribute('aria-label') ?? ''`);
  has('격자: 처음은 영역 하나', (await count('[data-area]')) === 1);
  // 영역을 줄이고 그 아래에 새로 그린다
  await b.drag(await ev(`(() => { const r = document.querySelector('[data-area] [data-handle]').getBoundingClientRect(); return [r.left + 14, r.top + 14]; })()`), edge(12, 4));
  has('격자: 영역 크기 줄이기', /48 × 4칸/.test(await label('[data-area]')), await label('[data-area]'));
  await b.drag(first(1, 5), edge(4, 10));
  await b.drag(first(5, 5), edge(12, 10));
  has('격자: 빈 곳을 끌어 영역 둘 더', (await count('[data-area]')) === 3 && (await ev(`[...document.querySelectorAll('[data-area]')].map((e) => /(\\d+ × \\d+)칸/.exec(e.getAttribute('aria-label'))[1]).join()`)) === '48 × 4,16 × 6,32 × 6', await ev(`[...document.querySelectorAll('[data-area]')].map((e) => e.getAttribute('aria-label')).join()`));
  await b.drag(at(3, 11), at(6, 8));
  has('격자: 겹치면 놓이지 않고 까닭을 보임', (await count('[data-area]')) === 3 && (await ev(`document.body.innerText.includes('여기에 놓을 수 없습니다')`)));
  await ev(`([...document.querySelectorAll('[role=radio]')].find((x) => x.offsetParent && x.textContent.trim() === '꾸밈').click(), true)`);
  await sleep(150);
  const palette = async (text) => { const p = await ev(`(() => { const e = [...document.querySelectorAll('[role=radio]')].find((x) => x.offsetParent && x.textContent.trim() === '꾸밈'); e?.click(); const b = document.querySelector('[data-palette="block-${text}"]'); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`); await sleep(120); return p; };
  await palette('slider');
  await b.drag(await palette('slider'), first(1, 1));
  await b.drag(await palette('accordion'), first(5, 5));
  await b.drag(await palette('empty'), first(1, 5));
  has('격자: 모듈 세 개를 끌어다 놓기', (await count('[data-item]')) === 3 && (await ev(`[...document.querySelectorAll('[data-item]')].map((e) => e.getAttribute('aria-label')).join()`)) === '슬라이더 모듈 — 48 × 4칸,빈 상자 모듈 — 16 × 3칸,아코디언 모듈 — 32 × 3칸', await ev(`[...document.querySelectorAll('[data-item]')].map((e) => e.getAttribute('aria-label')).join()`));
  await b.drag(at(3, 6), at(7, 9));
  has('격자: 다른 영역으로 옮기기', /영역/.test(await ev(`(() => { const i = [...document.querySelectorAll('[data-item]')].find((e) => /빈 상자/.test(e.ariaLabel)).getBoundingClientRect(); return i.left > ${at(4.4, 1)[0]} ? '영역' : i.left; })()`)));
  await ev(`(window.__t.click('되돌리기'), true)`);
  await sleep(120);
  has('격자: 되돌리기', await ev(`[...document.querySelectorAll('[data-item]')].find((e) => /빈 상자/.test(e.ariaLabel)).getBoundingClientRect().left < ${at(2, 1)[0]}`));
  await b.drag(await ev(`(() => { const r = [...document.querySelectorAll('[data-item]')].find((e) => /아코디언/.test(e.ariaLabel)).querySelector('[data-handle]').getBoundingClientRect(); return [r.left + 14, r.top + 14]; })()`), edge(10, 9));
  has('격자: 모듈 크기 — 가로 · 세로 함께', (await ev(`[...document.querySelectorAll('[data-item]')].find((e) => /아코디언/.test(e.ariaLabel)).ariaLabel`)) === '아코디언 모듈 — 24 × 5칸', await ev(`[...document.querySelectorAll('[data-item]')].map((e) => e.ariaLabel).join()`));
  await ev(`([...document.querySelectorAll('[data-item]')].find((e) => /아코디언/.test(e.ariaLabel)).focus(), true)`);
  await b.key('ArrowRight', 'ArrowRight', 39);
  has('격자: 화살표로 옮기기', await ev(`Math.abs([...document.querySelectorAll('[data-item]')].find((e) => /아코디언/.test(e.ariaLabel)).getBoundingClientRect().left - ${at(5, 1)[0] - cw / 24 + cw / 48}) < 3`));
  await saveShot('canvas');
  await part2();
  // 그린 자리 = 미리 보기 자리
  const drawn = await ev(`[...document.querySelectorAll('[data-item]')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round((r.left - ${cx}) / (${cw} / 48)) + 1, Math.round(r.width / (${cw} / 48)), Math.round((r.top - document.querySelector('[data-canvas]').getBoundingClientRect().top) / 36) + 1]; })`);
  await ev(`(window.__t.click('출력'), true)`);
  await waitFor(`!!document.querySelector('iframe[title="사이트 미리 보기"]') || [...document.querySelectorAll('[role=radio]')].some((e) => e.textContent.includes('미리 보기 (실제로'))`);
  await sleep(480);
  has('단계: 출력하면 결과 화면으로', await ev(`[...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.startsWith('3 ')).ariaSelected === 'true' && (!!document.querySelector('iframe')?.offsetParent || document.body.innerText.includes('생성 파일 · 넣을 경로'))`));
  if (!(await ev(`!!document.querySelector('iframe')`))) await ev(`window.__t.chip('미리 보기 (실제로 그려 보기)')`);
  await toScreen();
  await innerWait(`!!document.querySelector('main section')`);
  for (const [chip, width] of [['PC 1280', 1280], ['태블릿 768', 768], ['모바일 390', 390]]) {
    await ev(`window.__t.chip(${S(chip)})`);
    await sleep(700);
    has(`격자 ${chip}: 넘침 없음`, !(await inner(OVER)).length, await inner(OVER));
    const real = await inner(`(() => { const g = document.querySelector('main .grid').getBoundingClientRect(); const step = g.width / 48; return [...document.querySelectorAll('main :is(section, aside, header) > div')].filter((d) => d.parentElement.parentElement.classList.contains('grid') && d.parentElement.parentElement.parentElement.tagName === 'MAIN').map((d) => { const r = d.getBoundingClientRect(); return [Math.round((r.left - 8 - g.left) / step) + 1, Math.round((r.width + 16) / step), Math.round(r.top)]; }); })()`);
    if (width >= 768) has(`격자 ${chip}: 그린 자리와 미리 보기 자리가 같음`, S(real.map((r) => r.slice(0, 2))) === S(drawn.map((r) => r.slice(0, 2))), { real, drawn });
    else has(`격자 ${chip}: 한 줄로 쌓임`, real.every((r, i) => r[1] >= 47 && (!i || r[2] > real[i - 1][2])), real);
    if (width === 1280) await saveShot('grid-1280');
    // 가이드 라인 — 켜면 실제 자리와 같은 선, 끄면 없어짐
    await ev(`window.__t.click('가이드 라인 켜기')`);
    await innerWait(`document.querySelectorAll('[data-guide-kind=item]').length === ${drawn.length}`);
    await sleep(100);
    const guide = await inner(`(() => { const k = (x) => [...document.querySelectorAll('[data-guide-kind=' + x + ']')]; const near = (a, b) => { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); return Math.abs(p.left - q.left) < 2 && Math.abs(p.top - q.top) < 2 && Math.abs(p.width - q.width) < 2; }; const g = document.querySelector('main div.grid'); return { col: k('col').length, area: k('area').length === g.children.length && k('area').every((x, i) => near(x, g.children[i])), item: near(k('item')[0], g.children[0].children[0]), frame: k('frame').map((x) => x.textContent).join(), through: !document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('[data-guide]') }; })()`);
    has(`가이드 라인 ${chip}: 자리가 맞고 누르기를 막지 않음`, guide.area && guide.item && guide.through && /헤더/.test(guide.frame) && guide.col === (width >= 768 ? 6 : 0), guide);
    if (width === 1280) await saveShot('guide-1280');
    has(`가이드 라인 ${chip}: 넘침 없음`, !(await inner(OVER)).length);
    // 실제 크기 — 이름표의 px 가 요소와 같고, 10px 눈금은 따로 켠다
    const sized = await inner(`(() => { const t = document.querySelector('[data-guide-kind=item]').textContent; const r = document.querySelector('main div.grid').children[0].children[0].getBoundingClientRect(); return { t, want: Math.round(r.width) + ' × ' + Math.round(r.height) + 'px', ruler: document.querySelectorAll('[data-guide-kind=ruler]').length }; })()`);
    has(`가이드 라인 ${chip}: 실제 px 크기`, sized.t.includes(sized.want) && !sized.ruler, sized);
    await ev(`window.__t.click('10px 눈금 켜기')`);
    await innerWait(`document.querySelectorAll('[data-guide-kind=ruler]').length === 1`);
    if (width === 1280) await saveShot('ruler-1280');
    await ev(`window.__t.click('10px 눈금 끄기')`);
    await ev(`window.__t.click('가이드 라인 끄기')`);
    await sleep(150);
    has(`가이드 라인 ${chip}: 끄면 없어짐`, !(await inner(`!!document.querySelector('[data-guide]')`)));
  }

  }
  }

  // 칸 너비 · API 도움말 · 정렬 옵션
  if (part === 'panes') {
    await ev(`(window.__t.click('다음 단계'), true)`);
    await sleep(600);
    const W = () => ev(`(() => { const g = document.querySelector('[data-resize=left]').parentElement; const k = [...g.children].map((e) => Math.round(e.getBoundingClientRect().width)); return { left: k[0], mid: k[2], right: k[4], over: document.documentElement.scrollWidth - innerWidth }; })()`);
    const pull = async (side, dx) => { const p = await ev(`(() => { const r = document.querySelector('[data-resize=${side}]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); await b.drag(p, [p[0] + dx, p[1]], 5); await sleep(150); };
    const reset = `[...document.querySelectorAll('button')].find((x) => x.offsetParent && x.textContent.trim() === '칸 너비 초기화')`;
    await b.size(1440, 1000);
    await sleep(250);
    const w0 = await W();
    has('칸 너비: 처음', w0.left === 180 && w0.right === 300 && (await ev(`${reset}.disabled || ${reset}.ariaDisabled === 'true'`)), w0);
    await pull('left', 60);
    await pull('right', -120);
    const w1 = await W();
    has('칸 너비: 끌면 그만큼 넓어지고 격자가 줄어듦', Math.abs(w1.left - 240) < 3 && Math.abs(w1.right - 420) < 3 && Math.abs(w0.mid - w1.mid - 180) < 5 && w1.over <= 0, w1);
    await pull('left', -900);
    await pull('right', -1200);
    const w2 = await W();
    has('칸 너비: 끝까지 끌어도 한도 안 · 격자가 남음', w2.left === 140 && w2.right <= 640 && w2.mid > 300 && w2.over <= 0, w2);
    await b.size(1024, 900);
    await sleep(250);
    const w3 = await W();
    has('칸 너비: 창이 좁아져도 격자가 남고 넘치지 않음', w3.mid > 220 && w3.over <= 0, w3);
    await b.size(1440, 1000);
    await sleep(250);
    await ev(`(() => { const e = document.querySelector('[data-resize=left]'); e.focus(); e.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); return true; })()`);
    await sleep(150);
    has('칸 너비: 화살표로도', (await W()).left === 156, await W());
    has('칸 너비: 저장됨', await ev(`Object.keys(localStorage).some((k) => k.includes('module:panes'))`));
    const before = await ev(`document.querySelectorAll('[data-item]').length`);
    await ev(`(${reset}.click(), true)`);
    await sleep(200);
    const w4 = await W();
    has('칸 너비 초기화: 너비만 처음으로, 모듈은 그대로', w4.left === 180 && w4.right === 300 && (await ev(`document.querySelectorAll('[data-item]').length`)) === before, w4);

    await ev(`(document.querySelector('[data-palette]').focus(), document.activeElement.click(), true)`);
    await waitFor(`!!document.querySelector('[data-search-fields]')`);
    const help = `[...document.querySelectorAll('[aria-label^="API 설명"]')].find((x) => x.offsetParent)`;
    const line = await ev(`(() => { const h = ${help}; const r = h.getBoundingClientRect(); const s = [...h.parentElement.querySelectorAll('[role=combobox]')][0].getBoundingClientRect(); return { right: r.left >= s.right - 1, top: Math.abs(r.top - s.top), h: r.height }; })()`);
    // 안쪽 여백 — 5px 단위로 고르기 · 직접 입력 · 100px 까지
    const PAD = `document.querySelector('[aria-label="안쪽 여백 직접 입력 (px)"]')`;
    const padType = async (x) => { await ev(`(() => { const i = ${PAD}; i.closest('details').open = true; i.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '${x}'); i.dispatchEvent(new Event('input', { bubbles: true })); i.blur(); return true; })()`); await sleep(150); };
    const padNow = () => ev(`(() => { const i = ${PAD}; return i.value + '|' + i.closest('details').querySelector('select').selectedOptions[0].text; })()`);
    const pads = [];
    for (const x of ['15', '13', '500', '0']) { await padType(x); pads.push(await padNow()); }
    has('여백: 직접 입력이 고르기와 맞음', pads.join() === '15|15px,13|직접 입력,100|직접 입력,0|없음', pads);
    has('도움말: 드롭다운 오른쪽에 나란히', line.right && line.top < 3 && line.h === 32, line);
    for (const [w, h] of [[1440, 1000], [390, 844]]) {
      await b.size(w, h);
      await sleep(300);
      if (w === 390) { await ev(`(() => { const m = document.querySelector('[data-item]'); m.focus(); m.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`); await sleep(700); }
      await ev(`(${help}.click(), true)`);
      await waitFor(`!!document.querySelector('[data-try-values]')`);
      await sleep(300);
      const s = await ev(`(() => { const t = document.querySelector('[data-try-values]'); const r = t.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + 20); return { text: t.innerText, top: t.contains(e), over: document.documentElement.scrollWidth - innerWidth, rows: t.children.length }; })()`);
      has(`도움말 ${w}: 맨 위에 보이고 검색어 · 고를 값 · 범위가 있음`, s.top && s.over <= 0 && s.rows >= 5 && /무선 키보드/.test(s.text) && /주변기기/.test(s.text) && /289000/.test(s.text), s);
      if (shotDir) { mkdirSync(shotDir, { recursive: true }); writeFileSync(join(shotDir, `help-${w}.png`), await b.shot()); }
      await ev(`([...document.querySelectorAll('button')].filter((x) => x.offsetParent && x.textContent.trim() === '닫기').at(-1).click(), true)`);
      await sleep(400);
      has(`도움말 ${w}: 닫힘`, !(await ev(`!!document.querySelector('[data-try-values]')`)));
    }
    await b.size(1440, 1000);
    await sleep(300);
    const opts = () => ev(`[...document.querySelectorAll('[aria-label="정렬 옵션"] [role=checkbox]')].map((x) => x.ariaChecked).join()`);
    const all = await opts();
    has('정렬 옵션: 필터와 같은 목록에', (await ev(`!!document.querySelector('[data-search-fields] [data-sort-field]')`)) && all === 'true,true,true', all);
    await ev(`(document.querySelector('[aria-label="정렬 옵션"] [role=checkbox]').click(), true)`);
    await sleep(150);
    has('정렬 옵션: 하나 빼기', (await opts()) === 'false,true,true', await opts());
    await ev(`(document.querySelector('[aria-label="정렬 놓기"]').click(), true)`);
    await sleep(150);
    has('정렬 옵션: 정렬을 끄면 옵션도 사라짐', (await opts()) === '');
    has('정렬: 켜고 끄는 곳이 하나', !(await ev(`!!document.querySelector('[aria-label="정렬 선택 상자"]')`)));
  }

  /* ───── M3 화면형 · 흐름형 모듈 — 예시 사이트를 실제로 써 본다 ───── */
  /* ───── 편집 화면 — 기능 넣고 빼기 · 지우기 · 밀어내기 · 창 · 제목 · 미리 보기 높이 ───── */
  // 휴대폰 — 손가락으로 모듈을 넣고, 설정 · 안내가 화면 안에 보이는지
  if (part === 'touch') {
    await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    const tap = async (sel) => {
      const p = await ev(`(() => { const e = ${sel}; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] });
      await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(900);
    };
    /** click 에 pointerType 이 없는 브라우저(Safari)처럼 누른다 */
    const tapPlain = async (sel) => {
      await ev(`(() => { const e = ${sel}; const o = { bubbles: true, pointerType: 'touch', button: 0 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); e.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return true; })()`);
      await sleep(900);
    };
    const nth = (i) => `document.querySelectorAll('[data-palette]')[${i}]`;
    const SHEET = `document.querySelector('[aria-label="고른 모듈 · 영역 설정"]')`;
    const state = () => ev(`(() => { const s = ${SHEET}; const r = s?.getBoundingClientRect(); const p = document.querySelector('[data-canvas] [aria-pressed=true]'); const q = p?.getBoundingClientRect(); const hit = q && document.elementFromPoint(q.x + q.width / 2, Math.min(q.bottom, r.top) - 6); return { items: document.querySelectorAll('[data-item]').length, sheet: !!s && getComputedStyle(s).visibility === 'visible' && r.top > 0 && r.top < innerHeight && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1, text: s?.innerText.slice(0, 20), seen: !!hit && (p === hit || p.contains(hit) || !!hit.closest('[data-item]')), over: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
    const close = async () => { await ev(`(${SHEET}.querySelector('button').click(), true)`); await sleep(600); };
    await ev(`(window.__t.click('다음 단계'), true)`);
    await sleep(600);
    for (const w of [390, 768]) {
      await b.size(w, 844);
      await sleep(250);
      const was = (await state()).items;
      await tap(nth(1));
      const one = await state();
      has(`손가락 ${w}: 누르면 들어가고 설정이 화면 안에`, one.items === was + 1 && one.sheet && one.seen && one.over <= 0, one);
      if (shotDir) { mkdirSync(shotDir, { recursive: true }); writeFileSync(join(shotDir, `touch-${w}.png`), await b.shot()); }
      await close();
      has(`손가락 ${w}: 닫으면 설정이 사라짐`, !(await state()).sheet);
      await tapPlain(nth(2));
      const two = await state();
      has(`손가락 ${w}: click 에 종류가 없는 브라우저(Safari)에서도 하나만 들어감`, two.items === was + 2 && two.sheet, two);
      await close();
      await tap(`document.querySelector('[data-item]')`);
      const again = await state();
      has(`손가락 ${w}: 격자의 모듈을 눌러도 설정이 열림`, again.items === was + 2 && again.sheet && again.seen, again);
      await close();
      // 격자를 손가락으로 넘기는 것은 누른 것이 아니다
      const p = await ev(`(() => { const e = document.querySelector('[data-item]'); e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] });
      for (let i = 1; i <= 6; i++) await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p[0], y: p[1] - i * 15 }] });
      await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(600);
      has(`손가락 ${w}: 넘기기만 하면 설정이 열리지 않음`, !(await state()).sheet);
      await ev(`(window.__t.click('레이아웃 초기화'), true)`);
      await sleep(200);
      await tap(nth(1));
      const note = await ev(`(() => { const e = [...document.querySelectorAll('[role=status]')].find((x) => /먼저 영역을/.test(x.innerText)); const r = e?.getBoundingClientRect(); return { text: !!e, in: !!r && r.top >= 0 && r.bottom <= innerHeight }; })()`);
      has(`손가락 ${w}: 영역이 없으면 이유가 화면 안에`, note.text && note.in, note);
      await ev(`(window.__t.click('+ 영역 추가'), true)`);
      await sleep(200);
      has(`손가락 ${w}: 영역을 만들면 안내가 사라짐`, !(await ev(`[...document.querySelectorAll('[role=status]')].some((x) => /먼저 영역을/.test(x.innerText))`)));
    }
    await b.size(1440, 1000);
    await sleep(250);
    has('넓은 화면: 아래 창 없이 옆에 설정', !(await ev(`!!${SHEET}`)));
  }

  if (part === 'edit') {
    const count = (sel) => ev(`document.querySelectorAll(${S(sel)}).length`);
    const items = () => ev(`[...document.querySelectorAll('[data-item]')].map((e) => e.ariaLabel).join()`);
    const group = (t) => ev(`([...document.querySelectorAll('[role=radio]')].find((x) => x.offsetParent && x.textContent.trim() === '${t}').click(), true)`);
    const put = async (g, key) => { await group(g); await sleep(120); await ev(`(document.querySelector('[data-palette="${key}"]').focus(), document.activeElement.click(), true)`); await sleep(250); };
    const type = async (name, value, sel = `[aria-label="${name}"]`) => { await ev(`(() => { const i = document.querySelector(${S(sel)}); i.focus(); Object.getOwnPropertyDescriptor(i.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(i, ${S(String(value))}); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`); await ev(`(document.activeElement.blur(), true)`); await sleep(120); };
    const check = async (label, sel = `[aria-label="${label}"]`) => { await ev(`(document.querySelector(${S(sel)}).click(), true)`); await sleep(120); };
    const feature = async (t) => { await ev(`([...document.querySelectorAll('[aria-label="붙일 기능"] [role=checkbox]')].find((x) => x.textContent.trim() === '${t}').click(), true)`); await sleep(150); };
    const isOn = (t) => ev(`[...document.querySelectorAll('[aria-label="붙일 기능"] [role=checkbox]')].find((x) => x.textContent.trim() === '${t}').ariaChecked === 'true'`);
    const radio = async (field, t) => { await ev(`([...document.querySelectorAll('[role=radio]')].filter((x) => x.offsetParent && x.textContent.trim() === '${t}').find((x) => { for (let p = x.parentElement; p; p = p.parentElement) if (p.firstElementChild?.textContent === '${field}') return true; return false; }).click(), true)`); await sleep(120); };
    const rects = () => ev(`[...document.querySelectorAll('[data-item]')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); })`);
    const hits = (l) => l.some((a, i) => l.some((c, j) => i < j && a[0] < c[2] - 1 && c[0] < a[2] - 1 && a[1] < c[3] - 1 && c[1] < a[3] - 1));
    const show = async (view) => { await pane(1); await ev(`window.__t.click('출력')`); await sleep(700); if (!(await ev(`!!document.querySelector('iframe')?.offsetParent`))) await ev(`window.__t.chip('미리 보기 (실제로 그려 보기)')`); await waitFor(`!!document.querySelector('iframe[title="사이트 미리 보기"]')`); await ev(`window.__t.chip(${S(view)})`); await innerWait(`!!document.querySelector('main')`); await inner(TOOLS); await sleep(500); };
    await pane(1);
    /* 기능 넣고 빼기 */
    await put('목록 · 내용', 'list');
    has('기능: 켤 수 있는 것과 이유', (await count('[aria-label="붙일 기능"] [role=checkbox]')) === 5);
    has('기능: 요청 값마다 설명', await ev(`[...document.querySelectorAll('[data-search-fields] li')].length > 0 && [...document.querySelectorAll('[data-search-fields] li span.font-mono')].every((e) => e.textContent.trim())`));
    const usable = await ev(`[...document.querySelectorAll('[aria-label="붙일 기능"] [role=checkbox]')].filter((x) => x.ariaDisabled !== 'true' && !x.disabled).map((x) => x.textContent.trim())`);
    has('기능: 둘 이상 고를 수 있고 나머지는 이유가 있음', usable.length >= 2 && (await ev(`[...document.querySelectorAll('[aria-label="붙일 기능"]')][0].parentElement.querySelectorAll('ul li').length`)) === 5 - usable.length, usable);
    const was = {};
    for (const f of usable) { was[f] = await isOn(f); await feature(f); has(`기능: ${f} 누르면 바뀜`, (await isOn(f)) !== was[f]); await feature(f); has(`기능: ${f} 다시 누르면 되돌아옴`, (await isOn(f)) === was[f]); }
    await saveShot('features');
    for (const f of usable) if (await isOn(f)) await feature(f);
    await show('화면 높이 (스크롤)');
    await innerWait(`document.querySelectorAll('main table tbody tr, main ul > li').length > 0`);
    has('기능: 모두 빼면 검색 · 정렬 · 페이지 번호가 없음', await inner(`!document.querySelector('main form, main select, main nav, main input[type=text]')`), await inner(`document.querySelector('main').innerText.slice(0, 200)`));
    await pane(1);
    for (const f of usable) if (was[f] && !(await isOn(f))) await feature(f);
    await show('화면 높이 (스크롤)');
    await innerWait(`document.querySelectorAll('main table tbody tr, main ul > li').length > 0`);
    has('기능: 다시 넣으면 나옴', await inner(`!!document.querySelector('main form, main select')`));
    await pane(1);
    /* × 로 지우기 */
    await put('꾸밈', 'block-heading');
    await put('꾸밈', 'block-notice');
    has('지우기: 모듈마다 × 버튼', (await count('[data-remove]')) === 3 && (await count('[data-item]')) === 3, await items());
    const spot = await ev(`(() => { const e = [...document.querySelectorAll('[data-item]')].find((x) => /안내 상자/.test(x.ariaLabel)); const q = document.querySelector('[data-remove="' + e.dataset.item + '"]').getBoundingClientRect(), h = e.querySelector('[data-handle]').getBoundingClientRect(), r = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, in: q.left >= r.left && q.right <= r.right + 1 && q.top >= r.top - 1 && q.bottom <= r.bottom + 1, clear: q.right <= h.left + 1 || q.bottom <= h.top + 1, top: document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)?.closest('[data-remove]') !== null }; })()`);
    has('지우기: 상자 안에 있고 크기 손잡이와 겹치지 않음', spot.in && spot.clear && spot.top, spot);
    await b.drag([spot.x, spot.y], [spot.x, spot.y]);
    await sleep(150);
    has('지우기: × 를 누르면 그것만 없어짐', !/안내 상자/.test(await items()) && (await count('[data-item]')) === 2, await items());
    await ev(`(window.__t.click('되돌리기'), true)`);
    await sleep(150);
    has('지우기: 되돌리기', /안내 상자/.test(await items()));
    /* 밀어내기 */
    await ev(`([...document.querySelectorAll('[data-item]')].find((e) => /안내 상자/.test(e.ariaLabel)).focus(), true)`);
    await b.key('Enter', 'Enter', 13);
    await sleep(120);
    const old = await rects();
    await type('시작 줄', 1);
    has('밀기: 숫자로 겹치게 적으면 밀려나고 오류가 없음', !hits(await rects()) && S(await rects()) !== S(old) && !(await ev(`/밀어낼 자리가/.test(document.body.innerText)`)), await rects());
    has('밀기: 적은 자리에 놓임', await ev(`(() => { const e = [...document.querySelectorAll('[data-item]')].find((x) => /안내 상자/.test(x.ariaLabel)).getBoundingClientRect(); return Math.abs(e.top - document.querySelector('[data-area]').getBoundingClientRect().top) < 4; })()`));
    const mid = await ev(`(() => { const f = (re) => { const r = [...document.querySelectorAll('[data-item]')].find((x) => re.test(x.ariaLabel)).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }; return { from: f(/안내 상자/), to: f(/목록 세트/) }; })()`);
    await b.drag(mid.from, mid.to);
    await sleep(150);
    has('밀기: 끌어서 겹치면 밀려남', !hits(await rects()) && (await count('[data-item]')) === 3, await rects());
    await type('높이', 30);
    has('밀기: 크게 하면 영역이 늘어남', !hits(await rects()) && /— 48 × 30칸/.test(await items()), await items());
    await saveShot('push');
    await ev(`(window.__t.click('되돌리기'), true)`);
    await sleep(120);
    /* 제목 크기 · 툴팁 */
    await ev(`([...document.querySelectorAll('[data-item]')].find((e) => /제목/.test(e.ariaLabel)).focus(), true)`);
    await b.key('Enter', 'Enter', 13);
    await sleep(120);
    await radio('글자 크기', '아주 크게');
    await check('제목 옆 툴팁');
    await type('툴팁 설명', '이번 주에 많이 찾은 상품을 하루에 한 번 모읍니다. 재고가 없는 상품은 빼고 보입니다.');
    await saveShot('heading');
    /* 창 */
    await put('팝업', 'popup');
    await radio('뜨는 위치', '오른쪽 아래');
    await check('창 밖을 누르면 닫기');
    await show('화면 높이 (스크롤)');
    for (const [chip, width] of [['PC 1280', 1280], ['태블릿 768', 768], ['모바일 390', 390]]) {
      await ev(`window.__t.chip(${S(chip)})`);
      await sleep(400);
      if (width === 1280) {
        const d = await inner(`(() => { const r = document.querySelector('[role=dialog]').getBoundingClientRect(); return { r: innerWidth - r.right, b: innerHeight - r.bottom, l: r.left, t: r.top }; })()`);
        has('창: 오른쪽 아래에 뜸', d.r > 0 && d.r < 80 && d.b > 0 && d.b < 80 && d.l > 400 && d.t > 100, d);
        await saveShot('popup-place');
        await inner(`(document.querySelector('[role=dialog] h2').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })), true)`);
        await sleep(100);
        has('창: 안을 누르면 그대로', await inner(`!!document.querySelector('[role=dialog]')`));
        await inner(`(document.querySelector('[role=dialog]').parentElement.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })), true)`);
        await sleep(100);
        has('창: 밖을 누르면 닫힘', await inner(`!document.querySelector('[role=dialog]')`));
      }
      // 모바일은 기준 글자(rem)가 화면 너비를 따라 조금 바뀐다
      const px = await inner(`Math.round(parseFloat(getComputedStyle(document.querySelector('main h2 b')).fontSize) / parseFloat(getComputedStyle(document.documentElement).fontSize) * 16)`);
      has(`제목 ${chip}: 글자 크기`, px === (width >= 768 ? 42 : 26), px);
      await inner(`([...document.querySelectorAll('main button')].find((x) => /tooltip/.test(x.textContent)).click(), true)`);
      await sleep(400);
      const tip = await inner(`(() => { const p = [...document.querySelectorAll('main p')].find((x) => /하루에 한 번/.test(x.textContent)); const r = p.getBoundingClientRect(); return { seen: getComputedStyle(p).visibility === 'visible', l: r.left, r: innerWidth - r.right }; })()`);
      has(`제목 ${chip}: 툴팁이 화면 안에`, tip.seen && tip.l >= 0 && tip.r >= 0, tip);
      has(`제목 ${chip}: 넘침 없음`, !(await inner(OVER)).length && (await inner(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`)), await inner(OVER));
      if (width !== 768) await saveShot(`tooltip-${width}`);
      await inner(`([...document.querySelectorAll('main button')].find((x) => /tooltip/.test(x.textContent)).click(), true)`);
    }
    /* 미리 보기 높이 */
    await pane(1);
    await type('격자 줄 수', 48);
    await show('전체 높이');
    const size = async () => ({ frame: await ev(`document.querySelector('iframe[title="사이트 미리 보기"]').offsetHeight`), grid: await inner(`document.querySelector('main h1 + .grid').offsetHeight`), scroll: await inner(`document.documentElement.scrollHeight - innerHeight`), total: await ev(`Number(document.querySelector('[data-total]').dataset.total)`) });
    for (const [chip, width] of [['PC 1280', 1280], ['모바일 390', 390]]) {
      await ev(`window.__t.chip(${S(chip)})`);
      await sleep(700);
      const z = await size();
      has(`전체 높이 ${chip}: 안쪽 스크롤 없이 끝까지`, z.scroll <= 0 && Math.abs(z.frame - z.total) <= 1, z);
      if (width === 1280) has('전체 높이: 격자 줄 수만큼', z.grid === 48 * 64 + 47 * 16 && z.frame > z.grid, z);
      else has('전체 높이: 모바일은 내용대로', z.grid < 48 * 64, z);
      const again2 = await size();
      await sleep(300);
      has(`전체 높이 ${chip}: 높이가 흔들리지 않음`, (await size()).frame === again2.frame);
      has(`전체 높이 ${chip}: 창은 첫 화면 안에`, await inner(`(() => { const d = document.querySelector('[role=dialog]'); return !d || d.getBoundingClientRect().bottom <= 720; })()`));
    }
    await ev(`window.__t.chip('PC 1280')`);
    await saveShot('full-height');
    await pane(1);
    await ev(`(window.__t.click('자동'), true)`);
    await show('전체 높이');
    const auto = await size();
    has('전체 높이: 자동은 내용대로', auto.scroll <= 0 && auto.grid < 48 * 64, auto);
    has('편집: 화면 오류 없음', !b.errors.length, b.errors.slice(0, 2));
  }

  if (!['base', 'strip', 'float', 'edit'].includes(part)) {
    const text = (sel = 'main') => inner(`document.querySelector(${S(sel)})?.innerText ?? ''`);
    const press = (t) => inner(`window.__t.click(${S(t)})`);
    const h1 = (t) => innerWait(`document.querySelector('h1')?.textContent === ${S(t)}`);
    const type = (sel, value) => inner(`(() => { const i = document.querySelector(${S(sel)}); Object.getOwnPropertyDescriptor(i.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(i, ${S(value)}); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    const widths = async (name, urls) => {
      for (const [chip, width] of [['PC 1280', 1280], ['태블릿 768', 768], ['모바일 390', 390]]) {
        await ev(`window.__t.chip(${S(chip)})`);
        for (const url of urls) {
          await go(url);
          await sleep(350);
          has(`${name} ${chip} ${url}: 가로 넘침 없음`, !(await inner(OVER)).length, await inner(OVER));
        }
        // 미리 보기에 없는 너비 — 창 틀의 너비를 직접 바꿔 본다
        if (width !== 390) {
          const other = width === 1280 ? 1024 : 320;
          await ev(`(document.querySelector('iframe[title="사이트 미리 보기"]').style.width = '${other}px', true)`);
          for (const url of urls) {
            await go(url);
            await sleep(350);
            has(`${name} ${other} ${url}: 가로 넘침 없음`, (await inner('window.innerWidth')) === other && !(await inner(OVER)).length, await inner(OVER));
          }
        }
        if (width !== 768) { await go(urls[0]); await sleep(300); await saveShot(`${name}-${width}`); }
      }
    };
    /* 회사 소개 */
    if (part === 'company') {
    await open('회사 소개');
    await inner(TOOLS);
    await innerWait(`!!document.querySelector('[role=dialog]')`);
    has('공지 팝업: 들어오면 뜸', /연말 고객센터 안내/.test(await text('[role=dialog]')));
    await saveShot('company-popup');
    await press('오늘 하루 보지 않기');
    await innerWait(`!document.querySelector('[role=dialog]')`);
    has('공지 팝업: 오늘 하루 보지 않기를 기억', await inner(`localStorage.getItem('popup-hidden-home-popup') === new Date().toDateString()`));
    await innerWait(`document.querySelectorAll('main ul li a').length === 4`);
    has('비주얼 슬라이드: 자동으로 넘기는 중에는 멈춤 버튼', (await inner(`window.__t.btn('멈춤').length + window.__t.btn('재생').length`)) === 1);
    const slide = () => inner(`document.querySelector('[aria-roledescription] [role=img]').getAttribute('aria-label')`);
    if (await inner(`window.__t.btn('멈춤').length`)) await press('멈춤');
    await sleep(500);
    const before = await slide();
    await sleep(5600);
    has('비주얼 슬라이드: 멈추면 넘어가지 않음', (await slide()) === before, `${before} → ${await slide()}`);
    await inner(`(document.querySelector('[aria-label="다음 슬라이드"]').click(), true)`);
    await sleep(600);
    has('비주얼 슬라이드: 다음 버튼', (await slide()) !== before, `${before} → ${await slide()}`);
    await inner(`([...document.querySelectorAll('main .Accordion .Top')].find((e) => /방문 상담/.test(e.textContent)).click(), true)`);
    await sleep(500);
    has('자주 묻는 질문: 누르면 펼침', /예약하시면 가능합니다/.test(await text()));
    await inner(`(document.querySelector('main ul li a').click(), true)`);
    await h1('공지사항 상세');
    await innerWait(`/12월 31일 주문은/.test(document.querySelector('main').innerText)`);
    await press('목록으로');
    await h1('공지사항');
    await innerWait(`document.querySelectorAll('main tbody tr').length === 10`);
    has('목록 세트: 페이지 번호', /1[\s\S]*2[\s\S]*3/.test(await text('main nav, main [aria-label*="페이지"]')) || (await inner(`window.__t.btn('2').length`)) > 0);
    await press('2');
    await sleep(400);
    has('목록 세트: 2쪽으로', (await inner(`document.querySelectorAll('main tbody tr').length`)) === 10);
    await inner(`(document.querySelector('main tbody tr button, main tbody tr a, main tbody tr').click(), true)`);
    await h1('공지사항 상세');
    await go('/support');
    await innerWait(`/배송은 얼마나/.test(document.querySelector('main').innerText)`);
    has('자주 묻는 질문: API 의 분류 탭', /전체[\s\S]*배송[\s\S]*반품/.test(await text()), await text());
    await widths('company', ['/', '/support', '/notices', '/notices/12', '/about']);
    }
    /* 게시판 */
    if (part === 'board') {
    await open('게시판');
    await inner(TOOLS);
    await go('/notices');
    await innerWait(`document.querySelectorAll('main tbody tr').length === 10`);
    await press('등록');
    await h1('공지사항 등록');
    await inner(`(document.querySelector('main form button[type=submit], main button[type=submit]').click(), true)`);
    await sleep(300);
    has('등록 폼: 비우고 저장하면 옮기지 않음', (await text('h1')) === '공지사항 등록');
    await type('main input[type=text], main input:not([type])', '새 공지');
    await inner(`(() => { const t = document.querySelector('main textarea') ?? document.querySelectorAll('main input')[1]; t.id ||= 'body-x'; return true; })()`);
    await type(await inner(`'#' + CSS.escape((document.querySelector('main textarea') ?? document.querySelectorAll('main input')[1]).id)`), '내용입니다');
    await inner(`(document.querySelector('main button[type=submit]').click(), true)`);
    await h1('공지사항');
    has('등록 폼: 저장하면 목록으로', true);
    await go('/notices/12');
    await innerWait(`window.__t.btn('수정').length > 0`);
    await press('수정');
    await h1('공지사항 수정');
    await innerWait(`[...document.querySelectorAll('main input, main textarea')].some((i) => i.value === '연말 배송 안내')`);
    await inner(`(document.querySelector('main button[type=submit]').click(), true)`);
    await h1('공지사항 상세');
    has('수정 폼: 지금 값을 채우고, 저장하면 상세로', true);
    await innerWait(`window.__t.btn('삭제').length > 0`);
    await press('삭제');
    await sleep(400);
    await inner(`(window.__t.btn('삭제').pop().click(), true)`);
    await h1('공지사항');
    await innerWait(`document.querySelectorAll('main tbody tr').length > 0`);
    await sleep(400);
    has('삭제: 목록에서 빠짐', !(await inner(`[...document.querySelectorAll('main tbody tr td:first-child')].some((t) => t.textContent.trim() === '12')`)));
    await go('/login');
    await type('main input[type=text], main input:not([type])', 'tester');
    await type('main input[type=password]', 'example-1234');
    await inner(`(document.querySelector('main button[type=submit]').click(), true)`);
    await h1('홈');
    has('로그인: 성공하면 홈으로', true);
    await widths('board', ['/notices', '/', '/notices/new', '/notices/12', '/notices/12/edit', '/login']);
    }
    /* 시설 찾기 — 조건 칩 · 내용 탭 · 후기 · 단계 입력 · 내 정보 */
    if (part === 'facility') {
      await open('시설 찾기');
      await inner(TOOLS);
      await go('/facilities');
      await innerWait(`window.__t.btn('서울').length > 0`);
      has('조건 칩: 고르기 전에는 결과 없음 · 뒤 조건은 기다림', /지역을 고르면/.test(await text()) && /지역을 먼저/.test(await text()) && !(await inner(`!!document.querySelector('main table')`)), await text());
      await press('서울');
      await innerWait(`document.querySelectorAll('main tbody tr').length > 0 && window.__t.btn('수영').length > 0`);
      await press('수영');
      await press('주차');
      await press('샤워실');
      await sleep(400);
      has('조건 칩: 고른 조건 줄 · 여러 개', (await inner(`document.querySelectorAll('[aria-label="고른 조건"] li').length`)) === 4);
      await press('부산');
      await sleep(500);
      has('조건 칩: 앞 조건을 바꾸면 기댄 것만 비움', /부산[\s\S]*주차[\s\S]*샤워실/.test(await text('[aria-label="고른 조건"]')) && !/수영/.test(await text('[aria-label="고른 조건"]')), await text('[aria-label="고른 조건"]'));
      const bar = `document.querySelector('[aria-label="미리 보기 주소"]').value`;
      has('조건 칩: 고른 조건이 주소에', /regionCode=BUSAN&options=PARKING&options=SHOWER$/.test(await ev(bar)), await ev(bar));
      await go('/');
      await go('/facilities?regionCode=SEOUL&serviceCode=YOGA&options=NONE&options=KIDS&options=KIDS', '/facilities?regionCode=SEOUL&serviceCode=YOGA&options=KIDS');
      await innerWait(`document.querySelectorAll('main tbody tr').length > 0`);
      has('조건 칩: 주소로 열면 글자까지 되살리고 없는 값은 뺌', /서울[\s\S]*요가[\s\S]*유아 공간/.test(await text('[aria-label="고른 조건"]')) && (await inner(`document.querySelectorAll('[aria-label="고른 조건"] li').length`)) === 3, await text('[aria-label="고른 조건"]'));
      const picks = `[...document.querySelectorAll('[aria-label="고른 조건"] li')].map((x) => x.textContent.replace('✕', '').trim()).join()`;
      await go('/facilities?regionCode=BUSAN&regionCode=SEOUL');
      await innerWait(`${picks} === '부산'`);
      has('조건 칩: 같은 페이지에서 주소만 바뀌어도 따라감 · 하나만 고르는 조건은 첫 값만', true);
      await go('/facilities?serviceCode=YOGA');
      await innerWait(`/지역을 고르면/.test(document.querySelector('main').innerText)`);
      has('조건 칩: 앞 조건 없는 주소에서 멈추지 않음', (await inner(picks)) === '' && !/불러오는 중/.test(await text()), await text());
      await go('/facilities?regionCode=SEOUL&options=KIDS');
      await innerWait(`${picks} === '서울,유아 공간'`);
      await press('전체 지우기');
      await sleep(200);
      has('조건 칩: 전체 지우기', /지역을 고르면/.test(await text()));
      await press('서울');
      await innerWait(`document.querySelectorAll('main tbody tr').length > 0`);
      await inner(`(document.querySelector('main tbody tr button, main tbody tr a, main tbody tr').click(), true)`);
      await h1('시설 상세');
      await innerWait(`/25m 레인/.test(document.querySelector('main').innerText)`);
      has('내용 탭: 처음은 첫 탭만', !/물이 깨끗해요/.test(await text()));
      const tab = (t) => inner(`([...document.querySelectorAll('main button, main [role=tab]')].find((e) => e.textContent.trim() === ${S(t)}).click(), true)`);
      await tab('후기');
      await innerWait(`/물이 깨끗해요/.test(document.querySelector('main').innerText)`);
      has('후기: 다섯 개씩 · 내 글에만 지우기', (await inner(`document.querySelectorAll('main ul.divide-y > li').length`)) === 5 && (await inner(`window.__t.btn('지우기').length`)) >= 1, await inner(`[document.querySelectorAll('main ul.divide-y > li').length, window.__t.btn('지우기').length]`));
      await press('지우기');
      await innerWait(`!!document.querySelector('[role=alertdialog]')`);
      const n = await inner(`window.__t.btn('지우기').length`);
      await inner(`([...document.querySelectorAll('[role=alertdialog] button')].find((e) => e.textContent.trim() === '지우기').click(), true)`);
      await innerWait(`!document.querySelector('[role=alertdialog]')`);
      has('후기: 지우면 창이 닫힘', n > 0);
      await tab('시설 안내');
      await innerWait(`window.__t.btn('신청하기').length > 0`);
      await press('신청하기');
      await h1('이용 신청');
      const next = () => inner(`(document.querySelector('main form button[type=submit]').click(), true)`);
      await next();
      await sleep(200);
      has('단계 입력: 비우면 넘어가지 않음', /1 \/ 2/.test(await text()) && (await inner(`document.querySelectorAll('main [role=alert]').length`)) > 0, await text());
      await type('main [aria-label="신청자"]', '홍길동');
      await type('main [aria-label="연락처"]', '010-0000-0000');
      await type('main [aria-label="이용일"]', '2027-01-08');
      await next();
      await innerWait(`/2 \\/ 2/.test(document.querySelector('main').innerText)`);
      await press('이전');
      await sleep(150);
      has('단계 입력: 이전으로 가도 값이 남음', (await inner(`document.querySelector('main [aria-label="신청자"]').value`)) === '홍길동');
      await next();
      await innerWait(`/2 \\/ 2/.test(document.querySelector('main').innerText)`);
      await type('main [aria-label="인원"]', '2');
      await inner(`(document.querySelector('main form input[type=checkbox]').click(), true)`);
      await sleep(100);
      await next();
      await h1('내 신청');
      has('단계 입력: 마지막에 보내고 옮김', true);
      await go('/my');
      await innerWait(`window.__t.btn('고치기').length > 0`);
      await press('고치기');
      await innerWait(`[...document.querySelectorAll('main input')].some((i) => i.value === '홍길동')`);
      has('내 정보: 지금 값이 채워진 폼', true);
      await press('취소');
      await innerWait(`window.__t.btn('고치기').length > 0`);
      await press('고치기');
      await innerWait(`!!document.querySelector('main form')`);
      await next();
      await innerWait(`window.__t.btn('고치기').length > 0 && !document.querySelector('main form')`);
      has('내 정보: 저장하면 보기로', true);
      await widths('facility', ['/facilities', '/', '/facilities/31', '/facilities/31/apply', '/my/reservations', '/my', '/login']);
      await go('/facilities');
      await innerWait(`window.__t.btn('서울').length > 0`);
      await press('서울');
      await innerWait(`window.__t.btn('수영').length > 0`);
      await press('수영');
      await sleep(500);
      has('조건 칩 모바일: 결과까지 넘침 없음', !(await inner(OVER)).length, await inner(OVER));
      await saveShot('facility-picked-390');
      await go('/facilities/31');
      await tab('후기');
      await innerWait(`/물이 깨끗해요/.test(document.querySelector('main').innerText)`);
      has('후기 모바일: 넘침 없음', !(await inner(OVER)).length, await inner(OVER));
      await saveShot('facility-review-390');
    }
    /* 쇼핑몰 — 휴대폰 인증(가짜 시계) · 회원가입 · 비밀번호 · 장바구니 */
    if (part === 'shop') {
      await open('쇼핑몰');
      await inner(TOOLS);
      const wait = (re) => innerWait(`${re}.test(document.querySelector('main').innerText)`);
      /** 미리 보기의 시계를 앞으로 돌린다 */
      const later = (ms) => inner(`(window.__shift = (window.__shift ?? 0) + ${ms}, window.__now ??= Date.now.bind(Date), Date.now = () => window.__now() + window.__shift, true)`);
      const tel = 'main [aria-label="휴대폰 번호"]';
      const otp = 'main [aria-label="인증번호"]';
      /** 테스트 문자의 인증번호 */
      const sms = async () => { await sleep(120); return ev(`document.querySelector('[data-sms]').dataset.sms`); };
      const verify = async () => {
        await type(tel, '010-1234-5678');
        await sleep(80);
        await press('인증번호 받기');
        await innerWait(`!!document.querySelector('${otp}')`);
      };
      await go('/join');
      await innerWait(`!!document.querySelector('${tel}')`);
      has('가입: 처음에는 남은 확인을 알리고 꺼져 있음', /남은 확인: 아이디 중복 확인 · 휴대폰 인증 · 비밀번호 확인 · 필수 약관 동의/.test(await text()), await text());
      await type('main [aria-label="아이디"]', 'tester');
      await sleep(80);
      await press('중복 확인');
      await wait('/쓸 수 있습니다/');
      await type('main [aria-label="아이디"]', 'tester2');
      await sleep(120);
      has('가입: 확인한 뒤 아이디를 고치면 확인이 풀림', /남은 확인: 아이디 중복 확인/.test(await text()) && !/쓸 수 있습니다/.test(await text()));
      await press('중복 확인');
      await wait('/쓸 수 있습니다/');
      await type(tel, '010-12');
      await sleep(80);
      await press('인증번호 받기');
      await sleep(300);
      has('인증: 번호가 덜 적히면 보내지 않음', !(await inner(`!!document.querySelector('${otp}')`)));
      await verify();
      const first = await sms();
      has('인증: 테스트 문자가 온다', /^[1-9]\d{5}$/.test(first), first);
      has('인증: 문자는 스크롤한 곳에서도 보인다', await ev(`(() => { const f = document.querySelector('iframe[title="사이트 미리 보기"]'); window.scrollTo({ top: scrollY + f.getBoundingClientRect().top - 300, behavior: 'instant' }); const r = document.querySelector('[data-sms]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; })()`), await ev(`(() => { const r = document.querySelector('[data-sms]').getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; })()`));
      await type(otp, first === '111111' ? '222222' : '111111');
      await sleep(80);
      await inner(`([...document.querySelectorAll('main button')].find((e) => e.textContent.trim() === '확인').click(), true)`);
      await wait('/인증번호가 맞지 않습니다/');
      has('인증: 다른 번호면 틀렸다고 알림', !/인증이 끝났습니다/.test(await text()));
      await ev(`(window.__t.click('인증번호 넣기'), true)`);
      await sleep(150);
      has('인증: 문자의 번호를 칸에 넣기', (await inner(`document.querySelector('${otp}').value`)) === first);
      await saveShot('shop-sms');
      has('인증: 남은 시간 3분', /(3:00|2:5\d)/.test(await text()), await text());
      await type(otp, '123456');
      await later(181_000);
      await wait('/시간이 지났습니다/');
      await inner(`([...document.querySelectorAll('main button')].find((e) => e.textContent.trim() === '확인').click(), true)`);
      await sleep(300);
      has('인증: 시간이 지나면 확인을 보내지 않음', /시간이 지났습니다/.test(await text()) && /0:00/.test(await text()) && !/인증이 끝났습니다/.test(await text()));
      await press('다시 받기');
      await wait('/(3:00|2:59)/');
      has('인증: 다시 받으면 적던 번호를 지움', (await inner(`document.querySelector('${otp}').value`)) === '');
      await type(otp, await sms());
      await sleep(80);
      await inner(`(document.querySelector('${otp}').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })), true)`);
      await wait('/휴대폰 인증이 끝났습니다/');
      has('인증: Enter 로 확인 · 남은 확인에서 빠짐', !/남은 확인:[^\n]*휴대폰/.test(await text()) && (await text('h1')) === '회원가입');
      await press('번호 바꾸기');
      await sleep(120);
      has('인증: 번호를 바꾸면 완료도 취소', /남은 확인:[^\n]*휴대폰/.test(await text()));
      await verify();
      await type(otp, await sms());
      await sleep(80);
      await inner(`([...document.querySelectorAll('main button')].find((e) => e.textContent.trim() === '확인').click(), true)`);
      await wait('/휴대폰 인증이 끝났습니다/');
      await type('main [aria-label="비밀번호"]', 'example-1234');
      await type('main [aria-label="비밀번호 확인"]', 'example-12');
      await wait('/다릅니다/');
      await type('main [aria-label="비밀번호 확인"]', 'example-1234');
      await type('main [aria-label="이름"]', '홍길동');
      await sleep(120);
      has('가입: 비밀번호 확인이 맞으면 약관만 남음', /남은 확인: 필수 약관 동의/.test(await text()), await text());
      await saveShot('shop-join-1280');
      await inner(`(document.querySelector('main fieldset input[type=checkbox]').click(), true)`);
      await sleep(120);
      has('가입: 모두 동의하면 남은 확인 없음', !/남은 확인/.test(await text()));
      await inner(`(document.querySelector('main form button[type=submit]').click(), true)`);
      await h1('로그인');
      has('가입: 끝나면 로그인으로', true);
      await press('비밀번호 찾기');
      await h1('비밀번호 찾기');
      await type('main [aria-label="아이디"]', 'tester');
      await verify();
      await type(otp, await sms());
      await sleep(80);
      await inner(`([...document.querySelectorAll('main button')].find((e) => e.textContent.trim() === '확인').click(), true)`);
      await wait('/휴대폰 인증이 끝났습니다/');
      await type('main [aria-label="새 비밀번호"]', 'example-5678');
      await type('main [aria-label="새 비밀번호 확인"]', 'example-5678');
      await sleep(120);
      await inner(`(document.querySelector('main form button[type=submit]').click(), true)`);
      await h1('로그인');
      has('비밀번호 찾기: 인증 뒤 새로 정하고 로그인으로', true);
      await go('/cart');
      const rows = () => inner(`document.querySelectorAll('main ul > li').length`);
      const sum = () => inner(`/합계\\s*([\\d,]+)원/.exec(document.querySelector('main').innerText)?.[1]`);
      await innerWait(`document.querySelectorAll('main ul > li').length === 3`);
      has('장바구니: 처음에는 모두 고르고 합계가 맞음', (await sum()) === '502,000', await sum());
      await inner(`(document.querySelector('[aria-label="무선 키보드 고르기"]').click(), true)`);
      await sleep(120);
      has('장바구니: 빼고 고르면 합계가 바뀜', (await sum()) === '463,000', await sum());
      await inner(`(document.querySelector('[aria-label="27인치 모니터 수량 하나 더하기"]').click(), true)`);
      await innerWait(`/657,000원/.test(document.querySelector('main').innerText)`);
      has('장바구니: 수량을 바꾸면 줄 값과 합계가 바뀜', (await sum()) === '682,000', await sum());
      has('장바구니: 하나일 때는 더 줄일 수 없음', await inner(`document.querySelector('[aria-label="무선 키보드 수량 하나 빼기"]').disabled`));
      await inner(`(document.querySelector('[aria-label="노트북 거치대 빼기"]').click(), true)`);
      await innerWait(`!!document.querySelector('[role=alertdialog]')`);
      await inner(`([...document.querySelectorAll('[role=alertdialog] button')].find((e) => e.textContent.trim() === '빼기').click(), true)`);
      await innerWait(`document.querySelectorAll('main ul > li').length === 2`);
      has('장바구니: 뺀 줄이 사라지고 고르지 않은 것은 그대로', (await sum()) === '657,000' && (await rows()) === 2, await sum());
      await press('주문하기');
      await h1('주문서');
      await widths('shop', ['/cart', '/', '/products', '/products/11', '/order', '/order/done', '/join', '/login', '/login/password', '/my']);
      await go('/cart');
      await innerWait(`/합계/.test(document.querySelector('main').innerText)`);
      has('장바구니 모바일: 하단 메뉴를 숨기고 합계가 아래에 붙음', await inner(`(() => { const m = document.querySelector('[data-bottom-menu]'); const bar = [...document.querySelectorAll('main .sticky')].pop().getBoundingClientRect(); return !(m && m.getClientRects().length) && bar.bottom <= innerHeight + 1; })()`));
    }
    /* 관리자 — 요약 그래프 · 주문 · 상품 묶음 */
    if (part === 'admin') {
      await open('관리자');
      await inner(TOOLS);
      await innerWait(`/날짜별 매출/.test(document.querySelector('main').innerText) && /주변기기/.test(document.querySelector('main').innerText)`);
      has('요약: 숫자 카드', /오늘 주문[\s\S]*128/.test(await text()), await text());
      has('요약: 세로 막대 7개 · 높이가 값에 비례', await inner(`(() => { const l = [...document.querySelectorAll('main li[tabindex]')]; const h = l.map((x) => x.firstElementChild.getBoundingClientRect().height); return l.length === 7 && Math.abs(h[0] / h[4] - 320 / 610) < 0.02 && h[4] > 100; })()`), await inner(`[...document.querySelectorAll('main li[tabindex]')].map((x) => x.firstElementChild.getBoundingClientRect().height)`));
      has('요약: 비율은 합이 100% 안팎', await inner(`(() => { const n = [...document.querySelectorAll('main li')].map((e) => /(\\d+)%$/.exec(e.innerText.trim())).filter(Boolean).map((x) => +x[1]); return n.length === 4 && Math.abs(n.reduce((a, b) => a + b, 0) - 100) <= 2; })()`));
      await go('/orders');
      await innerWait(`document.querySelectorAll('main tbody tr').length > 0`);
      has('주문 목록: 고르기 칸', (await inner(`document.querySelectorAll('main tbody input[type=checkbox]').length`)) > 0);
      const urls = await inner(`[...document.querySelectorAll('header a')].map((a) => a.getAttribute('href'))`);
      has('관리자: 상품 묶음이 메뉴에', urls.some((u) => /product|상품/i.test(u ?? '')), urls);
      await widths('admin', ['/', '/orders', ...new Set(urls.filter((u) => /product/i.test(u ?? '')))]);
    }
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
