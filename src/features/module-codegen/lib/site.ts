/**
 * 사이트 생성 — 공통 틀(frame) + 페이지마다 라우트 파일 · 페이지 컴포넌트.
 *   L1 라우트 파일 하나에 모두 · L2 얇은 라우트 + 페이지 컴포넌트 · L3 경로 상수 · 제목(metadata) · 내용 상수 파일
 *   L4 주소 값 해석(잘못된 값이면 안내) · L5 error.tsx · 주소 점검
 * 자리(격자)는 페이지 파일의 감싸는 요소에만 둔다 — 화면 컴포넌트는 고치지 않아 나중에 손으로 옮기기 쉽다.
 */
import { constLines, isLoginApi, jsxText, viewButton } from '@/entities/api';
import { pagePathOf, type StructureId } from '@/shared/config/structure';
import type { GenerateResult, Level, OutputFile, Variants } from '@/shared/lib/generator';
import { directSpec, importSpec } from '@/shared/lib/modulePath';
import { isDialog, isFloating } from '../model/modules';
import { FINE } from '../model/types';
import type { Area, ItemStyle, ModuleInput, ModuleItem, ModuleSettings } from '../model/types';
import { argName, type Ctx, file, ind, kebab, lit, makeCtx, type PageInfo, propKey, routePath, routesCheck, routesFile, routesPath, type SiteScreen, Uses } from './ctx';
import { newEnv, type PageEnv } from './env';
import { frameFiles } from './frame';
import { byMobile, byPlace, colsClass, type GridKind, gridFrom, gridOf, overlaps, placeClass } from './grid';
import { partFiles } from './parts';
import { pageParamNum, renderItem } from './render';

const GAP = { sm: 'gap-2', md: 'gap-4', lg: 'gap-8' };
/** 48칸 격자의 가로 간격 — 모듈마다 양옆 여백, 격자는 그만큼 바깥으로 넓혀 끝을 맞춘다. 클래스는 통째로 적는다 (Tailwind 가 찾도록) */
const GUTTER = {
  md: { sm: { grid: 'md:-mx-1 md:gap-x-0', item: 'md:mx-1' }, md: { grid: 'md:-mx-2 md:gap-x-0', item: 'md:mx-2' }, lg: { grid: 'md:-mx-4 md:gap-x-0', item: 'md:mx-4' } },
  lg: { sm: { grid: 'lg:-mx-1 lg:gap-x-0', item: 'lg:mx-1' }, md: { grid: 'lg:-mx-2 lg:gap-x-0', item: 'lg:mx-2' }, lg: { grid: 'lg:-mx-4 lg:gap-x-0', item: 'lg:mx-4' } },
};
/** 페이지 하나의 격자 모양 */
interface PageGrid {
  bp: 'md' | 'lg';
  kind: GridKind;
  gap: string;
  gutter: { grid: string; item: string } | null;
}
const PAD = { none: '', sm: 'p-2', md: 'p-4', lg: 'p-6' };
const TONE = { none: '', card: 'rounded-lg border border-gray-200 bg-white', gray: 'rounded-lg bg-gray-50' };
const ALIGN = { start: '', center: 'content-center', end: 'content-end', stretch: 'content-stretch' };
const autoRows = (bp: 'md' | 'lg') => (bp === 'md' ? 'md:auto-rows-[minmax(4rem,auto)]' : 'lg:auto-rows-[minmax(4rem,auto)]');
const join = (...x: (string | false | undefined)[]) => x.filter(Boolean).join(' ');

/** 모바일 순서를 따로 정했을 때만 order-* 를 붙인다 (격자가 시작되면 되돌림) */
function mobileClass(item: ModuleItem, list: ModuleItem[], bp: 'md' | 'lg'): string {
  if (item.mobile?.hide) return `hidden ${bp}:grid`;
  if (!list.some((i) => i.mobile?.order !== undefined)) return '';
  const n = byMobile(list).indexOf(item) + 1;
  return `${n <= 12 ? `order-${n}` : 'order-last'} ${bp}:order-none`;
}

function styleClass(s: ItemStyle | undefined, h: number, bp: 'md' | 'lg'): string {
  if (!s) return '';
  const fixed = s.fixed ? (bp === 'md' ? 'md:overflow-y-auto md:[contain:size]' : 'lg:overflow-y-auto lg:[contain:size]') : '';
  return join(PAD[s.pad ?? 'none'], TONE[s.tone ?? 'none'], ALIGN[s.align ?? 'start'], fixed && h > 0 ? fixed : '');
}

/** 다른 모듈 위에 얹힌 여는 버튼 — 버튼 크기만큼만 차지해 아래 모듈을 누를 수 있게 */
const ON_TOP = { md: 'md:relative md:z-10 md:justify-self-start md:self-start', lg: 'lg:relative lg:z-10 lg:justify-self-start lg:self-start' };

/** 모듈 하나 → 자리를 정하는 div + 안의 화면 */
function itemJsx(e: PageEnv, item: ModuleItem, area: Area, g: PageGrid): string[] {
  const { bp } = g;
  const inner = renderItem(e, item, item.at.w / FINE, (area.at.x + item.at.x - 2) / FINE);
  const head = item.title.trim() && item.def !== 'block' && item.def !== 'hero' && !isDialog(item) ? [`<h2 className="text-lg font-semibold">${jsxText(item.title.trim())}</h2>`] : [];
  const onTop = isDialog(item) && area.items.some((i) => i !== item && !isDialog(i) && overlaps(i.at, item.at));
  const cls = join('grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3', item.style?.align && item.style.align !== 'start' ? '' : 'content-start', placeClass(item.at, bp, g.kind), onTop && ON_TOP[bp], g.gutter?.item, mobileClass(item, area.items, bp), styleClass(item.style, item.at.h, bp));
  return [`<div className="${cls}">`, ...ind([...head, ...inner], 2), '</div>'];
}

function areaJsx(e: PageEnv, area: Area, g: PageGrid): string[] {
  const { bp, kind } = g;
  const items = byPlace(area.items);
  const cls = join('grid min-w-0 grid-cols-[minmax(0,1fr)] content-start', g.gap, !!g.gutter && `${bp}:gap-x-0`, placeClass(area.at, bp, kind), colsClass(kind.w(area.at.w), bp), autoRows(bp));
  const name = area.name.trim();
  return [`{/* ${name.replace(/\*\//g, '') || '영역'} */}`, `<${area.tag}${area.tag === 'aside' && name ? ` aria-label=${JSON.stringify(name.replace(/["<>{}]/g, ''))}` : ''} className="${cls}">`, ...ind(items.flatMap((i) => itemJsx(e, i, area, g)), 2), `</${area.tag}>`];
}

/** 페이지 컴포넌트 — path = 놓일 파일 (L1 은 라우트 파일) */
function pageBody(c: Ctx, p: PageInfo, path: string, files: Map<string, OutputFile>, content: string | null): { code: string[]; env: PageEnv } {
  const e = newEnv(c, p, path, files, content);
  const { page } = p;
  const bp = gridFrom(page);
  const kind = gridOf(page);
  const g: PageGrid = { bp, kind, gap: GAP[page.gap ?? 'md'], gutter: kind.fine ? GUTTER[bp][page.gap ?? 'md'] : null };
  const areas = byPlace(page.areas);
  // 창으로 뜨는 모듈(팝업)은 격자 자리를 차지하지 않는다
  const popups = page.areas.flatMap((a) => a.items).filter(isFloating);
  const body = areas.flatMap((a) => areaJsx(e, { ...a, items: a.items.filter((i) => !isFloating(i)) }, g));
  const layers = popups.flatMap((i) => renderItem(e, i, 12));
  const h1 = `<h1 className="${page.showTitle ? 'mb-4 text-xl font-semibold' : 'sr-only'}">${jsxText(page.title.trim())}</h1>`;
  const lines = [...(e.router ? ['const router = useRouter();'] : [])];
  let guard = false;
  if (p.param && e.param.used) {
    e.u.add('next/navigation', 'useParams');
    const local = argName(p.param);
    const key = propKey(p.param);
    // pages 폴더가 함께 있는 프로젝트(FSD)는 Next.js 가 useParams 의 타입에 null 을 더한다 — ?. 로 두 경우 모두
    const read = `useParams<{ ${key}: string }>()?.${key === p.param ? p.param : `[${key}]`} ?? ''`;
    if (c.level >= 4) {
      const num = paramNum(e);
      e.u.add(directSpec(path, routesPath(c)), num ? 'parseNumber' : 'parseText');
      lines.push(`const raw = ${read};`, `const ${local} = ${num ? 'parseNumber' : 'parseText'}(raw);`);
      guard = true;
    } else lines.push(`// 주소의 값은 늘 글자다 — 한글 · 기호는 풀어서, 숫자는 바꿔서 넘긴다`, `const ${local} = decodeURIComponent(${read});`);
  }
  lines.push(...e.state);
  if (guard) lines.push(`if (${argName(p.param!)} === null) return <p role="alert" className="py-10 text-center text-sm text-red-600">주소가 올바르지 않습니다.</p>;`);
  if (content && e.consts.consts.size) e.u.add(directSpec(path, content), ...e.consts.consts.keys());
  if (e.consts.link) e.u.def('next/link', 'Link');
  if (e.consts.swiper) e.u.add('swiper/react', 'SwiperSlide');
  const grid = body.length ? [`<div className="${join('grid grid-cols-[minmax(0,1fr)]', g.gap, g.gutter?.grid, colsClass(kind.cols, bp), autoRows(bp))}">`, ...ind(body, 2), '</div>'] : ['<p className="py-10 text-center text-sm text-gray-500">아직 넣은 모듈이 없습니다.</p>'];
  const exp = c.level === 1 ? 'export default function' : 'export function';
  return {
    env: e,
    code: [
      `'use client';`,
      '',
      ...e.u.lines(c.sharedUi),
      '',
      ...(content ? [] : constLines(e.consts, false)),
      `/** ${page.title.trim()} — ${page.url}${body.length ? `. ${bp === 'md' ? '768' : '1024'}px 부터 ${kind.cols}칸 격자, 그 아래는 한 줄로 쌓는다` : ''} */`,
      `${exp} ${p.comp}() {`,
      ...ind(lines, 2),
      ...(lines.length ? [''] : []),
      '  return (',
      '    <>',
      ...ind([h1, ...grid, ...layers], 6),
      '    </>',
      '  );',
      '}',
    ],
  };
}

/** 주소 값을 숫자로 쓰는 곳이 하나라도 있는지 — 있으면 숫자로 읽고, 글자로 받는 곳에는 바꿔 넘긴다 */
const paramNum = (e: PageEnv) => pageParamNum(e.c, e.p.page);

const pageView = (c: Ctx, p: PageInfo) => pagePathOf(c.rule, 'view', { f: kebab(p.comp.replace(/Page$/, '')), d: 'site', name: `${p.comp}.tsx` })!;

function errorFile(c: Ctx): OutputFile {
  const ui = { kit: c.kit, used: new Set<string>() };
  const button = viewButton(ui, '다시 시도', { onClick: 'reset' });
  const u = new Uses();
  ui.used.forEach((n) => u.shared.add(n));
  return file(routePath(c, '(site)/', 'error.tsx'), [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    '/** 페이지를 그리다 난 오류 — 요청 오류는 화면이 스스로 보이고, 여기는 코드 오류만 온다. 공통 틀은 그대로 남는다 */',
    'export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {',
    '  return (',
    '    <section role="alert" className="flex flex-col items-start gap-3 py-10">',
    '      <p className="text-sm text-gray-700">화면을 표시하지 못했습니다. 다시 시도해 주세요.</p>',
    ...ind(button, 6),
    '    </section>',
    '  );',
    '}',
  ]);
}

const KEEP = ['# 이 폴더는 비워 둡니다', '', 'Next.js 가 `src/pages`(FSD 의 페이지 계층)를 예전 방식 라우터로 읽지 않게 하는 폴더입니다.', '지우면 `src/pages` 의 파일이 주소로 잡혀 빌드가 실패합니다. 라우트는 `app/` 에 둡니다.'];

/** 사이트의 틀 · 페이지 · 조각. screens = 3단계 생성기로 마저 만들 화면 (위젯 withModuleFiles) */
export function buildSite(v: ModuleInput, settings: ModuleSettings, level: Level, variants: Variants = {}, structure?: StructureId): GenerateResult & { screens: SiteScreen[] } {
  const c = makeCtx(v, settings, level, variants, structure);
  if (!c.pages.length) return { files: [], warnings: ['페이지를 하나 이상 만드세요.'], screens: [] };
  const files = new Map<string, OutputFile>();
  const put = (f: OutputFile) => {
    const prev = files.get(f.path);
    if (prev && prev.code !== f.code) throw new Error(`${f.path} 를 두 모듈이 다르게 만듭니다 — 모듈 이름(제목 · API)을 바꿔 주세요.`);
    files.set(f.path, f);
  };
  frameFiles(c).forEach(put);
  if (level >= 3) put(routesFile(c));
  let swiper = false;
  for (const p of c.pages) {
    const route = routePath(c, p.dir);
    const own = new Map<string, OutputFile>();
    if (level === 1) {
      const { code, env } = pageBody(c, p, route, own, null);
      put(file(route, code));
      swiper ||= env.consts.swiper;
    } else {
      const view = pageView(c, p);
      const content = level >= 3 ? view.replace(/\.tsx$/, '.content.ts') : null;
      const { code, env } = pageBody(c, p, view, own, content);
      swiper ||= env.consts.swiper;
      const spec = c.rule.page.index ? importSpec(c.rule, route, view) : directSpec(route, view);
      put(file(route, [...(level >= 3 ? [`import type { Metadata } from 'next';`] : []), `import { ${p.comp} } from '${spec}';`, '', ...(level >= 3 ? [`export const metadata: Metadata = { title: ${lit(p.page.title.trim())} };`, ''] : []), `/** ${p.page.url} */`, 'export default function Page() {', `  return <${p.comp} />;`, '}']));
      put(file(view, code));
      if (content && env.consts.consts.size) put(file(content, [...env.cu.lines(c.sharedUi), '', `/** ${p.comp} 에 적은 글 · 이미지 — 내용만 바꿀 때는 이 파일만 */`, '', ...constLines(env.consts, true)]));
      const index = pagePathOf(c.rule, 'index', { f: kebab(p.comp.replace(/Page$/, '')) });
      if (index) put(file(index, [`/** ${p.comp} 공개 API */`, `export { ${p.comp} } from './ui/${p.comp}';`]));
    }
    own.forEach(put);
  }
  partFiles(c).forEach(put);
  if (level >= 5) {
    put(errorFile(c));
    put(routesCheck(c));
  }
  const keep = pagePathOf(c.rule, 'keep');
  if (keep && level >= 2) put(file(keep, KEEP));
  const warnings: string[] = [];
  if (swiper || [...files.values()].some((f) => f.code.includes("'swiper/react'"))) warnings.push('슬라이드는 swiper 패키지를 씁니다 — 프로젝트에 없으면 설치하세요 (npm install swiper).');
  if (v.frame.provider) warnings.push('React Query 준비(SiteProviders)를 함께 만들었습니다 — 프로젝트의 app/layout.tsx 에 이미 있으면 "공통 틀" 에서 끄세요.');
  if (v.pages.some((p) => p.needLogin)) warnings.push('로그인이 필요한 페이지는 표시만 합니다 — SiteLoginGate 의 useLoggedIn 을 프로젝트의 로그인 상태로 바꾸세요.');
  if (v.pages.some((p) => p.url === '/')) warnings.push('프로젝트에 app/page.tsx 가 이미 있으면 첫 화면(/)이 겹칩니다 — 하나만 두세요.');
  if ([...c.screens.values()].some((s) => s.screen.api && isLoginApi(s.screen.api))) warnings.push('로그인 결과(토큰)를 저장하는 코드는 프로젝트마다 달라 넣지 않았습니다 — 로그인 페이지의 TODO 를 채우세요.');
  return { files: [...files.values()], warnings, screens: [...c.screens.values()] };
}
export const generateSite = (...a: Parameters<typeof buildSite>): GenerateResult => {
  const { files, warnings } = buildSite(...a);
  return { files, warnings };
};
