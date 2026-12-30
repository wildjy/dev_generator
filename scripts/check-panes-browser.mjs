// 좌우 두 칸 화면 점검 — 칸마다 따로 스크롤되고, 한쪽을 내려도 다른 쪽이 그 자리에 있는지. (npm run build 뒤에, 약 30초)
//   npm run check:panes [-- --shots 폴더]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openBrowser, sleep } from './browser.mjs';

const at = process.argv.indexOf('--shots');
const shotDir = at > 0 ? process.argv[at + 1] : null;
const b = await openBrowser();
const { ev, waitFor } = b;
const fails = [];
let checks = 0;
const has = (name, ok, got = '') => {
  checks++;
  if (!ok) fails.push(`${name} — ${JSON.stringify(got)}`);
};
const go = async (id) => { await ev(`(window.dispatchEvent(new CustomEvent('dev-generator:navigate', { detail: '${id}' })), true)`); await waitFor(`document.querySelectorAll('.split > *').length === 2`); await sleep(300); };
const shot = async (name) => { if (shotDir) { mkdirSync(shotDir, { recursive: true }); writeFileSync(join(shotDir, `${name}.png`), await b.shot()); } };
const state = () => ev(`(() => { const d = document.documentElement; return { page: d.scrollHeight - innerHeight, x: d.scrollWidth - innerWidth, y: scrollY, panes: [...document.querySelectorAll('.split > *')].map((e) => ({ top: Math.round(e.scrollTop), room: e.scrollHeight - e.clientHeight, wide: e.scrollWidth - e.clientWidth, h: e.clientHeight, bottom: Math.round(e.getBoundingClientRect().bottom - innerHeight) })) }; })()`);
/** 진짜 마우스 휠 — i 번째 칸의 위쪽 가운데에서 */
const wheel = async (i, dy) => {
  const p = await ev(`(() => { const r = document.querySelectorAll('.split > *')[${i}].getBoundingClientRect(); return [r.x + r.width / 2, r.y + 30]; })()`);
  await b.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: p[0], y: p[1], deltaX: 0, deltaY: dy });
  await sleep(350);
};

try {
  await b.size(1440, 900);
  await b.send('Page.navigate', { url: `${b.origin}/index.html#/api-query` });
  const later = `[...document.querySelectorAll('button')].find((e) => e.offsetParent && e.textContent.trim().startsWith('나중에'))`;
  await waitFor(`!!${later}`);
  await ev(`(${later}.click(), true)`);
  await waitFor(`!${later}`);
  // 출력 — Ctrl+Enter. 빈 화면이면 예시 첫 항목을 먼저 고른다
  for (const id of ['api-query', 'state', 'component', 'page', 'mock-test', 'api-test']) {
    await go(id);
    await ev(`(() => { const box = document.querySelector('div.sticky [role=combobox]'); if (!box || '${id}' === 'mock-test' || '${id}' === 'api-test') return true; box.querySelector('button').click(); return true; })()`);
    await sleep(150);
    await ev(`(document.querySelector('div.sticky [role=combobox] li[role=option]')?.click(), true)`);
    await sleep(250);
    await ev(`(window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true })), true)`);
    await sleep(700);
    for (const [w, h] of [[1440, 900], [1101, 700]]) {
      await b.size(w, h);
      await sleep(250);
      const s = await state();
      has(`${id} ${w}: 페이지는 스크롤되지 않고 칸이 화면 안에 다 들어옴`, s.page <= 0 && s.x <= 0 && s.panes.every((p) => p.wide <= 0 && p.bottom <= 0 && p.h > 200), s);
      for (const i of [0, 1]) {
        const before = await state();
        await wheel(i, 400);
        const after = await state();
        const other = 1 - i;
        has(`${id} ${w}: ${i ? '오른쪽' : '왼쪽'}만 움직임`, after.y === 0 && after.panes[other].top === before.panes[other].top && (before.panes[i].room < 5 || after.panes[i].top > 0), { before, after });
        // 끝에서 더 굴려도 페이지 · 다른 칸으로 번지지 않는다
        await wheel(i, 9000);
        const end = await state();
        has(`${id} ${w}: ${i ? '오른쪽' : '왼쪽'} 끝에서 번지지 않음`, end.y === 0 && end.panes[other].top === before.panes[other].top, end);
      }
      if (w === 1440) await shot(`panes-${id}`);
      await ev(`(document.querySelectorAll('.split > *').forEach((e) => { e.scrollTop = 0; }), true)`);
    }
    await b.size(1440, 900);
  }
  // 맨 위로 — 마지막에 움직인 칸을 올린다
  await go('api-query');
  const top = `document.querySelector('[aria-label="맨 위로"]')`;
  await wheel(0, 9000);
  await waitFor(`${top}.className.includes('opacity-100')`, 2000).then(() => has('맨 위로: 보임', true), () => has('맨 위로: 보임', false));
  await ev(`(${top}.click(), true)`);
  await waitFor(`document.querySelectorAll('.split > *')[0].scrollTop === 0`, 3000).then(() => has('맨 위로: 칸이 올라감', true), () => has('맨 위로: 칸이 올라감', false));
  // 좁은 화면 · 낮은 창은 페이지 스크롤 그대로
  for (const [w, h] of [[1100, 800], [390, 844], [1440, 500]]) {
    await b.size(w, h);
    await sleep(250);
    const s = await state();
    has(`${w}×${h}: 페이지 스크롤 그대로`, s.page > 0 && s.x <= 0 && s.panes.every((p) => p.room <= 0), s);
  }
  has('콘솔 오류 없음', !b.errors.length, b.errors);
} catch (e) {
  fails.push(`점검이 끝까지 가지 못함 — ${e.message}`);
}
await b.close();
if (fails.length) {
  console.error(`   ✘ 좌우 칸 스크롤 점검 실패 ${fails.length}건 (${checks}개 중)`);
  for (const f of fails) console.error(`   - ${f}`);
  process.exit(1);
}
console.log(`   ✔ 좌우 칸 스크롤 점검 ${checks}개 통과`);
process.exit(0);
