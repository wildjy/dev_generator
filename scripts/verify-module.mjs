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
    "export { generateSite } from './features/module-codegen/lib/site';",
    "export { validateSite, urlError, pageErrors } from './features/module-codegen/lib/validate';",
    "export * from './features/module-codegen/model/defaults';",
    "export { removePage, moved } from './features/module-codegen/model/edit';",
    "export * from './features/module-codegen/lib/canvas';",
    "export { newBlockModule, newItem, PALETTE } from './features/module-codegen/model/modules';",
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
  const B = m.PAGE_BOUNDS;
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

/* ───────── 입력 검사 · 페이지 지우기 ───────── */
{
  for (const u of ['/', '/a', '/a-b/c_1', '/products/[productId]', '/a/[id]/edit']) has(`주소 맞음 ${u}`, !m.urlError(u), m.urlError(u));
  for (const u of ['', 'a', '/a/', '/한글', '/a b', '/[a]/[b]', '/[a', '//a', '/a?b=1', '/[1a]']) has(`주소 틀림 "${u}"`, !!m.urlError(u));
  const P = (...urls) => urls.map((u, i) => m.newPage(u, `쪽${i}`));
  has('주소 겹침', m.pageErrors(P('/a', '/a')).length === 1 && m.pageErrors(P('/a/[x]', '/a/[y]')).some((e) => /겹칩니다/.test(e)));
  has('같은 자리의 값 이름', m.pageErrors(P('/a/[x]', '/a/[y]/edit')).some((e) => /하나로 맞추세요/.test(e)) && !m.pageErrors(P('/a/[x]', '/a/[x]/edit', '/b/[y]')).length);
  has('기본 입력은 통과', !m.validateSite(m.defaultModuleInput()).length, m.validateSite(m.defaultModuleInput()).join());
  const v = m.MODULE_SAMPLES[0].input();
  for (const s of m.MODULE_SAMPLES) has(`예시 "${s.name}" 통과`, !m.validateSite(s.input()).length, m.validateSite(s.input()).join(' / '));
  for (const p of v.pages) {
    const next = m.removePage(v, p.id);
    has(`페이지 지우기: ${p.title} 뒤에도 메뉴가 바름`, !m.validateSite(next).length && !JSON.stringify(next).includes(p.id), m.validateSite(next).join(' / '));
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
  const v = m.MODULE_SAMPLES[0].input();
  const F = (frame) => ({ ...v, frame: { ...v.frame, ...frame } });
  inputs.push({ name: '기본 입력', input: m.defaultModuleInput() });
  inputs.push({ name: '블록 전부 · 간격 · 순서 · 낮은 격자', input: { ...m.defaultModuleInput(), ...(() => {
    const area = (y, tag, items) => ({ ...m.newArea({ x: 1, y, w: 12, h: 4 }, `영역 */ "${y}" {a}`, tag), items });
    const bs = m.PALETTE.filter((x) => x.key.startsWith('block-')).map((x) => x.make());
    const home = { ...m.defaultModuleInput().pages[0], gap: 'lg', gridFrom: 'lg', areas: [area(1, 'aside', bs.slice(0, 4).map((b, i) => ({ ...b, at: { x: 1 + i * 3, y: 1, w: 3, h: 4 }, mobile: { order: 4 - i } }))), area(5, 'header', bs.slice(4).map((b, i) => ({ ...b, at: { x: 1 + i * 4, y: 1, w: 4, h: 2 }, style: { pad: 'md', tone: 'card', align: 'center', fixed: true } })))] };
    const v0 = m.defaultModuleInput();
    return { pages: [home], frame: { ...v0.frame, menu: [m.menuNode('홈', home.id)] } };
  })() } });
  inputs.push({ name: '틀 모두 끔', input: F({ header: { ...v.frame.header, on: false }, footer: { ...v.frame.footer, on: false }, lnb: { on: false, side: 'left' }, bottom: { mobile: [], pc: [] }, crumb: false, toTop: false, strip: { on: false, text: '', page: '' }, provider: false }) });
  inputs.push({ name: '헤더 고정 · 왼쪽 · 가운데 · 로그인 링크', input: F({ header: { on: true, scroll: 'fixed', drawer: 'left', logo: 'center', login: v.pages[3].id }, lnb: { on: true, side: 'right' }, bottom: { mobile: v.frame.bottom.mobile, pc: [] } }) });
  inputs.push({ name: '헤더 고정 안 함 · PC 하단만 · 메뉴 많음 · 링크 없는 띠', input: F({ header: { ...v.frame.header, scroll: 'static' }, menu: Array.from({ length: 8 }, (_, i) => m.menuNode(`메뉴 ${i}`, v.pages[i % 4].id)), bottom: { mobile: [], pc: v.frame.bottom.pc }, strip: { on: true, text: "따옴표 ' 와 {중괄호} <태그>", page: '' }, footer: { on: true, groups: [], text: '여러 줄\n회사 "정보" {a}' } }) });
  inputs.push({ name: '로그인 필요 · 틀 끈 페이지 · 주소 값 페이지 · 특수 글자', input: { ...v, pages: [...v.pages.map((p, i) => ({ ...p, title: i ? p.title : "홈's <첫> {화면}", needLogin: i === 1, hide: i === 2 ? ['lnb', 'footer', 'bottom', 'crumb'] : [] })), m.newPage('/items/[item-id]'.replace('-', '_'), '항목', { showTitle: false }), m.newPage('/items/new', '새 항목')] } });
}
const RANK = { shared: 0, entities: 1, features: 2, widgets: 3, pages: 4, app: 5 };
const cases = [];
for (const rule of m.STRUCTURES)
  for (const it of inputs)
    for (const level of [1, 2, 3, 4, 5])
      for (const kit of ['sharedui', 'tailwind']) {
        const name = `${rule.id} │ ${it.name} / L${level} / ${kit}`;
        const { files } = m.generateSite(it.input, m.defaultModuleSettings(), level, { kit }, rule.id);
        const paths = files.map((f) => f.path);
        has(`${name}: 경로가 겹치지 않음`, new Set(paths).size === paths.length);
        has(`${name}: 페이지마다 라우트 파일`, paths.filter((p) => /\(site\)\/.*page\.tsx$/.test(p)).length === it.input.pages.length);
        for (const f of files) {
          if (/\b(use(State|Effect|Router|Params|Pathname|Ref))\(/.test(f.code) && !f.path.endsWith('.ts')) has(`${name} · ${f.path}: 'use client'`, f.code.startsWith("'use client';"));
          if (/export const metadata/.test(f.code)) has(`${name} · ${f.path}: metadata 는 서버 파일에만`, !/use client/.test(f.code));
          for (const [, a, b] of f.code.matchAll(/^import (?:\{ ([^}]+) \}|(\w+)) from/gm)) for (const x of (a ? a.split(',') : [b]).map((t) => t.trim().replace(/^type /, ''))) has(`${name} · ${f.path}: 쓰지 않는 import ${x}`, (f.code.match(new RegExp(`\\b${x}\\b`, 'g')) ?? []).length > 1);
          for (const [, spec] of f.code.matchAll(/from '((?:@\/|\.)[^']+)'/g)) {
            if (/^@\/shared\/(ui\/sharedUI|api$)/.test(spec)) continue;
            has(`${name} · ${f.path}: ${spec} 파일이 있음`, !!m.resolveSpec(f.path, spec, (p) => paths.includes(p)));
            const mine = /^app\//.test(f.path) ? 'app' : /^src\/(\w+)\//.exec(f.path)?.[1];
            const [, layer, , deep] = /^@\/(\w+)\/([^/]+)(\/.+)?$/.exec(spec) ?? [];
            if (rule.id === 'fsd' && layer) has(`${name} · ${f.path}: 아래 계층의 공개 API 만 (${spec})`, RANK[layer] < RANK[mine] && (layer === 'shared' || !deep));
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
  root, out, dirs: cases.map((c) => c.dir), parts: 2, atOnce: 2,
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
