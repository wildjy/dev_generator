// 모듈 조립 검증 — 아래로 내려갈수록 뒤 단계에서 더한 검사
//   1) zip 저장: 만든 파일을 실제 압축 풀기 도구로 풀어 경로 · 내용이 그대로인지
//   2) 격자 계산 · 페이지 지우기 · 입력 검사
//   3) 예시 + 경우의 수 × 레벨 × UI 키트 × 폴더 구조를 실제 타입으로 tsc, FSD 계층 · import
//   4) 사이트 메뉴의 주소 판단 · L5 주소 점검 파일 실행
//   화면 동작(스크롤 · 햄버거 메뉴 · 넘침)은 node scripts/check-module-browser.mjs
//   node scripts/verify-module.mjs [--print]   (npm run verify 가 함께 실행)
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tscParts } from './tsc-parts.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out', 'module');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  stdin: { contents: [
    "export { zipFiles } from './shared/lib/zip';",
    "export * from './features/module-codegen/lib/grid';",
    "export { generateSite, buildSite } from './features/module-codegen/lib/site';",
    "export { moduleFiles, siteApis } from './widgets/screen-preview/model/withModuleFiles';",
    "export { SITE_SAMPLE_APIS, NOTICE_APIS } from './features/module-codegen/model/sampleApis';",
    "export { addBundle, bundleOf } from './features/module-codegen/model/bundle';",
    "export { apiReason } from './features/module-codegen/lib/pick';",
    "export { apiChoices } from './features/module-codegen/lib/choices';",
    "export { rankApis, recommended, withBest } from './features/module-codegen/lib/recommend';",
    "export { partReason } from './features/module-codegen/lib/flows/custom';",
    "export { apiItemKey, defaultApiSettings, emptyParam, SCREEN_SAMPLES } from './entities/api';",
    "export { validateSite, itemErrors, urlError, pageErrors } from './features/module-codegen/lib/validate';",
    "export * from './features/module-codegen/model/defaults';",
    "export { cloneItem, fixGrid, pruneApis, removePage, moved, toggleBottom, toggleLayout, unlinked, addPage, inMenu, movePage, renamePage, setInMenu } from './features/module-codegen/model/edit';",
    "export * from './features/module-codegen/lib/canvas';",
    "export { newBlockModule, newItem, newStep, newTab, PALETTE, isFloating } from './features/module-codegen/model/modules';",
    "export { MODULE_SAMPLES } from './features/module-codegen/model/samples';",
    "export { STRUCTURES } from './shared/config/structure';",
    "export { resolveSpec, relativeSpec } from './shared/lib/modulePath';",
  ].join('\n'), resolveDir: join(root, 'src'), loader: 'ts' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  external: ['react', 'react-dom'],
  loader: { '.css': 'empty', '.svg': 'dataurl' },
  outfile: join(out, 'gen.mjs'),
  logLevel: 'error',
});
const m = await import(pathToFileURL(join(out, 'gen.mjs')).href);
const fails = [];
let checks = 0;
const has = (name, ok, got = '') => {
  checks++;
  if (!ok) fails.push(`${name}${got === '' ? '' : ` — ${got}`}`);
};

/* ───────── zip ───────── */
{
  const files = [
    { path: 'app/(site)/products/[productId]/page.tsx', text: 'export default 1;\n' },
    { path: 'src/한글/파일.ts', text: "export const a = '가나다';\n" },
    { path: 'empty.ts', text: '' },
    { path: '../../밖으로.ts', text: 'x' },
  ];
  const at = join(out, 'zip');
  mkdirSync(at, { recursive: true });
  writeFileSync(join(out, 'a.zip'), m.zipFiles(files));
  // tar(bsdtar)는 Windows 10+ · macOS 에 있다. Linux 는 unzip
  try {
    execFileSync('tar', ['-xf', join(out, 'a.zip'), '-C', at], { stdio: 'pipe' });
  } catch {
    execFileSync('unzip', ['-q', join(out, 'a.zip'), '-d', at], { stdio: 'pipe' });
  }
  for (const f of files) has(`zip: ${f.path}`, readFileSync(join(at, f.path.replace(/\.\.\//g, '')), 'utf8') === f.text);
}

/* ───────── 격자 ───────── */
{
  const R = (x, y, w, h) => ({ x, y, w, h });
  const eq = (name, a, b) => has(name, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a));
  const B = { cols: 12, rows: 12 };
  has('격자: 가로 48칸 · 세로 48줄', JSON.stringify(m.PAGE_BOUNDS) === '{"cols":48,"rows":48}');
  has('격자: 붙은 것은 겹치지 않음', !m.overlaps(R(1, 1, 6, 4), R(7, 1, 6, 4)) && !m.overlaps(R(1, 1, 6, 4), R(1, 5, 6, 4)));
  has('격자: 한 칸이라도 닿으면 겹침', m.overlaps(R(1, 1, 7, 4), R(7, 4, 2, 2)));
  eq('격자: 거꾸로 끌어도 같은 사각형', m.rectOf({ x: 8, y: 5 }, { x: 3, y: 2 }, B), R(3, 2, 6, 4));
  eq('격자: 밖으로 끌면 가장자리까지', m.rectOf({ x: 10, y: 10 }, { x: 40, y: -3 }, B), R(10, 1, 3, 10));
  eq('격자: 옮기기는 가장자리에서 멈춤', m.moveRect(R(10, 1, 3, 2), 5, -4, B), R(10, 1, 3, 2));
  eq('격자: 크기는 최소까지', m.resizeRect(R(1, 1, 6, 4), -9, -9, B, { w: 3, h: 2 }), R(1, 1, 3, 2));
  eq('격자: 크기는 가장자리까지', m.resizeRect(R(8, 9, 2, 2), 9, 9, B, { w: 1, h: 1 }), R(8, 9, 5, 4));
  eq('격자: 남은 자리가 최소보다 좁으면 남은 만큼', m.resizeRect(R(11, 1, 2, 2), -5, 0, B, { w: 4, h: 1 }), R(11, 1, 2, 2));
  eq('격자: 빈자리 찾기', m.firstFit({ w: 6, h: 4 }, [R(1, 1, 6, 4)], B), R(7, 1, 6, 4));
  eq('격자: 좁으면 줄여서', m.firstFit({ w: 12, h: 4 }, [R(1, 1, 4, 12)], B, 6), R(5, 1, 8, 4));
  eq('격자: 자리가 없으면 null', m.firstFit({ w: 1, h: 1 }, [R(1, 1, 12, 12)], B), null);
  const a = { ...m.newArea(R(1, 1, 12, 8)), items: [{ at: R(4, 2, 5, 3) }] };
  eq('격자: 영역은 모듈보다 작아지지 않음', m.contentMin(a), { w: 8, h: 4 });
  let h = m.startHistory(1);
  h = m.pushHistory(m.pushHistory(h, 2), 3);
  has('되돌리기 · 다시', m.undo(h).now === 2 && m.redo(m.undo(h)).now === 3 && m.undo(m.undo(m.undo(h))).now === 1 && m.redo(m.pushHistory(m.undo(h), 9)).now === 9);
  const item = (id, x, y, o) => ({ id, def: 'list', at: R(x, y, 4, 1), ...o });
  eq('모바일 순서: 따로 정한 것이 먼저', m.byMobile([item('b', 5, 1), item('a', 1, 1), item('c', 1, 2, { mobile: { order: 1 } })]).map((i) => i.id), ['c', 'a', 'b']);
}

/* ───────── 끌기 (캔버스) ───────── */
{
  const R = (x, y, w, h) => ({ x, y, w, h });
  const box = (id, at, items = []) => ({ ...m.newArea(at, id), id, items });
  const it = (id, at) => ({ ...m.newBlockModule('heading', { at }), id });
  const all = [box('A', R(1, 1, 6, 6), [it('a', R(1, 1, 3, 2)), it('b', R(4, 1, 3, 2))]), box('B', R(7, 1, 6, 6))];
  const at = (p, id) => { const i = p.areas?.flatMap((a) => a.items).find((x) => x.id === id); return i ? JSON.stringify(Object.values(i.at)) : 'X'; };
  const plan = (d, to) => m.planDrag(all, d, to);
  let p = plan({ kind: 'draw', from: { x: 2, y: 8 } }, { x: 9, y: 10 });
  has('끌기: 빈 곳에 영역', p.areas?.length === 3 && JSON.stringify(p.rect) === JSON.stringify(R(2, 8, 8, 3)));
  has('끌기: 겹치는 영역은 안 됨', plan({ kind: 'draw', from: { x: 2, y: 8 } }, { x: 9, y: 5 }).areas === null);
  has('끌기: 가늘게 그려도 네 칸은 됨', JSON.stringify(plan({ kind: 'draw', from: { x: 30, y: 2 } }, { x: 30, y: 3 }).rect) === JSON.stringify(R(30, 2, 4, 2)) && plan({ kind: 'draw', from: { x: 48, y: 48 } }, { x: 48, y: 48 }).rect.x === 45);
  p = plan({ kind: 'area', mode: 'move', id: 'A', from: { x: 1, y: 1 } }, { x: 1, y: 7 });
  has('끌기: 영역을 옮기면 안의 모듈이 따라감', p.areas?.[0].at.y === 7 && at(p, 'b') === '[4,1,3,2]');
  has('끌기: 다른 영역 위로는 못 옮김', plan({ kind: 'area', mode: 'move', id: 'A', from: { x: 1, y: 1 } }, { x: 4, y: 1 }).areas === null);
  p = plan({ kind: 'area', mode: 'size', id: 'A', from: { x: 6, y: 6 } }, { x: 1, y: 1 });
  has('끌기: 영역은 모듈이 들어가는 만큼만 줄어듦', JSON.stringify(p.areas?.[0].at) === JSON.stringify(R(1, 1, 6, 2)));
  p = plan({ kind: 'item', mode: 'move', id: 'a', from: { x: 2, y: 1 }, minW: 1 }, { x: 2, y: 4 });
  has('끌기: 모듈 옮기기', at(p, 'a') === '[1,4,3,2]');
  has('끌기: 다른 모듈 위로는 안 됨', plan({ kind: 'item', mode: 'move', id: 'a', from: { x: 1, y: 1 }, minW: 1 }, { x: 3, y: 1 }).areas === null);
  p = plan({ kind: 'item', mode: 'move', id: 'a', from: { x: 1, y: 1 }, minW: 1 }, { x: 11, y: 3 });
  has('끌기: 다른 영역으로 (넘치면 안으로 당김)', p.areas?.[1].items.length === 1 && p.areas[0].items.length === 1 && at(p, 'a') === '[4,3,3,2]', at(p, 'a'));
  p = plan({ kind: 'item', mode: 'move', id: 'a', from: { x: 1, y: 1 }, minW: 1 }, { x: 3, y: 11 });
  has('끌기: 영역 밖에서는 자기 영역의 가장자리', at(p, 'a') === '[3,5,3,2]', at(p, 'a'));
  p = plan({ kind: 'item', mode: 'size', id: 'b', from: { x: 6, y: 2 }, minW: 2 }, { x: 1, y: 5 });
  has('끌기: 크기는 가로 · 세로 함께, 최소 너비까지', at(p, 'b') === '[4,1,2,5]', at(p, 'b'));
  const fresh = it('n', R(1, 1, 1, 1));
  p = plan({ kind: 'new', item: fresh, size: { w: 12, h: 3 }, minW: 3 }, { x: 8, y: 2 });
  has('끌기: 새 모듈은 영역 너비로 줄임', at(p, 'n') === '[1,2,6,3]', at(p, 'n'));
  p = plan({ kind: 'new', item: fresh, size: { w: 6, h: 3 }, minW: 3 }, { x: 1, y: 1 });
  has('끌기: 자리가 차 있으면 그 영역의 빈자리로', at(p, 'n') === '[1,3,6,3]', at(p, 'n'));
  has('끌기: 영역 밖은 없음', plan({ kind: 'new', item: fresh, size: { w: 3, h: 1 }, minW: 1 }, { x: 5, y: 11 }) === null);
  has('눌러 넣기: 고른 영역부터', m.placeItem(all, fresh, { w: 3, h: 1 }, 1, 'B')[1].items.length === 1 && m.placeItem([box('C', R(1, 1, 1, 1), [it('c', R(1, 1, 1, 1))])], fresh, { w: 1, h: 1 }, 1) === null);
  has('화살표: 옮기기 · 크기', at({ areas: m.nudge(all, 'a', 0, 1, false, 1) }, 'a') === '[1,2,3,2]' && at({ areas: m.nudge(all, 'a', -1, 0, true, 1) }, 'a') === '[1,1,2,2]' && m.nudge(all, 'a', 1, 0, false, 1) === null);
  has('원래 입력은 바뀌지 않음', JSON.stringify(all[0].items[0].at) === JSON.stringify(R(1, 1, 3, 2)));
}

/* ───────── 시작 틀 · 숫자로 놓기 · 맞춤 칸 · 겹치는 팝업 ───────── */
{
  const R = (x, y, w, h) => ({ x, y, w, h });
  const box = (id, at, items = []) => ({ ...m.newArea(at, id), id, items });
  const on = (areas, id) => { const x = m.toggleLayout(areas, id); return x.areas ?? x.why; };
  let all = m.LAYOUTS.reduce((acc, l) => on(acc, l.id), []);
  has('시작 틀: 넷을 모두 이어 붙임', Array.isArray(all) && new Set(all.map((a) => a.layout)).size === m.LAYOUTS.length && !all.some((a, i) => all.some((b, j) => i < j && m.overlaps(a.at, b.at))) && all.every((a) => a.at.y + a.at.h - 1 <= 48), JSON.stringify(all));
  for (const l of m.LAYOUTS) {
    const less = on(all, l.id);
    const rows = new Set(less.flatMap((a) => Array.from({ length: a.at.h }, (_, i) => a.at.y + i)));
    has(`시작 틀: ${l.label} 만 빼면 빈 줄 없이 당김`, !less.some((a) => a.layout === l.id) && Math.max(...rows) === rows.size && !less.some((a, i) => less.some((b, j) => i < j && m.overlaps(a.at, b.at))), JSON.stringify(less.map((a) => a.at)));
  }
  const own = [box('나', R(1, 3, 48, 4))];
  has('시작 틀: 직접 그린 영역은 그대로', JSON.stringify(on(on(own, 'one'), 'one')) === JSON.stringify(own));
  const filled = all.map((a, i) => (i ? a : { ...a, items: [m.newBlockModule('notice', { at: R(1, 1, 12, 1) })] }));
  has('시작 틀: 모듈이 든 틀은 빼지 않음', /모듈이 있어/.test(on(filled, filled[0].layout)));
  has('시작 틀: 자리가 없으면 이유', /자리가 없습니다/.test(on([box('A', R(1, 1, 48, 45))], 'one')));

  const it = (id, at, def = 'faq', options = {}) => ({ ...m.newItem(def, { at, options }), id });
  const areas = [box('A', R(1, 1, 24, 6), [it('a', R(1, 1, 16, 2)), it('b', R(1, 3, 16, 2))]), box('B', R(25, 1, 24, 6))];
  const get = (list, id) => list?.flatMap((a) => [a, ...a.items]).find((x) => x.id === id)?.at;
  has('숫자로 놓기: 모듈 · 영역', get(m.setRect(areas, 'a', R(5, 1, 20, 2)), 'a').x === 5 && get(m.setRect(areas, 'A', R(1, 1, 20, 6)), 'A').w === 20);
  has('숫자로 놓기: 겹침 · 벗어남 · 모듈보다 작은 영역은 막음', [m.setRect(areas, 'a', R(1, 2, 16, 2)), m.setRect(areas, 'a', R(10, 1, 16, 2)), m.setRect(areas, 'A', R(1, 1, 25, 6)), m.setRect(areas, 'A', R(1, 1, 24, 3)), m.setRect(areas, 'B', R(25, 1, 24, 60))].every((x) => x === null));

  const drag = (d, to, unit) => m.planDrag(areas, d, to, unit);
  for (const unit of [2, 4]) {
    const near = (r) => (r.x - 1) % unit === 0 && (r.x + r.w - 1) % unit === 0;
    has(`맞춤 ${unit}칸: 그리기 · 크기 · 옮기기`, near(drag({ kind: 'draw', from: { x: 6, y: 10 } }, { x: 19, y: 12 }, unit).rect) && near(get(drag({ kind: 'item', mode: 'size', id: 'a', from: { x: 16, y: 2 }, minW: 8 }, { x: 13, y: 2 }, unit).areas, 'a')) && near(get(drag({ kind: 'item', mode: 'move', id: 'a', from: { x: 1, y: 1 }, minW: 8 }, { x: 6, y: 5 }, unit).areas, 'a')) && near(get(drag({ kind: 'area', mode: 'size', id: 'B', from: { x: 48, y: 6 } }, { x: 39, y: 6 }, unit).areas, 'B')));
  }

  const rowsOf = (h, rows) => m.shownRows({ areas: h ? [box('A', R(1, 1, 48, h))] : [], rows });
  has('줄 수: 자동은 내용 + 여유, 적으면 그만큼, 내용보다 줄지 않고 48줄까지', JSON.stringify([rowsOf(0), rowsOf(20), rowsOf(47), rowsOf(5, 10), rowsOf(12, 10), rowsOf(5, 60)]) === '[20,26,48,10,12,48]');

  const pop = it('p', R(1, 1, 12, 1), 'popup');
  const put = m.placeItem(areas, pop, { w: 12, h: 1 }, 8, 'A');
  const over = drag({ kind: 'new', item: pop, size: { w: 12, h: 1 }, minW: 8 }, { x: 2, y: 1 });
  has('팝업: 다른 모듈 위에 놓임', get(over.areas, 'p').y === 1 && get(put, 'p') !== undefined);
  has('팝업: 영역 밖에 놓아도 가까운 영역에', drag({ kind: 'new', item: pop, size: { w: 12, h: 1 }, minW: 8 }, { x: 40, y: 30 }).areas?.[1].items.length === 1);
  has('팝업: 위로 다른 모듈을 옮길 수 있음', !!m.setRect(over.areas, 'b', R(1, 5, 16, 2)) && !!m.setRect(m.setRect(over.areas, 'a', R(1, 5, 16, 2)), 'b', R(1, 1, 16, 2)));
  const full = [box('F', R(1, 1, 12, 1), [it('f', R(1, 1, 12, 1))])];
  const many = ['x', 'y'].reduce((l, id) => m.placeItem(l, it(id, R(1, 1, 1, 1), 'alert'), { w: 12, h: 1 }, 8), full);
  has('팝업: 꽉 찬 영역에도 여러 개', many?.[0].items.length === 3);
  has('창 · 버튼: 버튼으로 여는 창은 자리를 차지함', m.isFloating(it('q', R(1, 1, 1, 1), 'confirm')) && !m.isFloating(it('q', R(1, 1, 1, 1), 'confirm', { open: 'button' })) && m.setRect([box('A', R(1, 1, 24, 6), [it('a', R(1, 1, 16, 2)), it('q', R(1, 4, 12, 1), 'confirm', { open: 'button' })])], 'q', R(1, 1, 12, 1)) === null);
  const swapped = m.settle([box('A', R(1, 1, 24, 6), [it('a', R(1, 1, 16, 2)), it('q', R(1, 1, 12, 1), 'confirm', { open: 'button' })])], 'q', 8);
  has('창 · 버튼: 버튼으로 바꾸면 빈자리로', !m.overlaps(get(swapped, 'q'), get(swapped, 'a')), JSON.stringify(get(swapped, 'q')));
  const mix = it('u', R(1, 1, 12, 1), 'confirm', { open: 'button', okPage: 'p1', button: '열기' });
  has('내 모듈: 페이지로 가는 것만 비움', JSON.stringify(m.unlinked({ ...mix, after: { go: 'page', to: 'p1' } }).options) === '{"open":"button","button":"열기"}' && m.unlinked(mix).after.go === 'none');
}

/* ───────── 48칸 — 저장값 바꾸기 · 자리 클래스 ───────── */
{
  const R = (x, y, w, h) => ({ x, y, w, h });
  const now = m.defaultModuleInput();
  const pageOf = (at, item, cols) => ({ ...now.pages[0], cols, areas: [{ ...m.newArea(at, '본문'), items: [m.newBlockModule('heading', { at: item })] }] });
  const old = { ...now, pages: [pageOf(R(4, 2, 9, 5), R(2, 1, 3, 2), undefined), pageOf(R(5, 1, 7, 2), R(1, 1, 7, 1), 48)] };
  const fixed = m.fixGrid(old);
  has('48칸: 12칸 저장값은 같은 자리로', JSON.stringify([fixed.pages[0].areas[0].at, fixed.pages[0].areas[0].items[0].at]) === JSON.stringify([R(13, 2, 36, 5), R(5, 1, 12, 2)]) && fixed.pages[0].cols === 48);
  has('48칸: 새 저장값은 그대로 · 두 번 바꾸지 않음', JSON.stringify(fixed.pages[1]) === JSON.stringify(old.pages[1]) && m.fixGrid(fixed) === fixed);
  const cls = (at, item) => { const p = pageOf(at, item, 48); const g = m.gridOf(p); return [g.cols, m.placeClass(p.areas[0].at, 'md', g), m.colsClass(g.w(at.w), 'md')].join(' | '); };
  has('48칸: 12칸에 맞으면 짧은 클래스', cls(R(13, 2, 36, 5), R(5, 1, 12, 2)) === '12 | md:col-start-4 md:col-span-9 md:row-start-2 md:row-span-5 | md:grid-cols-9', cls(R(13, 2, 36, 5), R(5, 1, 12, 2)));
  has('48칸: 어긋나면 48칸 클래스', cls(R(14, 20, 30, 15), R(1, 1, 8, 2)) === '48 | md:col-start-[14] md:col-end-[span_30] md:row-start-[20] md:row-end-[span_15] | md:grid-cols-[repeat(30,minmax(0,1fr))]', cls(R(14, 20, 30, 15), R(1, 1, 8, 2)));
  has('48칸: 모듈만 어긋나도 48칸', cls(R(1, 1, 48, 5), R(2, 1, 12, 2)).startsWith('48 |'));
}

/* ───────── 입력 검사 · 페이지 지우기 ───────── */
{
  for (const u of ['/', '/a', '/a-b/c_1', '/products/[productId]', '/a/[id]/edit']) has(`주소 맞음 ${u}`, !m.urlError(u), m.urlError(u));
  for (const u of ['', 'a', '/a/', '/한글', '/a b', '/[a]/[b]', '/[a', '//a', '/a?b=1', '/[1a]']) has(`주소 틀림 "${u}"`, !!m.urlError(u));
  const P = (...urls) => urls.map((u, i) => m.newPage(u, `쪽${i}`));
  has('주소 겹침', m.pageErrors(P('/a', '/a')).length === 1 && m.pageErrors(P('/a/[x]', '/a/[y]')).some((e) => /겹칩니다/.test(e)));
  has('같은 자리의 값 이름', m.pageErrors(P('/a/[x]', '/a/[y]/edit')).some((e) => /하나로 맞추세요/.test(e)) && !m.pageErrors(P('/a/[x]', '/a/[x]/edit', '/b/[y]')).length);
  has('기본 입력은 통과', !m.validateSite(m.defaultModuleInput()).length, m.validateSite(m.defaultModuleInput()).join());
  const v = m.MODULE_SAMPLES.find((s) => /^공통 틀만/.test(s.name)).input();
  for (const s of m.MODULE_SAMPLES) has(`예시 "${s.name}" 통과`, !m.validateSite(s.input()).length, m.validateSite(s.input()).join(' / '));
  for (const p of v.pages) {
    const next = m.removePage(v, p.id);
    has(`페이지 지우기: ${p.title} 뒤에도 메뉴가 바름`, !m.validateSite(next).length && !JSON.stringify(next).includes(p.id), m.validateSite(next).join(' / '));
  }
  // 페이지 ↔ 메뉴
  {
    const p = m.newPage('/event', '이벤트');
    const more = m.addPage(v, p);
    const last = (x) => x.frame.menu.at(-1);
    has('메뉴 연동: 페이지를 더하면 메뉴 끝에', last(more).page === p.id && last(more).label === '이벤트' && !m.validateSite(more).length, m.validateSite(more).join());
    const down = { ...more, frame: { ...more.frame, bottom: { mobile: [m.bottomLink('이벤트', p.id, 'home')], pc: [m.bottomLink('따로', p.id, 'home')] } } };
    const named = m.renamePage(down, p.id, '행사');
    has('메뉴 연동: 제목을 바꾸면 같은 이름을 쓰던 곳만 따라감', last(named).label === '행사' && named.frame.bottom.mobile[0].label === '행사' && named.frame.bottom.pc[0].label === '따로' && named.pages.at(-1).title === '행사');
    const own = m.renamePage({ ...more, frame: { ...more.frame, menu: more.frame.menu.map((x) => (x.page === p.id ? { ...x, label: '내 이름' } : x)) } }, p.id, '행사');
    has('메뉴 연동: 따로 고친 메뉴 이름은 그대로', last(own).label === '내 이름');
    const blank = m.renamePage(m.renamePage(more, p.id, ''), p.id, '다시');
    has('메뉴 연동: 제목을 지웠다 다시 적어도 이어짐', last(blank).label === '다시');
    const deep = m.movePage(more, p.id, '/event/[eventId]');
    has('메뉴 연동: 상세 주소가 되면 빠지고 되돌리면 들어감', !m.inMenu(deep.frame.menu, p.id) && !m.validateSite(deep).length && m.inMenu(m.movePage(deep, p.id, '/event').frame.menu, p.id));
    has('메뉴 연동: 뺀 것은 주소를 고쳐도 다시 넣지 않음', !m.inMenu(m.movePage(m.setInMenu(more, p.id, false), p.id, '/event-2').frame.menu, p.id));
    has('메뉴 연동: 상세 페이지는 넣지 않음 · 두 번 넣지 않음', m.setInMenu(deep, p.id, true) === deep && m.setInMenu(more, p.id, true) === more);
    const parent = v.frame.menu.find((x) => x.children.length);
    const less = m.setInMenu(v, parent.page, false);
    has('메뉴 연동: 하위가 있는 메뉴를 빼도 하위는 남음', !m.validateSite(less).length && less.frame.menu.some((x) => x.children.length || x.page !== parent.page), m.validateSite(less).join());
  }
  const detail = m.newPage('/a/[id]', '상세');
  const bad = { ...v, pages: [...v.pages, detail], frame: { ...v.frame, menu: [m.menuNode('상세', detail.id)] } };
  has('주소 값이 필요한 페이지는 메뉴에 못 넣음', m.validateSite(bad).some((e) => /주소 값이 필요한/.test(e)));
}

/* ───────── 생성: 예시 + 경우의 수 ───────── */
const write = (path, text) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};
const inputs = m.MODULE_SAMPLES.map((s) => ({ name: s.name, input: s.input() }));
{
  const v = m.MODULE_SAMPLES.find((s) => /^공통 틀만/.test(s.name)).input();
  const F = (frame) => ({ ...v, frame: { ...v.frame, ...frame } });
  inputs.push({ name: '기본 입력', input: m.defaultModuleInput() });
  inputs.push({ name: '블록 전부 · 간격 · 순서 · 낮은 격자', input: { ...m.defaultModuleInput(), ...(() => {
    const area = (y, tag, items) => ({ ...m.newArea(m.twelfth(1, y, 12, 4), `영역 */ "${y}" {a}`, tag), items });
    const bs = m.PALETTE.filter((x) => x.key.startsWith('block-')).map((x) => x.make());
    const home = { ...m.defaultModuleInput().pages[0], gap: 'lg', gridFrom: 'lg', areas: [area(1, 'aside', bs.slice(0, 4).map((b, i) => ({ ...b, at: m.twelfth(1 + i * 3, 1, 3, 4), mobile: { order: 4 - i } }))), area(5, 'header', bs.slice(4).map((b, i) => ({ ...b, at: m.twelfth(1 + i * 4, 1, 4, 2), style: { pad: 'md', tone: 'card', align: 'center', fixed: true } })))] };
    const v0 = m.defaultModuleInput();
    return { pages: [home], frame: { ...v0.frame, menu: [m.menuNode('홈', home.id)] } };
  })() } });
  for (const [gap, gridFrom] of [['sm', 'md'], ['lg', 'lg']]) {
    const v0 = m.defaultModuleInput();
    const b = (kind, x, y, w, h) => m.newBlockModule(kind, { at: { x, y, w, h } });
    const home = { ...v0.pages[0], gap, gridFrom, areas: [{ ...m.newArea({ x: 1, y: 1, w: 13, h: 20 }, '옆', 'aside'), items: [b('notice', 1, 1, 13, 2), b('empty', 2, 14, 2, 3)] }, { ...m.newArea({ x: 14, y: 1, w: 35, h: 40 }), items: [b('media', 1, 1, 17, 13), b('accordion', 18, 1, 18, 14), b('heading', 3, 30, 30, 1)] }] };
    inputs.push({ name: `48칸 자리 · 간격 ${gap} · ${gridFrom}`, input: { ...v0, pages: [home], frame: { ...v0.frame, menu: [m.menuNode('홈', home.id)] } } });
  }
  inputs.push({ name: '틀 모두 끔', input: F({ header: { ...v.frame.header, on: false }, footer: { ...v.frame.footer, on: false }, lnb: { on: false, side: 'left' }, bottom: { mobile: [], pc: [] }, crumb: false, toTop: false, strip: { on: false, text: '', page: '' }, provider: false }) });
  inputs.push({ name: '헤더 고정 · 왼쪽 · 가운데 · 로그인 링크', input: F({ header: { on: true, scroll: 'fixed', drawer: 'left', logo: 'center', login: v.pages[3].id }, lnb: { on: true, side: 'right' }, bottom: { mobile: v.frame.bottom.mobile, pc: [] } }) });
  inputs.push({ name: '헤더 고정 안 함 · PC 하단만 · 메뉴 많음 · 링크 없는 띠', input: F({ header: { ...v.frame.header, scroll: 'static' }, menu: Array.from({ length: 8 }, (_, i) => m.menuNode(`메뉴 ${i}`, v.pages[i % 4].id)), bottom: { mobile: [], pc: v.frame.bottom.pc }, strip: { on: true, text: "따옴표 ' 와 {중괄호} <태그>", page: '' }, footer: { on: true, groups: [], text: '여러 줄\n회사 "정보" {a}' } }) });
  inputs.push({ name: '로그인 필요 · 틀 끈 페이지 · 주소 값 페이지 · 특수 글자', input: { ...v, pages: [...v.pages.map((p, i) => ({ ...p, title: i ? p.title : "홈's <첫> {화면}", needLogin: i === 1, hide: i === 2 ? ['lnb', 'footer', 'bottom', 'crumb'] : [] })), m.newPage('/items/[item-id]'.replace('-', '_'), '항목', { showTitle: false }), m.newPage('/items/new', '새 항목')] } });
}
/* 모듈 M3 — 자리 · 잇기 · 레벨마다 인자 모양이 다른 경우 */
{
  const R = m.twelfth;
  const S = { ...m.SCREEN_SAMPLES, ...m.SITE_SAMPLE_APIS };
  const site = (apis, pages) => {
    const d = m.defaultModuleInput();
    const home = m.newPage('/', '홈');
    return { pages: [home, ...pages], apis: Object.fromEntries(apis.map((a) => [m.apiItemKey(a), a])), frame: { ...d.frame, menu: [m.menuNode('홈', home.id)] } };
  };
  const K = (o) => Object.fromEntries(Object.entries(o).map(([k, a]) => [k, m.apiItemKey(a)]));
  const page = (url, items, o) => m.newPage(url, url.replace(/\W+/g, ' ').trim() || '쪽', { areas: [{ ...m.newArea(R(1, 1, 12, 12)), items }], ...o });
  const it = (def, at, apis, o) => m.newItem(def, { at, apis: K(apis), content: [], ...o });
  const add = (name, apis, pages) => inputs.push({ name, input: site(apis, pages) });
  const order = page('/orders/[orderId]', [it('detail', R(1, 1, 12, 6), { main: S.fetchOrderDetail })]);
  add('목록 세트: 탭 · 정렬 · 일괄 처리 · 상세로', [S.fetchOrders, S.fetchOrdersByStatus, S.fetchAdminOrders, S.updateOrdersStatus, S.fetchOrderDetail], [
    page('/orders', [it('list', R(1, 1, 12, 5), { main: S.fetchOrders }, { after: { go: 'page', to: order.id } }), it('list', R(1, 6, 5, 5), { main: S.fetchOrders }, { title: '좁은 목록' })]),
    page('/admin', [it('list', R(1, 1, 12, 5), { main: S.fetchAdminOrders, bulk: S.updateOrdersStatus }), it('list', R(1, 6, 12, 5), { main: S.fetchOrdersByStatus }, { tuned: { withSearch: false, tabs: S.statusTabs } })]),
    order,
  ]);
  const product = page('/products/[productId]', [it('detail', R(1, 1, 8, 5), { main: S.fetchProduct }), it('form', R(9, 1, 4, 5), { main: S.createReview }), it('list', R(1, 6, 12, 5), { main: S.fetchReviews }, { title: '리뷰' })]);
  add('목록 세트: 전부 받는 목록 · 이어지는 목록 · 주소 값 목록', [S.fetchMemberPhones, S.fetchProducts, S.fetchSortedProducts, S.fetchProduct, S.createReview, S.fetchReviews], [
    page('/phones', [it('list', R(1, 1, 12, 5), { main: S.fetchMemberPhones }), it('list', R(1, 6, 12, 5), { main: S.fetchMemberPhones }, { tuned: { clientPages: false, clientSearch: false } })]),
    page('/products', [it('list', R(1, 1, 12, 5), { main: S.fetchProducts }, { after: { go: 'page', to: product.id } }), it('cards', R(1, 6, 12, 4), { main: S.fetchSortedProducts }, { after: { go: 'page', to: product.id } })]),
    product,
  ]);
  const view = it('detail', R(8, 1, 5, 5), { main: S.fetchNotice, remove: S.deleteNotice });
  const edit = it('form', R(8, 1, 5, 6), { main: S.updateNotice, source: S.fetchNotice });
  const text = { ...S.fetchNotice, fnName: 'fetchNoticeByCode', params: S.fetchNotice.params.map((p) => ({ ...p, type: 'string' })) };
  const coded = it('detail', R(8, 7, 5, 5), { main: text });
  add('같은 페이지에서 고르기: 상세 · 수정 폼 · 글자 ID', [S.fetchNotices, S.fetchNotice, S.deleteNotice, S.updateNotice, text], [
    page('/a', [it('list', R(1, 1, 7, 5), { main: S.fetchNotices }, { after: { go: 'item', to: view.id } }), view]),
    page('/b', [it('list', R(1, 1, 7, 5), { main: S.fetchNotices }, { after: { go: 'item', to: edit.id } }), edit, it('list', R(1, 7, 7, 5), { main: S.fetchNotices }, { after: { go: 'item', to: coded.id } }), coded]),
    page('/c/[noticeId]', [it('detail', R(1, 1, 6, 5), { main: S.fetchNotice, remove: S.deleteNotice }), it('detail', R(7, 1, 6, 5), { main: text })]),
  ]);
  const made = page('/products/[productId]', [it('detail', R(1, 1, 12, 5), { main: S.fetchProduct, remove: S.deleteProduct })]);
  add('저장한 뒤 새 항목으로 · 파일 올리기 · 요약 · 로그인', [S.createProduct, S.fetchProduct, S.deleteProduct, S.updateProduct, S.uploadProductImages, S.fetchDashboardSummary, S.login], [
    page('/new', [it('form', R(1, 1, 12, 5), { main: S.createProduct }, { after: { go: 'page', to: made.id } }), it('login', R(1, 6, 6, 5), { main: S.login })]),
    made,
    page('/products/[productId]/edit', [it('form', R(1, 1, 12, 5), { main: S.updateProduct, source: S.fetchProduct }, { after: { go: 'page', to: made.id }, options: { listPage: made.id } }), it('form', R(1, 6, 12, 5), { main: S.uploadProductImages })]),
    page('/dash', [it('detail', R(1, 1, 12, 5), { main: S.fetchDashboardSummary })]),
  ]);
  const c = (o) => ({ title: "제목 '하나'", text: '여러 줄\n글 {a}', tag: '분류', image: '/images/a.png', imageMobile: '/images/b.png', button: '보기', page: '', ...o });
  const flows = page('/flows', []);
  flows.areas[0].items = [
    it('hero', R(1, 1, 12, 3), {}, { content: [c({ page: flows.id }), c({ title: '둘' })], options: { auto: false, effect: 'fade', arrow: false, pager: 'number', align: 'center', ratio: 'high', full: true } }),
    it('hero', R(1, 4, 12, 3), { main: S.fetchBanners }, { options: { count: '3', pager: 'none' } }),
    it('faq', R(1, 7, 6, 2), {}, { content: [c(), c({ title: '둘', tag: '다른 분류' })] }),
    it('faq', R(7, 7, 6, 2), { main: S.fetchFaqs }),
    it('popup', R(1, 9, 3, 1), {}, { content: [c({ page: flows.id }), c()] }),
    it('popup', R(4, 9, 3, 1), { main: S.fetchBanners }),
    it('cards', R(1, 10, 6, 2), { main: S.fetchNotices }, { options: { count: '3', cols: '3' } }),
    it('cards', R(7, 10, 3, 2), { main: S.fetchNotices }, { options: { count: '3', cols: '3' } }),
  ];
  add('흐름 모듈: 직접 적은 것 · API · 옵션', [S.fetchBanners, S.fetchFaqs, S.fetchNotices], [flows]);
  add('저장 뒤 자기 주소로', [S.fetchNotice, S.updateNotice], [page('/n/[noticeId]', [it('form', R(1, 1, 12, 5), { main: S.updateNotice })])]);
  /* 모듈 M4 */
  const step = (o) => m.newStep({ label: o.param, ...o });
  const opts = (...l) => l.map((x) => (Array.isArray(x) ? { value: x[0], label: x[1], when: x[2] } : { value: x, label: x }));
  const s1 = step({ label: '상태 <b> {a}', param: 'status', options: opts('PAID', "it's") });
  const s2 = step({ param: 'keyword', options: opts(['a', '가', { [s1.id]: 'PAID' }], ['a', '가', { [s1.id]: "it's" }], ['b', '나', { [s1.id]: 'PAID' }]), parents: [{ step: s1.id, param: '' }], multi: true });
  const s3 = step({ param: 'from', look: 'select', options: opts('2026-12-01'), required: true });
  const s4 = step({ param: 'to', look: 'select', options: opts(['2026-12-31', '연말', { [s2.id]: 'a' }]), parents: [{ step: s2.id, param: '' }], required: true });
  const num = { ...S.fetchFacilities, fnName: 'searchFacilities', url: 'POST https://api.example.com/api/v1/facilities/search', method: 'POST', params: [m.emptyParam({ name: 'regionCode', type: 'number', in: 'body', desc: '지역' }), m.emptyParam({ name: 'ids', type: 'number[]', in: 'body', required: false }), m.emptyParam({ name: 'open', type: 'boolean', in: 'body', required: false }), m.emptyParam({ name: 'page', type: 'number', in: 'body', required: false }), m.emptyParam({ name: 'size', type: 'number', in: 'body', required: false })] };
  const n1 = step({ param: 'regionCode', required: true, options: opts('1', '2') });
  const api1 = step({ param: 'regionCode', required: true, multi: true, api: m.apiItemKey(S.fetchRegions), valueKey: 'regionCode', labelKey: 'regionName' });
  const api2 = step({ param: 'serviceCode', required: true, look: 'select', api: m.apiItemKey(S.fetchServices), valueKey: 'serviceCode', labelKey: 'serviceName', parents: [{ step: api1.id, param: 'regionCode' }] });
  const chipView = page('/facilities/[facilityId]', [it('detail', R(1, 1, 12, 5), { main: S.fetchFacility })]);
  add('조건 칩: 직접 적은 연관 · 숫자 · 본문 · API 연관 · 결과 보기', [S.fetchAdminOrders, num, S.fetchFacilities, S.fetchRegions, S.fetchServices, S.fetchFacility], [
    page('/a', [it('chips', R(1, 1, 12, 5), { main: S.fetchAdminOrders }, { steps: [s1, s2, s3, s4], options: { run: 'button' } }), it('chips', R(1, 6, 12, 5), { main: num }, { steps: [n1, step({ param: 'ids', multi: true, options: opts('3', '4') }), step({ param: 'open', options: opts('true', 'false') })], options: { shape: 'cards' } })]),
    page('/u', [it('chips', R(1, 1, 6, 5), { main: S.fetchAdminOrders }, { steps: [s1, s2, s3, s4], options: { run: 'button', url: true } }), it('chips', R(7, 1, 6, 5), { main: num }, { steps: [n1, step({ param: 'ids', multi: true, options: opts('3', '4') })], options: { url: true }, style: { pad: 'lg', tone: 'gray', align: 'stretch', fixed: true } })]),
    page('/w', [it('chips', R(1, 1, 12, 5), { main: S.fetchFacilities }, { steps: [api1, api2], options: { run: 'button', url: true } })]),
    page('/b', [it('chips', R(1, 1, 12, 5), { main: S.fetchFacilities }, { steps: [api1, api2], after: { go: 'page', to: chipView.id } }), it('chips', R(1, 6, 12, 5), { main: S.fetchFacilities }, { steps: [step({ param: 'regionCode', required: true, look: 'select', options: opts('SEOUL') })], options: { url: false } })]),
    chipView,
  ]);
  const whole = { ...S.fetchFaqs, fnName: 'fetchMemos', url: 'GET https://api.example.com/api/v1/memos', domain: 'memo', responseExample: '[{"id":"m1","nickName":null,"content":"글","editable":true}]' };
  const goneMemo = { ...S.deleteNotice, fnName: 'removeMemo', url: 'DELETE https://api.example.com/api/v1/memos/{id}', domain: 'memo', params: [m.emptyParam({ name: 'id', in: 'path' })] };
  const writeMemo = { ...S.createNotice, fnName: 'createMemo', url: 'POST https://api.example.com/api/v1/memos', domain: 'memo', bodyExample: '{"content":"글"}' };
  const reviewed = it('reviews', R(1, 8, 5, 4), { main: S.fetchReviews, create: S.createReview });
  add('댓글: 더 보기 · 페이지 번호 · 전부 받는 목록 · 같은 페이지에서 고르기', [S.fetchReviews, S.createReview, S.fetchFacilityReviews, S.createFacilityReview, S.deleteFacilityReview, whole, goneMemo, writeMemo, S.fetchSortedProducts], [
    page('/p/[productId]', [it('reviews', R(1, 1, 12, 5), { main: S.fetchReviews, create: S.createReview })]),
    page('/f/[facilityId]', [it('reviews', R(1, 1, 6, 5), { main: S.fetchFacilityReviews, create: S.createFacilityReview, remove: S.deleteFacilityReview }), it('reviews', R(7, 1, 6, 5), { main: S.fetchFacilityReviews }, { options: { count: '2' } })]),
    page('/m', [it('reviews', R(1, 1, 12, 5), { main: whole, create: writeMemo, remove: goneMemo }), it('list', R(6, 8, 7, 4), { main: S.fetchSortedProducts }, { after: { go: 'item', to: reviewed.id } }), reviewed]),
  ]);
  const rhf = { flavor: 'rhf', formSteps: [{ title: "첫 '단계'", keys: ['applicantName', 'phone'] }, { title: '둘째', keys: ['useDate', 'agreed'] }, { title: '빈 단계', keys: [] }, { title: '끝', keys: ['request'] }] };
  add('단계 입력: 폼 방식 · 파일 · 내 정보 · 요약', [S.createReservation, S.uploadProductImages, S.createProduct, S.fetchMe, S.updateMe, S.fetchDashboardSummary, S.fetchSalesSummary], [
    page('/r/[facilityId]', [it('steps', R(1, 1, 6, 6), { main: S.createReservation }), it('steps', R(7, 1, 6, 6), { main: S.createReservation }, { tuned: rhf })]),
    page('/i/[productId]', [it('steps', R(1, 1, 6, 6), { main: S.uploadProductImages }), it('steps', R(7, 1, 6, 6), { main: S.uploadProductImages }, { tuned: { flavor: 'rhf' } }), it('steps', R(1, 7, 12, 5), { main: S.createProduct })]),
    page('/me', [it('profile', R(1, 1, 6, 5), { main: S.fetchMe, edit: S.updateMe }), it('profile', R(7, 1, 6, 5), { main: S.fetchMe }), it('form', R(1, 6, 12, 5), { main: S.updateMe, source: S.fetchMe }, { tuned: { flavor: 'rhf' } })]),
    page('/s', [it('summary', R(1, 1, 12, 5), { main: S.fetchSalesSummary }, { options: { chart_dailySales: 'columns', chart_categorySales: 'share', chart_orderStatuses: 'bars' } }), it('summary', R(1, 6, 6, 5), { main: S.fetchSalesSummary }, { options: { cards: false, chart_dailySales: '-', chart_categorySales: '-' } }), it('summary', R(7, 6, 6, 5), { main: S.fetchDashboardSummary })]),
  ]);
  const inner = it('detail', R(1, 1, 1, 1), { main: S.fetchNotice });
  add('내용 탭: 상세 · 후기 · 블록 · 같은 탭 둘', [S.fetchNotice, S.fetchNotices, S.fetchFaqs, S.createNotice], [
    page('/t/[noticeId]', [it('tabs', R(1, 1, 6, 5), {}, { tabs: [m.newTab("설명 '하나'", [inner, m.newBlockModule('notice')]), m.newTab('질문', [it('faq', R(1, 1, 1, 1), { main: S.fetchFaqs }, { title: '질문 {a}' })])] }), it('tabs', R(7, 1, 6, 5), {}, { tabs: [m.newTab('목록', [it('list', R(1, 1, 1, 1), { main: S.fetchNotices })]), m.newTab('쓰기', [it('form', R(1, 1, 1, 1), { main: S.createNotice }), it('cards', R(1, 1, 1, 1), { main: S.fetchNotices })])] })]),
  ]);
  /* 모듈 M5 */
  const E = m.emptyParam;
  const body = (name, o = {}) => E({ name, in: 'body', ...o });
  const phoneApis = { send: S.sendPhoneCode, check: S.verifyPhoneCode };
  // 숫자 번호 · 응답 없는 확인 · 하이픈 예시 · 정해 둔 값
  const sendPlain = { ...S.sendPhoneCode, fnName: 'requestOtp', url: 'POST https://api.example.com/api/v1/otp', params: [], bodyExample: '{"mobileNo":"010-1234-5678","channel":"SMS"}', responseKind: 'void', responseExample: '' };
  const checkPlain = { ...S.verifyPhoneCode, fnName: 'confirmOtp', url: 'POST https://api.example.com/api/v1/otp/confirm', params: [body('otp', { type: 'number' })], responseKind: 'void', responseExample: '' };
  const numPhone = { ...S.sendPhoneCode, fnName: 'sendNumber', url: 'POST https://api.example.com/api/v1/sms', params: [body('phoneNumber', { type: 'number' }), body('test', { type: 'boolean' })], responseExample: '{"seq":3,"ttl":60}' };
  const numCheck = { ...S.verifyPhoneCode, fnName: 'verifySms', url: 'PUT https://api.example.com/api/v1/sms', method: 'PUT', params: [body('seq', { type: 'number' }), body('authNumber')], responseExample: '{"success":true}' };
  const loginPage = page('/login', [it('login', R(1, 1, 6, 5), { main: S.login })]);
  add('휴대폰 인증: 세 가지 모양', [...Object.values(phoneApis), sendPlain, checkPlain, numPhone, numCheck, S.login], [
    page('/v', [it('phone', R(1, 1, 6, 3), phoneApis, { after: { go: 'page', to: loginPage.id } }), it('phone', R(7, 1, 6, 3), { send: sendPlain, check: checkPlain }, { options: { x_send_channel: "S'MS", seconds: '60', digits: '4' } }), it('phone', R(1, 4, 6, 3), { send: numPhone, check: numCheck }, { options: { x_send_test: 'false' } })]),
    loginPage,
  ]);
  const confirmBody = { ...S.signUp, fnName: 'registerMember', url: 'POST https://api.example.com/api/v1/register', params: [body('email', { rules: { format: 'email' } }), body('password'), body('passwordConfirm'), body('termsAgreed', { type: 'boolean' }), body('marketingAgreed', { type: 'boolean', required: false })], responseKind: 'void', responseExample: '' };
  const dupPost = { ...S.checkLoginId, fnName: 'existsEmail', url: 'POST https://api.example.com/api/v1/members/exists', method: 'POST', purpose: 'mutation', params: [body('email')], responseExample: '{"duplicated":false}' };
  const dupVoid = { ...S.checkLoginId, fnName: 'checkNickname', url: 'GET https://api.example.com/api/v1/members/ids/{loginId}', params: [E({ name: 'loginId', in: 'path' })], responseKind: 'void', responseExample: '' };
  const change = { ...S.resetPassword, fnName: 'changePassword', url: 'PUT https://api.example.com/api/v1/members/me/password', method: 'PUT', params: [body('currentPassword'), body('newPassword')] };
  add('회원가입 · 비밀번호: 확인 모두 · 확인칸이 있는 본문 · 폼 방식', [S.signUp, S.checkLoginId, ...Object.values(phoneApis), confirmBody, dupPost, dupVoid, change, S.resetPassword], [
    page('/j', [it('signup', R(1, 1, 6, 8), { main: S.signUp, unique: S.checkLoginId, ...phoneApis }), it('signup', R(7, 1, 6, 8), { main: S.signUp, unique: S.checkLoginId, ...phoneApis }, { tuned: { flavor: 'rhf' } })]),
    page('/r', [it('signup', R(1, 1, 6, 8), { main: confirmBody, unique: dupPost }), it('signup', R(7, 1, 6, 8), { main: confirmBody, unique: dupPost }, { tuned: { flavor: 'rhf' }, options: { uniqueWhen: '-' } })]),
    page('/k', [it('signup', R(1, 1, 6, 8), { main: S.signUp, unique: dupVoid }, { options: { terms: false } }), it('signup', R(7, 1, 6, 8), { main: S.signUp })]),
    page('/p', [it('password', R(1, 1, 6, 5), { main: change }), it('password', R(7, 1, 6, 5), { main: S.resetPassword, ...phoneApis }, { options: { x_send_purpose: 'RESET_PASSWORD' } }), it('password', R(1, 6, 6, 5), { main: change }, { tuned: { flavor: 'rhf' } })]),
  ]);
  const cartRow = { ...S.fetchCartItems, fnName: 'fetchBasket', url: 'GET https://api.example.com/api/v1/basket', domain: 'basket', responseExample: '{"items":[{"id":"c1","name":null,"thumbnailUrl":"https://example.com/a.png","unitPrice":1000,"totalPrice":2000,"qty":null},{"id":"c2","name":"나","thumbnailUrl":null,"unitPrice":1000,"totalPrice":2000,"qty":2}]}' };
  const cartGone = { ...S.deleteCartItem, fnName: 'removeBasketItem', url: 'DELETE https://api.example.com/api/v1/basket/{id}', domain: 'basket', params: [E({ name: 'id', in: 'path' })] };
  const goods = page('/g', [it('list', R(1, 1, 12, 5), { main: S.fetchSortedProducts })]);
  const cartApis = { main: S.fetchCartItems, update: S.updateCartItem, remove: S.deleteCartItem };
  const cartPage = page('/c', [it('cart', R(1, 1, 12, 5), cartApis, { options: { orderPage: goods.id, shopPage: goods.id } }), it('cart', R(1, 6, 12, 5), { main: cartRow, remove: cartGone })]);
  add('장바구니: 모두 · 비어 있을 수 있는 값 · 보기만', [...Object.values(cartApis), cartRow, cartGone, S.fetchSortedProducts], [cartPage, goods, page('/e', [it('cart', R(1, 1, 12, 5), { main: S.fetchCartItems })])]);
  const cartOut = m.generateSite(inputs.at(-1).input, m.defaultModuleSettings(), 3, { kit: 'sharedui' }, 'fsd').files.map((f) => f.code).join('\n');
  has('장바구니: 그 페이지만 하단 메뉴를 숨김', (cartOut.match(/hide: \['bottom'\]/g) ?? []).length === 2, (cartOut.match(/hide: .*/g) ?? []).join());
  has('장바구니: 줄 합계(totalPrice)가 아니라 한 개 값으로', !cartOut.includes('row.totalPrice') && cartOut.includes('row.unitPrice'));
  /* 스크롤할 때 — 푸터 · 하단 메뉴 */
  {
    const v = m.MODULE_SAMPLES.find((s) => /^공통 틀만/.test(s.name)).input();
    const { mobile, pc } = v.frame.bottom;
    const F = (name, footer, bottom, o = {}) => inputs.push({ name: `스크롤: ${name}`, input: { ...v, frame: { ...v.frame, footer: { ...v.frame.footer, scroll: footer }, bottom, ...o } } });
    F('푸터 · 하단 모두 고정', 'fixed', { on: true, scroll: 'fixed', mobile, pc });
    F('푸터 숨김 · 하단 모바일만 숨김', 'hide', { on: true, scroll: 'hide', mobile, pc: [] });
    F('푸터 숨김 · 하단 PC 만 고정 안 함', 'hide', { on: true, scroll: 'static', mobile: [], pc }, { header: { ...v.frame.header, scroll: 'fixed' } });
    F('푸터 고정 · 하단 적어 둔 채 끔', 'fixed', { on: false, mobile, pc }, { header: { ...v.frame.header, on: false } });
    const files = (i) => m.generateSite(inputs.at(i).input, m.defaultModuleSettings(), 3, { kit: 'sharedui' }, 'fsd').files;
    has('하단 메뉴 끄기: 만들지 않음', !files(-1).some((f) => /BottomMenu/.test(f.path + f.code)) && !files(-1).some((f) => /useHideOnScroll/.test(f.path)));
    has('스크롤: 고정이면 숨기는 훅을 쓰지 않음', !files(-4).filter((f) => /Footer|BottomMenu/.test(f.path)).some((f) => /useHideOnScroll/.test(f.code)));
    has('하단 메뉴 켜기: 비어 있으면 메뉴로 채움 · 끄면 남김', (() => { const none = { ...v, frame: { ...v.frame, bottom: { mobile: [], pc: [] } } }; const on = m.toggleBottom(none, true); const off = m.toggleBottom(on, false); return on.frame.bottom.mobile.length > 0 && !m.validateSite(on).length && off.frame.bottom.mobile.length === on.frame.bottom.mobile.length && off.frame.bottom.on === false; })());
    has('페이지 지우기: 하단 메뉴 설정은 남김', (() => { const x = m.removePage(inputs.at(-1).input, v.pages.at(-1).id).frame.bottom; return x.on === false; })());
    has('하단 메뉴: 켜고 비우면 알림', m.validateSite({ ...v, frame: { ...v.frame, bottom: { on: true, mobile: [], pc: [] } } }).some((e) => /하단 메뉴/.test(e)));
  }
  /* 알림창 · 확인창 · 오늘 하루 보지 않기 */
  const next = page('/next', []);
  const say = (def, y, options, o) => it(def, R(1, y, 3, 1), {}, { content: [c({ title: "'하나' <b>", text: '두\n줄' })], options, ...o });
  add('창: 들어오면 · 버튼 · 이동 · 오늘 보지 않기 · 겹침', [S.fetchNotice], [
    next,
    page('/w1', [say('alert', 1, {}), say('confirm', 1, { today: true, ok: "예 '네'", cancel: '아니오', okPage: next.id, cancelPage: next.id }), say('popup', 1, { today: false }), say('alert', 1, { today: true }), it('faq', R(1, 1, 12, 3), {}, { content: [c()] })]),
    page('/w2/[noticeId]', [say('alert', 1, { open: 'button', button: '안내 "보기" {a}', okPage: next.id }), say('confirm', 2, { open: 'button', button: '지우기' }), it('detail', R(1, 4, 12, 4), { main: S.fetchNotice })]),
  ]);
  const wins = m.generateSite(inputs.at(-1).input, m.defaultModuleSettings(), 3, { kit: 'sharedui' }, 'fsd').files.map((f) => f.code).join('\n');
  has('창: 오늘 보지 않기를 끈 공지 · 켠 알림', wins.includes('canHideToday={false}') && / canHideToday[ />]/.test(wins));
  has('창: 버튼으로 여는 창은 버튼 글자가 있어야', /버튼의 글자/.test(m.validateSite(site([], [page('/a', [say('alert', 1, { open: 'button' })])])).join()));
  /* 조합 모듈 — 놓을 수 있는 API 전부 × 모양 × 부품 순서 */
  {
    const looks = ['thumb', 'row', 'text'];
    const orders = ['search,tabs,count,list,pages', 'pages,list,count,tabs,search', 'list', 'tabs,list,pages', 'search,list'];
    const openEnd = { ...S.fetchNotices, fnName: 'fetchFeed', url: 'GET https://api.example.com/api/v1/feeds', domain: 'feed', schema: undefined, responseExample: '{"items":[{"id":1,"title":null,"summary":"글","thumbnailUrl":null,"price":null,"status":"OPEN"}],"hasNext":true}' };
    const offset = { ...openEnd, fnName: 'fetchFeedByOffset', url: 'GET https://api.example.com/api/v1/feeds-offset', params: [E({ name: 'offset', type: 'number' }), E({ name: 'limit', type: 'number' }), E({ name: 'keyword', required: false }), E({ name: 'type', type: 'number', enum: [1, 2] })], responseExample: '{"items":[{"id":1,"title":"글"}],"total":3}' };
    const v0 = m.defaultModuleInput();
    const ok = [...new Map([...Object.values(S), whole, openEnd, offset].filter((a) => a && a.fnName).map((a) => [m.apiItemKey(a), a])).values()].filter((a) => !m.apiReason({ ...v0, apis: {} }, m.newItem('custom'), 'main', a));
    has('조합 모듈: 놓을 수 있는 목록 API', ok.length >= 8, ok.map((a) => a.fnName).join());
    const seen = { search: 0, tabs: 0, count: 0, pages: 0 };
    for (const a of ok) for (const k of Object.keys(seen)) if (!m.partReason(a, k)) seen[k]++;
    has('조합 모듈: 부품마다 되는 API 가 있음', Object.values(seen).every((n) => n > 0), JSON.stringify(seen));
    const to = page('/notices/[noticeId]', []);
    add(`조합 모듈: 목록 API ${ok.length}개`, [...ok, S.fetchNotices], [
      to,
      ...[0, 1].map((t) => page(`/c${t}`, ok.map((a, i) => it('custom', R(1 + (i % 2) * 6, 1 + Math.floor(i / 2), 6, 1), { main: a }, { options: { look: looks[(i + t) % 3], parts: orders[(i + t * 2) % 5], count: String(5 + i), cols: String(2 + (i % 3)) } })))),
      page('/link', looks.map((look, i) => it('custom', R(1, 1 + i * 3, 12, 3), { main: S.fetchNotices }, { options: { look, parts: orders[0], f_text: i ? '-' : '' }, after: { go: 'page', to: to.id } }))),
    ]);
  }
  /* 알맞은 API — 새로 놓을 때의 처음 값 */
  {
    const v0 = m.defaultModuleInput();
    const list = m.apiChoices({});
    has('API 후보: 저장한 것이 없으면 모두 예시', list.length > 20 && list.every((x) => x.example));
    const best = (def, url = '/', choices = list) => { const p = m.newPage(url, '쪽'); const r = m.withBest({ ...v0, pages: [p] }, p, m.newItem(def), choices); return [r.item, r.apis]; };
    const name = (def, url, slot = 'main', choices) => { const [i, apis] = best(def, url, choices); return apis[i.apis[slot]]?.fnName ?? ''; };
    const want = { 'login /login': 'login', 'signup /join': 'signUp', 'cart /cart': 'fetchCartItems', 'profile /me': 'fetchMe', 'summary /admin': /Summary$/, 'password /password': /[pP]assword/, 'list /notices': 'fetchNotices', 'list /products': /Products$/, 'detail /products/[productId]': 'fetchProduct', 'detail /notices/[noticeId]': 'fetchNotice', 'reviews /products/[productId]': 'fetchReviews', 'reviews /facilities/[facilityId]': 'fetchFacilityReviews', 'custom /notices': 'fetchNotices', 'chips /facilities': 'fetchFacilities', 'form /notices/new': 'createNotice', 'form /notices/[noticeId]/edit': 'updateNotice', 'steps /reservations': 'createReservation' };
    for (const [k, w] of Object.entries(want)) { const got = name(...k.split(' ')); has(`알맞은 API: ${k}`, w instanceof RegExp ? w.test(got) : got === w, got || '없음'); }
    has('알맞은 API: 인증은 발송 · 확인 모두', name('phone', '/v', 'send') === 'sendPhoneCode' && name('phone', '/v', 'check') === 'verifyPhoneCode', `${name('phone', '/v', 'send')} ${name('phone', '/v', 'check')}`);
    has('알맞은 API: 직접 적는 모듈은 예시로 채우지 않음', ['hero', 'faq', 'popup', 'alert'].every((d) => !Object.keys(best(d)[1]).length));
    const mineFirst = [...list.filter((x) => x.api.fnName !== 'fetchBanners'), { api: S.fetchBanners, example: false }];
    has('알맞은 API: 직접 적는 모듈도 이름이 맞는 내 API 가 있으면', name('hero', '/', 'main', mineFirst) === 'fetchBanners');
    has('알맞은 API: 이름이 다른 내 API 로 채우지 않음', !Object.keys(best('faq', '/', mineFirst)[1]).length);
    has('알맞은 API: 예시보다 내 API', name('list', '/notices', 'main', [...list.filter((x) => x.api.fnName !== 'fetchOrders'), { api: S.fetchOrders, example: false }]) === 'fetchOrders');
    for (const def of ['list', 'detail', 'cards', 'hero', 'faq', 'popup', 'login', 'signup', 'phone', 'password', 'profile', 'form', 'steps', 'cart', 'custom', 'reviews', 'summary', 'chips']) {
      const p = m.newPage('/products/[productId]', '쪽');
      const slot = def === 'phone' ? 'send' : 'main';
      const ranked = m.rankApis({ ...v0, pages: [p] }, p, m.newItem(def), slot, list);
      has(`추천: ${def} 는 맞는 것이 앞`, ranked.findIndex((x) => x.why) === -1 || !ranked.slice(ranked.findIndex((x) => x.why)).some((x) => !x.why));
      has(`추천: ${def} 는 셋까지 · 맞지 않는 것은 없음`, m.recommended(ranked).size <= 3 && ranked.every((x) => !x.why || !m.recommended(ranked).has(m.apiItemKey(x.api))));
    }
  }
  for (const x of inputs) has(`경우 "${x.name}" 입력 검사 통과`, !m.validateSite(x.input).length, m.validateSite(x.input).join(' / '));

  // 이을 수 없는 것은 이유와 함께 막는다
  const errs = (apis, pages) => m.validateSite(site(apis, pages)).join(' / ');
  const no = (name, re, apis, pages) => has(`막기: ${name}`, re.test(errs(apis, pages)), errs(apis, pages) || '통과함');
  no('API 없음', /목록 API를 고르세요/, [], [page('/a', [it('list', R(1, 1, 12, 5), {})])]);
  no('항목을 받을 곳 없음', /받을 곳이 없습니다/, [S.fetchNotice], [page('/a', [it('detail', R(1, 1, 12, 5), { main: S.fetchNotice })])]);
  no('목록 자리에 상세', /목록을 돌려주는/, [S.fetchNotice], [page('/a', [it('list', R(1, 1, 12, 5), { main: S.fetchNotice })])]);
  no('다른 항목을 지우는 API', /다른 항목/, [S.fetchNotice, S.deleteProduct], [page('/a/[noticeId]', [it('detail', R(1, 1, 12, 5), { main: S.fetchNotice, remove: S.deleteProduct })])]);
  no('주소 값 없는 페이지로 행 열기', /항목 값/, [S.fetchNotices], (() => { const t = page('/b', []); return [page('/a', [it('list', R(1, 1, 12, 5), { main: S.fetchNotices }, { after: { go: 'page', to: t.id } })]), t]; })());
  no('응답에 새 ID 가 없음', /저장 응답에/, [{ ...S.createNotice, responseExample: '{"ok":true}' }], (() => { const t = page('/b/[noticeId]', []); return [page('/a', [it('form', R(1, 1, 12, 5), { main: S.createNotice }, { after: { go: 'page', to: t.id } })]), t]; })());
  no('내용 없음', /내용을 하나 이상/, [], [page('/a', [it('hero', R(1, 1, 12, 3), {})])]);
  no('경로 값이 필요한 카드 목록', /경로 값/, [S.fetchReviews], [page('/a/[productId]', [it('cards', R(1, 1, 12, 3), { main: S.fetchReviews })])]);

  const chipsOf = (steps, main = S.fetchFacilities, apis = [S.fetchFacilities, S.fetchServices]) => [apis, [page('/a', [it('chips', R(1, 1, 12, 5), { main }, { steps })])]];
  no('조건 없음', /조건을 하나 이상/, ...chipsOf([]));
  no('조건 여섯 개', /다섯 개까지/, ...chipsOf(Array.from({ length: 6 }, (_, i) => step({ param: `p${i}`, options: opts('a') }))));
  no('결과 API 의 필수 값을 정하는 조건 없음', /regionCode.*정하는 조건이 없습니다/, ...chipsOf([step({ param: 'serviceCode', options: opts('a') })]));
  no('필수 값인데 골라야 함이 꺼짐', /꼭 골라야 함/, ...chipsOf([step({ param: 'regionCode', options: opts('a') })]));
  no('선택지 API 의 필수 값을 잇지 않음', /앞 조건에서 이어 주세요/, ...chipsOf([step({ param: 'regionCode', required: true, options: opts('a') }), { ...api2, parents: [] }]));
  no('뒤 조건에 기댐', /앞에 있는 조건에만/, ...chipsOf([{ ...api2, parents: [{ step: 'z', param: 'regionCode' }] }, step({ id: 'z', param: 'regionCode', required: true, options: opts('a') })]));
  no('조건 칩 둘이 같은 이름을 주소에', /주소에 담을 이름이 겹칩니다/, [S.fetchFacilities], [page('/a', [1, 6].map((y) => it('chips', R(1, y, 12, 5), { main: S.fetchFacilities }, { steps: [step({ param: 'regionCode', required: true, options: opts('a') })], options: { url: true } })))]);
  no('탭 하나 · 빈 탭', /두 개 이상.*모듈을 하나 이상/, [], [page('/a', [it('tabs', R(1, 1, 12, 5), {}, { tabs: [m.newTab('하나')] })])]);
  no('탭 안의 탭', /탭 안에 넣을 수 없습니다/, [], [page('/a', [it('tabs', R(1, 1, 12, 5), {}, { tabs: [m.newTab('하나', [m.newItem('tabs')]), m.newTab('둘', [m.newBlockModule('notice')])] })])]);
  no('탭 안 모듈의 오류', /받을 곳이 없습니다/, [S.fetchNotice], [page('/a', [it('tabs', R(1, 1, 12, 5), {}, { tabs: [m.newTab('하나', [inner]), m.newTab('둘', [m.newBlockModule('notice')])] })])]);
  no('쓰기 API 가 항목을 받을 곳 없음', /쓰기 API/, [whole, S.createReview], [page('/a', [it('reviews', R(1, 1, 12, 5), { main: whole, create: S.createReview })])]);
  no('다른 정보를 고치는 API', /고치는 API/, [S.fetchMe, S.updateNotice], [page('/a', [it('profile', R(1, 1, 12, 5), { main: S.fetchMe, edit: S.updateNotice })])]);
  no('숫자 없는 요약', /숫자로 보일/, [{ ...S.fetchMe, fnName: 'fetchName', url: 'GET https://api.example.com/api/v1/name', schema: undefined, responseExample: '{"name":"a"}' }], [page('/a', [it('summary', R(1, 1, 12, 5), { main: { ...S.fetchMe, fnName: 'fetchName', url: 'GET https://api.example.com/api/v1/name' } })])]);
  const one = (def, apis, o) => [Object.values(apis), [page('/a', [it(def, R(1, 1, 12, 5), apis, o)])]];
  no('인증: 발송만', /인증번호 확인 API/, ...one('phone', { send: S.sendPhoneCode }));
  no('인증: 정해 둘 값이 빔', /channel: 보낼 값을/, ...one('phone', { send: sendPlain, check: checkPlain }));
  no('가입: 인증 API 가 하나', /둘 다 골라야/, ...one('signup', { main: S.signUp, send: S.sendPhoneCode }));
  no('가입: 이을 칸이 없음', /인증을 이을 수 없습니다/, ...one('signup', { main: confirmBody, ...phoneApis }));
  no('가입: 비밀번호 없는 API', /비밀번호로 보이는/, ...one('signup', { main: S.createOrder }));
  no('가입: 중복 확인이 값을 둘 받음', /글자 하나/, ...one('signup', { main: S.signUp, unique: S.verifyPhoneCode }));
  no('장바구니: 수량이 없는 목록', /수량 · 값/, ...one('cart', { main: S.fetchFaqs }));
  no('장바구니: 수량을 보내지 않는 변경', /수량을 보내는/, ...one('cart', { main: S.fetchCartItems, update: S.updateNotice }));
  const two = it('tabs', R(1, 1, 12, 5), {}, { tabs: [m.newTab('하나', [inner])] });
  const dup = m.cloneItem(two);
  has('복사: 탭 안의 모듈도 새 id', dup.id !== two.id && dup.tabs[0].id !== two.tabs[0].id && dup.tabs[0].items[0].id !== inner.id);
  const pruned = m.pruneApis(site([S.fetchRegions, S.fetchServices, S.fetchFacilities, S.fetchNotice], chipsOf([api1, api2])[1]));
  has('안 쓰는 API 빼기: 선택지 API 는 남김', Object.keys(pruned.apis).length === 3 && !pruned.apis[m.apiItemKey(S.fetchNotice)]);

  // 페이지 묶음
  const { value } = m.addBundle(m.defaultModuleInput(), m.bundleOf(S.fetchNotices, m.NOTICE_APIS), '공지');
  has('페이지 묶음: 목록 · 등록 · 상세 · 수정', value.pages.slice(1).map((p) => p.url).join() === '/notices,/notices/new,/notices/[noticeId],/notices/[noticeId]/edit' && !m.validateSite(value).length, m.validateSite(value).join(' / '));
  const twice = m.addBundle(value, m.bundleOf(S.fetchNotices, m.NOTICE_APIS), '공지 2').value;
  has('페이지 묶음: 두 번 넣으면 주소를 바꿈', twice.pages.some((p) => p.url === '/notices-2') && !m.validateSite(twice).length, m.validateSite(twice).join(' / '));
  has('페이지 묶음: 목록만 있어도', m.bundleOf(S.fetchOrders, [S.fetchOrders]).detail === null);

  // 1단계 — 쌓아 둔 같은 도메인도 함께, 변경 뒤 다시 불러오기
  const own = site([S.fetchNotices, S.updateNotice], []);
  const all = m.siteApis(own, [...m.NOTICE_APIS, S.fetchProducts]);
  has('함께 만드는 API: 같은 도메인만 더함', all.length === 5 && !all.some((a) => a.domain === 'product'));
  has('변경 뒤 다시 불러오기 채움', all.find((a) => a.fnName === 'updateNotice').invalidateKeys === 'fetchNotices, fetchNotice', all.find((a) => a.fnName === 'updateNotice').invalidateKeys);
}
const RANK = { shared: 0, entities: 1, features: 2, widgets: 3, pages: 4, app: 5 };
const cases = [];
for (const rule of m.STRUCTURES)
  for (const it of inputs)
    for (const level of [1, 2, 3, 4, 5])
      for (const kit of ['sharedui', 'tailwind']) {
        const name = `${rule.id} │ ${it.name} / L${level} / ${kit}`;
        const { files } = m.moduleFiles(it.input, m.defaultModuleSettings(), level, { kit }, rule.id, { stack: [], apiSettings: m.defaultApiSettings() });
        const paths = files.map((f) => f.path);
        const mine = new Set(m.generateSite(it.input, m.defaultModuleSettings(), level, { kit }, rule.id).files.map((f) => f.path));
        has(`${name}: 경로가 겹치지 않음`, new Set(paths).size === paths.length);
        has(`${name}: 페이지마다 라우트 파일`, paths.filter((p) => /\(site\)\/.*page\.tsx$/.test(p)).length === it.input.pages.length);
        for (const f of files) {
          // 3단계 화면은 페이지(클라이언트)가 불러 스스로 적지 않는다
          if (/\b(use(State|Effect|Router|Params|Pathname|Ref))\(/.test(f.code) && !f.path.endsWith('.ts') && mine.has(f.path)) has(`${name} · ${f.path}: 'use client'`, f.code.startsWith("'use client';"));
          if (/export const metadata/.test(f.code)) has(`${name} · ${f.path}: metadata 는 서버 파일에만`, !/use client/.test(f.code));
          for (const [, a, b] of f.code.matchAll(/^import (?:\{ ([^}]+) \}|(\w+)) from/gm)) for (const x of (a ? a.split(',') : [b]).map((t) => t.trim().replace(/^type /, ''))) has(`${name} · ${f.path}: 쓰지 않는 import ${x}`, (f.code.match(new RegExp(`\\b${x}\\b`, 'g')) ?? []).length > 1);
          for (const [, spec] of f.code.matchAll(/from '((?:@\/|\.)[^']+)'/g)) {
            if (/^@\/shared\/(ui\/sharedUI|api$)/.test(spec)) continue;
            has(`${name} · ${f.path}: ${spec} 파일이 있음`, !!m.resolveSpec(f.path, spec, (p) => paths.includes(p)));
            const from = /^app\//.test(f.path) ? 'app' : /^src\/(\w+)\//.exec(f.path)?.[1];
            const [, layer, , deep] = /^@\/(\w+)\/([^/]+)(\/.+)?$/.exec(spec) ?? [];
            if (rule.id === 'fsd' && layer) has(`${name} · ${f.path}: 아래 계층의 공개 API 만 (${spec})`, RANK[layer] < RANK[from] && (layer === 'shared' || !deep));
          }
        }
        if (level >= 3) for (const f of files) if (!/site\.(routes|menu)\.ts$|routes\.check/.test(f.path)) has(`${name} · ${f.path}: 주소 글자는 한 곳에만`, !/(href|push)[=({]+['"`]\/(?!['"`])/.test(f.code));
        const dir = join(out, 'cases', `k${String(cases.length).padStart(4, '0')}`);
        for (const f of files) write(join(dir, f.path), f.code.replace(/(from )'((?:@\/|\.)[^']+)'/g, (all, from, spec) => {
          const to = m.resolveSpec(f.path, spec, (p) => paths.includes(p));
          return to ? `${from}'${m.relativeSpec(f.path, to)}'` : all;
        }));
        if (process.argv.includes('--print')) for (const f of files) console.log(`\n===== ${name} / ${f.path} =====\n${f.code}`);
        cases.push({ name, dir, level, structure: rule.id, files, input: it.input });
      }
writeFileSync(join(out, 'index.txt'), cases.map((c) => `${c.dir}  ←  ${c.name}`).join('\n'));
write(join(out, 'stubs/next.d.ts'), [
  "declare module 'next' { export interface Metadata { title?: string | { default: string; template: string }; description?: string } }",
  "declare module 'next/navigation' {",
  '  export function useRouter(): { push(href: string): void; replace(href: string, options?: { scroll?: boolean }): void; back(): void; refresh(): void };',
  '  export function usePathname(): string | null;',
  '  export function useSearchParams(): URLSearchParams | null;',
  '  export function useParams<T extends Record<string, string | string[]> = Record<string, string | string[]>>(): T | null;',
  '}',
  "declare module 'next/dynamic' {",
  "  import type { ComponentType, ReactNode } from 'react';",
  '  export default function dynamic<P = object>(loader: () => Promise<ComponentType<P> | { default: ComponentType<P> }>, options?: { loading?: () => ReactNode; ssr?: boolean }): ComponentType<P>;',
  '}',
].join('\n'));
write(join(out, 'shared/api/index.ts'), "import ky, { type KyInstance } from 'ky';\nexport default function apiClient(): KyInstance {\n  return ky.create({ prefixUrl: '/' });\n}\n");
console.log(`   · 모듈 조립: 사이트 ${inputs.length}개 × 레벨 · UI 키트 · 폴더 구조 → ${cases.length}개 조합`);
const typed = await tscParts({
  root, out, dirs: cases.map((c) => c.dir), parts: 4, atOnce: 4,
  compilerOptions: {
    target: 'ES2022', module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true, noEmit: true, skipLibCheck: true,
    types: ['node', 'react'], typeRoots: [join(root, 'node_modules/@types')], baseUrl: '.',
    paths: { '@/shared/api': ['shared/api/index.ts'], '@/shared/ui/sharedUI/*': [join(root, 'src/shared/ui/sharedUI/*')], 'next/link': [join(root, 'src/shared/lib/next-link.tsx')] },
  },
  include: ['shared/**/*', 'stubs/*.d.ts'],
});
has(`생성 코드 타입 (케이스 목록 ${join(out, 'index.txt')})`, typed);

/* ───────── 메뉴의 주소 판단 · 주소 점검 실행 ───────── */
for (const c of cases.filter((x) => x.level === 5 && x.structure === 'fsd' && x.input.frame)) {
  const run = async (suffix) => {
    const f = c.files.find((x) => x.path.endsWith(suffix));
    const outfile = join(out, 'run', `${c.dir.split(/[\\/]/).pop()}-${suffix}.mjs`);
    await build({ entryPoints: [join(c.dir, f.path)], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error' });
    return import(pathToFileURL(outfile).href);
  };
  const got = (await run('site.routes.check.ts')).checkSiteRoutes();
  has(`${c.name}: 주소 점검 통과`, got.length === 0, got.join(' / '));
  const menu = await run('site.menu.ts');
  for (const p of c.input.pages) has(`${c.name}: ${p.url} 의 페이지`, menu.pageOf(p.url.replace(/\[[^\]]+\]/, '7'))?.url === p.url);
  has(`${c.name}: 없는 주소`, menu.pageOf('/no/such/page') === undefined && !menu.isUnder('/about', '/') && menu.isUnder('/about/x', '/about') && !menu.isUnder('/about-us', '/about'));
  if (c.input.pages.some((p) => p.url === '/about/history') && c.input.frame.menu.some((x) => x.children.length)) has(`${c.name}: 하위 메뉴 경로`, menu.trailOf('/about/history').map((x) => x.label).join('>') === '회사 소개>걸어온 길' && menu.trailOf('/about').map((x) => x.label).join('>') === '회사 소개>인사말', menu.trailOf('/about').map((x) => x.label).join('>'));
}

if (fails.length) {
  console.log(`   ✘ 모듈 조립 검사 실패 ${fails.length}건`);
  for (const f of fails.slice(0, 40)) console.log(`   - ${f}`);
  process.exit(1);
}
console.log(`   ✔ 모듈 조립 검사 ${checks}개 통과`);
