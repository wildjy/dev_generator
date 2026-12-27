/**
 * 페이지 조립(4단계) 생성 — 3단계 화면을 주소에 놓고 서로 잇는다 (화면 · 폼 · 훅은 다시 만들지 않는다).
 *   L1 라우트 파일 하나에 모두 · L2 얇은 라우트 + 페이지 컴포넌트 · L3 경로 상수 · 제목(metadata)
 *   L4 주소 값 해석(잘못된 값이면 안내) · L5 error.tsx · 주소 값 점검
 * Next.js App Router. 주소 값은 useParams 로 읽는다 (서버 쪽 params 는 버전마다 모양이 다름).
 */
import { type ComponentInput, ind, jsxText, kebab, pascalCase, propKey, screenCall, screenComponent, sharedUiImports, viewButton } from '@/entities/api';
import { pagePathOf, screenPathOf, structureOf, type StructureId, type StructureRule } from '@/shared/config/structure';
import type { GenerateResult, Level, OutputFile, Variants } from '@/shared/lib/generator';
import { directSpec, importSpec } from '@/shared/lib/modulePath';
import { loadStructure } from '@/shared/lib/project';
import { type PageInput, type PageSettings, type Slot, SLOTS } from '../model/types';
import { detailParam, linkState } from './plan';

const file = (path: string, code: string[]): OutputFile => ({ label: path.split('/').pop()!, path, code: code.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n' });
const quote = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/** 페이지 하나 — 주소 · 이름 */
export interface PageInfo {
  slot: Slot;
  screen: ComponentInput;
  title: string;
  /** 페이지 컴포넌트 이름 (ProductListPage) */
  page: string;
  /** 라우트 폴더 (products/ · products/[productId]/ · products/new/, 첫 화면이 / 면 빈 값) */
  dir: string;
  /** 주소 모양 (/products/[productId]) */
  url: string;
}

export function makePages(v: PageInput): PageInfo[] {
  const base = v.base.trim().replace(/^\/+|\/+$/g, '');
  const root = base ? `${base}/` : '';
  return SLOTS.flatMap((slot) => {
    const screen = v[slot];
    if (!screen?.api) return [];
    const name = pascalCase(screen.name) || 'Screen';
    const dir = slot === 'main' ? root : slot === 'form' ? `${root}new/` : `${root}[${detailParam(screen).name}]/`;
    return [{ slot, screen, title: v.titles[slot].trim() || name, page: `${slot === 'form' ? name.replace(/Form$/, '') || name : name}Page`, dir, url: `/${dir.replace(/\/$/, '')}` }];
  });
}

interface Ctx {
  v: PageInput;
  level: Level;
  kit: 'sharedui' | 'tailwind';
  rule: StructureRule;
  sharedUi: string;
  pages: PageInfo[];
  has: (s: Slot) => boolean;
  /** 행 → 상세 */
  link: boolean;
  /** 경로 상수 이름 (PRODUCT_ROUTES) · 파일 (L3+) */
  routes: string;
  routesFile: string;
  /** 상세 주소 값 */
  id: { name: string; /** 코드 안 변수 이름 — 이미 쓰는 이름 · 변수로 못 쓰는 이름이면 detailId */ local: string; num: boolean; parse: string } | null;
}

function makeCtx(v: PageInput, settings: PageSettings, level: Level, variants: Variants, structure?: StructureId): Ctx {
  const rule = structureOf(structure ?? loadStructure());
  const pages = makePages(v);
  // 경로 상수 이름은 주소에서 — 같은 도메인으로 페이지 묶음을 여러 개 만들어도 겹치지 않게 (/admin/orders → adminOrders)
  const key = pascalCase(v.base.replace(/[^A-Za-z0-9]+/g, ' ').trim()) || 'Home';
  const camel = key.charAt(0).toLowerCase() + key.slice(1);
  const p = v.detail?.api ? detailParam(v.detail) : null;
  return {
    v,
    level,
    kit: variants.kit === 'tailwind' ? 'tailwind' : 'sharedui',
    rule,
    sharedUi: settings.sharedUiPath,
    pages,
    has: (s) => pages.some((x) => x.slot === s),
    link: linkState(v).on,
    routes: `${kebab(key).replace(/-/g, '_').toUpperCase()}_ROUTES`,
    routesFile: pagePathOf(rule, 'routes', { name: `${camel}.routes.ts` })!,
    id: p ? { name: p.name, local: /^[A-Za-z_$][\w$]*$/.test(p.name) && !['params', 'raw', 'router', 'id'].includes(p.name) ? p.name : 'detailId', num: p.type === 'number', parse: `parse${pascalCase(p.name)}` } : null,
  };
}

/** 폴더에 공개 API 가 있으면 그리로, 없으면 파일을 바로 */
const importFrom = (c: Ctx, from: string, to: string, index: boolean) => (index ? importSpec(c.rule, from, to) : directSpec(from, to));
const domainOf = (p: PageInfo) => screenCall(p.screen, 3).spec.domain;
const viewPath = (c: Ctx, p: PageInfo) => pagePathOf(c.rule, 'view', { f: kebab(p.page.replace(/Page$/, '')), d: domainOf(p), name: `${p.page}.tsx` })!;
const routePath = (c: Ctx, dir: string, name = 'page.tsx') => pagePathOf(c.rule, 'route', { r: dir, name })!;

/** 화면 컴포넌트 import — 3단계가 놓은 자리에서 */
function screenImport(c: Ctx, p: PageInfo, from: string): string {
  const comp = screenComponent(p.screen);
  const to = screenPathOf(c.rule, 'view', { f: kebab(pascalCase(p.screen.name) || 'Screen'), d: domainOf(p), name: `${comp}.tsx` })!;
  return `import { ${comp} } from '${importFrom(c, from, to, !!c.rule.screen.index)}';`;
}

const mainUrl = (c: Ctx) => c.pages.find((p) => p.slot === 'main')!.url;
/** 이동할 주소 식 — L3+ 는 경로 상수 */
const hrefMain = (c: Ctx) => (c.level >= 3 ? `${c.routes}.main` : quote(mainUrl(c)));
const hrefNew = (c: Ctx) => (c.level >= 3 ? `${c.routes}.create` : quote(c.pages.find((p) => p.slot === 'form')!.url));
function hrefDetail(c: Ctx, id: string): string {
  if (c.level >= 3) return `${c.routes}.detail(${id})`;
  const url = c.pages.find((p) => p.slot === 'detail')!.url;
  return `\`${url.replace(/\[[^\]]+\]$/, `\${${c.id!.num ? id : `encodeURIComponent(${id})`}}`)}\``;
}

/** 페이지 컴포넌트 — path = 놓일 파일 (L1 은 라우트 파일) */
function pageBody(c: Ctx, p: PageInfo, path: string): string[] {
  const L1 = c.level === 1;
  const comp = screenComponent(p.screen);
  const ui = { kit: c.kit, used: new Set<string>() };
  const call = p.slot === 'form' ? null : screenCall(p.screen, c.level);
  const attrs: string[] = [];
  const lines: string[] = [];
  let push = false;
  let guard: string[] = [];
  // 화면이 밖에서 받는 props — L4+ 는 조회 조건 묶음(params) 하나
  for (const x of call?.props ?? []) {
    // L4+ 는 조회 조건 묶음 params 하나, 그 아래는 값마다 props
    if (c.level >= 4 && x.name === 'params') attrs.push(p.slot === 'detail' ? `params={{ ${c.id!.name === c.id!.local ? c.id!.name : `${propKey(c.id!.name)}: ${c.id!.local}`} }}` : 'params={{}}');
    else if (p.slot === 'detail' && x.name === c.id!.name) attrs.push(`${x.name}={${c.level >= 4 ? c.id!.local : c.id!.num ? `Number(${c.id!.local})` : `decodeURIComponent(${c.id!.local})`}}`);
  }
  if (p.slot === 'main' && c.link) {
    push = true;
    attrs.push(`onSelect={(id) => router.push(${hrefDetail(c, 'id')})}`);
  }
  if (p.slot === 'form' && c.v.afterSave === 'list' && c.has('main')) {
    push = true;
    attrs.push(`onSuccess={() => router.push(${hrefMain(c)})}`);
  }
  const button: string[] = [];
  if (p.slot === 'main' && c.has('form')) button.push(...viewButton(ui, '등록', { onClick: `() => router.push(${hrefNew(c)})` }));
  if (p.slot !== 'main' && c.has('main')) button.push(...viewButton(ui, '목록으로'.replace('목록', c.v.main && screenCall(c.v.main, 3).a.kind === 'list' ? '목록' : '처음'), { onClick: `() => router.push(${hrefMain(c)})` }));
  if (button.length) push = true;
  if (p.slot === 'detail') {
    const { name, local, num, parse } = c.id!;
    const key = propKey(name);
    // pages 폴더가 함께 있는 프로젝트(FSD)는 Next.js 가 useParams 의 타입에 null 을 더한다 — ?. 로 두 경우 모두
    const take = (as: string) => `  const ${as} = useParams<{ ${key}: string }>()?.${key === name ? name : `[${key}]`} ?? '';`;
    if (c.level >= 4) {
      lines.push(take('raw'), `  const ${local} = ${parse}(raw);`);
      guard = [`      {${local} === null ? (`, `        <p role="alert" className="text-sm text-red-600">주소가 올바르지 않습니다. 목록에서 다시 골라 주세요.</p>`, `      ) : (`];
    } else lines.push(`  // 주소의 값은 늘 글자다${num ? ' — 숫자로 바꿔 넘긴다' : ' — 한글 · 기호는 풀어서 넘긴다'}`, take(local));
  }
  const jsx = `<${comp}${attrs.map((x) => ` ${x}`).join('')} />`;
  const heading = `<h1 className="min-w-0 text-xl font-semibold">${jsxText(p.title)}</h1>`;
  const nav = [...(p.slot === 'detail' ? ['useParams'] : []), ...(push ? ['useRouter'] : [])];
  const usesRoutes = c.level >= 3 && (push || (p.slot === 'detail' && c.level >= 4));
  const fromRoutes = [...(push ? [c.routes] : []), ...(p.slot === 'detail' && c.level >= 4 ? [c.id!.parse] : [])];
  return [
    `'use client';`,
    '',
    ...(nav.length ? [`import { ${nav.join(', ')} } from 'next/navigation';`] : []),
    ...(ui.used.size ? sharedUiImports(ui.used, c.sharedUi) : []),
    screenImport(c, p, path),
    ...(usesRoutes ? [`import { ${fromRoutes.join(', ')} } from '${directSpec(path, c.routesFile)}';`] : []),
    '',
    `/** ${p.title} — ${p.url}. 불러오는 중 · 오류 · 빈 화면 처리는 ${comp} 안에 있다 */`,
    `export ${L1 ? 'default ' : ''}function ${p.page}() {`,
    ...(push ? ['  const router = useRouter();'] : []),
    ...lines,
    '',
    '  return (',
    '    <section className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:p-6">',
    ...(button.length ? ['      <div className="flex items-center justify-between gap-3">', `        ${heading}`, '        <div className="shrink-0">', ...ind(button, 10), '        </div>', '      </div>'] : [`      ${heading}`]),
    ...(guard.length ? [...guard, `        ${jsx}`, '      )}'] : [`      ${jsx}`]),
    '    </section>',
    '  );',
    '}',
  ];
}

/** 경로 상수 · 주소 값 해석 (L3+) */
function routesFile(c: Ctx): OutputFile {
  const L4 = c.level >= 4;
  const at = (s: Slot) => c.pages.find((p) => p.slot === s)?.url;
  const id = c.id;
  const detail = at('detail')?.replace(/\[[^\]]+\]$/, '');
  return file(c.routesFile, [
    `/** ${c.v.base.trim()} 페이지 주소 — 주소 글자는 여기 한 곳에만 둔다 */`,
    `export const ${c.routes} = {`,
    ...(at('main') ? [`  main: ${quote(at('main')!)},`] : []),
    ...(id ? [`  detail: (${id.local}: string | number) => \`${detail}\${encodeURIComponent(${id.local})}\`,`] : []),
    ...(at('form') ? [`  create: ${quote(at('form')!)},`] : []),
    '} as const;',
    ...(L4 && id
      ? [
          '',
          ...(id.num
            ? [`/** 주소의 ${id.name}(글자) → 숫자. 숫자가 아니면 null */`, `export function ${id.parse}(raw: string): number | null {`, '  const n = Number(raw);', '  return /^\\d+$/.test(raw) && Number.isSafeInteger(n) ? n : null;', '}']
            : [
                `/** 주소의 ${id.name} → 원래 글자 (한글 · 기호는 % 표기로 온다). 비었거나 깨진 주소면 null */`,
                `export function ${id.parse}(raw: string): string | null {`,
                '  try {',
                '    return decodeURIComponent(raw).trim() || null;',
                '  } catch {',
                '    return null;',
                '  }',
                '}',
              ]),
        ]
      : []),
  ]);
}

/** 주소 값 점검 (L5) — 만든 주소를 다시 읽으면 같은 값인지, 잘못된 값이 null 인지 */
function routesCheck(c: Ctx): OutputFile | null {
  if (!c.id) return null;
  const { num, parse, name } = c.id;
  const check = `check${pascalCase(c.routes.toLowerCase().replace(/_/g, ' '))}`;
  const from = `./${c.routesFile.split('/').pop()!.replace(/\.ts$/, '')}`;
  return file(c.routesFile.replace(/\.ts$/, '.check.ts'), [
    `/** ${c.v.base.trim()} 주소 값 점검 — 만든 주소를 다시 읽으면 같은 값인지, 잘못된 값을 걸러 내는지 */`,
    `import { ${c.routes}, ${parse} } from '${from}';`,
    '',
    `const GOOD: ${num ? 'number' : 'string'}[] = [${num ? '1, 101, 0' : "'A-1', '한글 이름', 'a/b?c=1', '100%'"}];`,
    `const BAD = [${num ? "'', 'abc', '1.5', '-1', '1e3', 'undefined', '99999999999999999999'" : "'', '%20', '%E0%A4%A'"}];`,
    '',
    '/**',
    ' * 어긋난 것을 모은다 — 빈 배열이면 통과.',
    ` *   vitest · jest: expect(${check}()).toEqual([])  ·  개발 중: console.table(${check}())`,
    ' */',
    `export function ${check}(): string[] {`,
    '  const fails: string[] = [];',
    '  for (const v of GOOD) {',
    `    const raw = ${c.routes}.detail(v).split('/').pop()!;`,
    `    if (${parse}(raw) !== v) fails.push(\`${name} \${v}: 주소 \${raw} 를 다시 읽으면 \${${parse}(raw)}\`);`,
    '  }',
    `  for (const raw of BAD) if (${parse}(raw) !== null) fails.push(\`잘못된 값 "\${raw}" 를 \${${parse}(raw)} 로 읽음\`);`,
    '  return fails;',
    '}',
  ]);
}

/** 화면을 그리다 난 오류 (L5) — 이 주소 아래 모든 페이지에 */
function errorFile(c: Ctx): OutputFile {
  const ui = { kit: c.kit, used: new Set<string>() };
  const button = viewButton(ui, '다시 시도', { onClick: 'reset' });
  const root = c.v.base.trim().replace(/^\/+|\/+$/g, '');
  return file(routePath(c, root ? `${root}/` : '', 'error.tsx'), [
    `'use client';`,
    '',
    ...(ui.used.size ? [...sharedUiImports(ui.used, c.sharedUi), ''] : []),
    `/** ${c.v.base.trim()} 아래 페이지를 그리다 난 오류 — 요청 오류는 화면이 스스로 보이고, 여기는 코드 오류만 온다 */`,
    'export default function PageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {',
    '  return (',
    '    <section role="alert" className="mx-auto flex w-full max-w-5xl flex-col items-start gap-3 p-4 md:p-6">',
    '      <p className="text-sm text-gray-700">화면을 표시하지 못했습니다. 다시 시도해 주세요.</p>',
    ...ind(button, 6),
    '    </section>',
    '  );',
    '}',
  ]);
}

const KEEP = ['# 이 폴더는 비워 둡니다', '', 'Next.js 가 `src/pages`(FSD 의 페이지 계층)를 예전 방식 라우터로 읽지 않게 하는 폴더입니다.', '지우면 `src/pages` 의 파일이 주소로 잡혀 빌드가 실패합니다. 라우트는 `app/` 에 둡니다.'];

export function generatePage(v: PageInput, settings: PageSettings, level: Level, variants: Variants = {}, structure?: StructureId): GenerateResult {
  const c = makeCtx(v, settings, level, variants, structure);
  if (!c.pages.length) return { files: [], warnings: ['① 에서 화면을 고르세요.'] };
  const files: OutputFile[] = [];
  for (const p of c.pages) {
    const route = routePath(c, p.dir);
    if (level === 1) {
      files.push(file(route, pageBody(c, p, route)));
      continue;
    }
    const view = viewPath(c, p);
    files.push(
      file(route, [
        ...(level >= 3 ? [`import type { Metadata } from 'next';`] : []),
        `import { ${p.page} } from '${importFrom(c, route, view, !!c.rule.page.index)}';`,
        '',
        ...(level >= 3 ? [`export const metadata: Metadata = { title: ${quote(p.title)} };`, ''] : []),
        `/** ${p.url} */`,
        'export default function Page() {',
        `  return <${p.page} />;`,
        '}',
      ]),
      file(view, pageBody(c, p, view)),
    );
    const index = pagePathOf(c.rule, 'index', { f: kebab(p.page.replace(/Page$/, '')) });
    if (index) files.push(file(index, [`/** ${p.page} 공개 API */`, `export { ${p.page} } from '${directSpec(index, view).replace(/^@\/pages\/[^/]+/, '.')}';`]));
  }
  if (level >= 3) files.push(routesFile(c));
  if (level >= 5) {
    const check = routesCheck(c);
    files.push(errorFile(c), ...(check ? [check] : []));
  }
  const keep = pagePathOf(c.rule, 'keep');
  if (keep && level >= 2) files.push(file(keep, KEEP));
  const warnings: string[] = [];
  const main = v.main?.api;
  const form = v.form?.api;
  if (main && form && level >= 3 && v.afterSave === 'list' && !form.invalidateKeys.split(/[\s,]+/).includes(main.fnName)) warnings.push(`등록한 뒤 목록에 새 항목이 바로 안 보일 수 있습니다 (캐시가 남은 동안) — 1단계 ${form.fnName} 의 "무효화할 조회 함수명" 에 ${main.fnName} 을(를) 넣으세요.`);
  if (level >= 2 && v.main?.store === 'slice' && v.form?.store === 'slice' && screenCall(v.main, level).search) warnings.push('2단계는 폼마다 app/store.ts 를 따로 만듭니다 — 검색 조건과 등록 폼의 슬라이스를 한 app/store.ts 에 함께 넣으세요.');
  return { files, warnings };
}

/** 미리 보기 — 주소 모양과 그 라우트 파일 */
export const pageRoutes = (v: PageInput, structure?: StructureId) => {
  const rule = structureOf(structure ?? loadStructure());
  return makePages(v).map((p) => ({ url: p.url, title: p.title, slot: p.slot, path: pagePathOf(rule, 'route', { r: p.dir, name: 'page.tsx' })! }));
};
