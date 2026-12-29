/** 생성 문맥 — 페이지 이름 · 주소 · 파일 자리 · import 모으기 */
import { type ComponentInput, ind, kebab, lit, pascalCase, propKey, sharedUiImports } from '@/entities/api';
import { pagePathOf, screenPathOf, structureOf, type StructureId, type StructureRule } from '@/shared/config/structure';
import type { Level, OutputFile, Variants } from '@/shared/lib/generator';
import { directSpec, importSpec } from '@/shared/lib/modulePath';
import { loadStructure } from '@/shared/lib/project';
import type { ModuleInput, ModuleSettings, SitePage } from '../model/types';

export const file = (path: string, code: string[]): OutputFile => ({ label: path.split('/').pop()!, path, code: code.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n' });

/** 한 파일의 import — 같은 곳에서 가져오는 이름은 한 줄로 */
export class Uses {
  private from = new Map<string, { def?: string; names: Set<string>; types: Set<string> }>();
  /** 쓴 sharedUI 부품 */
  readonly shared = new Set<string>();
  private at(spec: string) {
    if (!this.from.has(spec)) this.from.set(spec, { names: new Set(), types: new Set() });
    return this.from.get(spec)!;
  }
  add(spec: string, ...names: string[]) {
    names.forEach((n) => this.at(spec).names.add(n));
    return this;
  }
  type(spec: string, ...names: string[]) {
    names.forEach((n) => this.at(spec).types.add(n));
    return this;
  }
  def(spec: string, name: string) {
    this.at(spec).def = name;
    return this;
  }
  react(...names: string[]) {
    return this.add('react', ...names);
  }
  lines(sharedUi: string): string[] {
    const rank = (s: string) => (s === 'react' ? 0 : s.startsWith('next') ? 1 : s.startsWith('@/') ? 3 : s.startsWith('.') ? 4 : 2);
    const all = [...this.from].sort(([a], [b]) => rank(a) - rank(b));
    const line = ([spec, x]: (typeof all)[number]) => {
      const types = [...x.types].filter((t) => !x.names.has(t)).sort();
      const names = [...x.names].sort();
      if (!x.def && !names.length) return `import type { ${types.join(', ')} } from '${spec}';`;
      const braces = [...names, ...types.map((t) => `type ${t}`)];
      return `import ${[...(x.def ? [x.def] : []), ...(braces.length ? [`{ ${braces.join(', ')} }`] : [])].join(', ')} from '${spec}';`;
    };
    const outer = all.filter(([s]) => rank(s) < 3);
    const inner = all.filter(([s]) => rank(s) >= 3);
    return [...outer.map(line), ...(this.shared.size ? sharedUiImports(this.shared, sharedUi) : []), ...inner.map(line)];
  }
}

export interface PageInfo {
  page: SitePage;
  /** productsDetail — 경로 상수 이름 */
  key: string;
  /** ProductsDetailPage */
  comp: string;
  /** 주소 값 이름 (/products/[productId] → productId) */
  param: string | null;
  /** 라우트 폴더 — (site)/products/ */
  dir: string;
}

export interface Ctx {
  v: ModuleInput;
  level: Level;
  kit: 'sharedui' | 'tailwind';
  rule: StructureRule;
  sharedUi: string;
  pages: PageInfo[];
  /** 함께 만드는 화면 조각 — 여러 페이지가 같이 쓴다 (lib/parts) */
  parts: Part[];
  /** 3단계 생성기로 만들 화면 — 이름 → 입력 (같은 설정이면 하나를 같이 쓴다, lib/screens) */
  screens: Map<string, SiteScreen>;
}

export interface Part {
  slice: string;
  domain: string;
  name: string;
  /** 함께 내보낼 타입 */
  types: string[];
  file: OutputFile;
}
export interface SiteScreen {
  screen: ComponentInput;
  shape: 'table' | 'cards';
}

const segs = (url: string) => url.split('/').filter(Boolean);
export const paramOf = (url: string): string | null => /\[([^\]]+)\]/.exec(url)?.[1] ?? null;
/** 주소 모양 — 값 이름만 다른 주소는 같은 주소다 */
export const urlShape = (url: string) => `/${segs(url).map((s) => (s.startsWith('[') ? '[]' : s)).join('/')}`;

export function pageInfos(pages: SitePage[]): PageInfo[] {
  const taken = new Set<string>();
  return pages.map((page) => {
    const list = segs(page.url);
    const last = list.length - 1;
    const base = pascalCase(list.map((s, i) => (s.startsWith('[') ? (i === last ? 'detail' : '') : s)).join(' ').replace(/[^A-Za-z0-9 ]+/g, ' ')) || 'Home';
    let name = base;
    for (let i = 2; taken.has(name); i++) name = `${base}${i}`;
    taken.add(name);
    return { page, key: name.charAt(0).toLowerCase() + name.slice(1), comp: `${name}Page`, param: paramOf(page.url), dir: `(site)/${list.map((s) => `${s}/`).join('')}` };
  });
}

export function makeCtx(v: ModuleInput, settings: ModuleSettings, level: Level, variants: Variants, structure?: StructureId): Ctx {
  return { v, level, kit: variants.kit === 'tailwind' ? 'tailwind' : 'sharedui', rule: structureOf(structure ?? loadStructure()), sharedUi: settings.sharedUiPath, pages: pageInfos(v.pages), parts: [], screens: new Map() };
}

export const pageById = (c: Ctx, id: string) => c.pages.find((p) => p.page.id === id);

/* ───────── 파일 자리 ───────── */

export const routePath = (c: Ctx, dir: string, name = 'page.tsx') => pagePathOf(c.rule, 'route', { r: dir, name })!;
export const configPath = (c: Ctx, name: string) => pagePathOf(c.rule, 'routes', { name })!;
/** 공통 훅 자리 — 표기 함수(format)와 같은 폴더, 평면은 ui */
export const libPath = (c: Ctx, name: string) => `${c.rule.screen.format?.replace(/\/[^/]+$/, '') ?? 'ui'}/${name}`;
/** 화면 조각 자리 — FSD 는 widgets/{slice}/ui, 나머지는 도메인 · 종류별 폴더 */
export const viewPath = (c: Ctx, slice: string, domain: string, name: string) => screenPathOf(c.rule, 'view', { f: slice, d: domain, name: `${name}.tsx` })!;
export const viewIndex = (c: Ctx, slice: string, domain: string) => screenPathOf(c.rule, 'index', { f: slice, d: domain });
/** 화면 조각을 가져올 경로 — 폴더에 공개 API 가 있으면 그리로 */
export const viewSpec = (c: Ctx, from: string, to: string) => (c.rule.screen.index ? importSpec(c.rule, from, to) : directSpec(from, to));
export const ROUTES = 'SITE_ROUTES';
export const routesPath = (c: Ctx) => configPath(c, 'site.routes.ts');
export const menuPath = (c: Ctx) => configPath(c, 'site.menu.ts');

/** 페이지 주소 식 — id = 주소 값 식 (주소 값이 있는 페이지). uses 를 주면 경로 상수를 가져온다 */
export function hrefOf(c: Ctx, id: string, from: string, uses: Uses, value?: string): string {
  const p = pageById(c, id);
  if (!p) return "'/'";
  if (c.level >= 3) {
    uses.add(directSpec(from, routesPath(c)), ROUTES);
    return p.param ? `${ROUTES}.${p.key}(${value ?? "''"})` : `${ROUTES}.${p.key}`;
  }
  return p.param ? `\`${p.page.url.replace(/\[[^\]]+\]/, `\${encodeURIComponent(${value ?? "''"})}`)}\`` : lit(p.page.url);
}

/** 경로 상수 · 주소 값 해석 (L3+) */
export function routesFile(c: Ctx): OutputFile {
  const nums = c.pages.some((p) => p.param);
  return file(routesPath(c), [
    '/** 사이트 페이지 주소 — 주소 글자는 여기 한 곳에만 둔다 */',
    `export const ${ROUTES} = {`,
    ...c.pages.map((p) => `  ${p.key}: ${p.param ? `(${argName(p.param)}: string | number) => \`${p.page.url.replace(/\[[^\]]+\]/, `\${encodeURIComponent(${argName(p.param)})}`)}\`` : lit(p.page.url)},`),
    '} as const;',
    ...(c.level >= 4 && nums
      ? [
          '',
          '/** 주소의 값(글자) → 숫자. 숫자가 아니면 null */',
          'export function parseNumber(raw: string): number | null {',
          '  const n = Number(raw);',
          '  return /^\\d+$/.test(raw) && Number.isSafeInteger(n) ? n : null;',
          '}',
          '',
          '/** 주소의 값 → 원래 글자 (한글 · 기호는 % 표기로 온다). 비었거나 깨진 주소면 null */',
          'export function parseText(raw: string): string | null {',
          '  try {',
          '    return decodeURIComponent(raw).trim() || null;',
          '  } catch {',
          '    return null;',
          '  }',
          '}',
        ]
      : []),
  ]);
}
/** 주소 값의 변수 이름 — 변수로 못 쓰거나 이미 쓰는 이름이면 itemId */
export const argName = (param: string) => (/^[A-Za-z_$][\w$]*$/.test(param) && !['params', 'raw', 'router', 'id', 'selected'].includes(param) ? param : 'itemId');

/** 주소 점검 (L5) — 페이지마다 주소가 서로 다른지, 만든 주소를 다시 읽으면 같은 값인지 */
export function routesCheck(c: Ctx): OutputFile {
  const fixed = c.pages.filter((p) => !p.param).map((p) => `${ROUTES}.${p.key}`);
  const items = c.pages.filter((p) => p.param);
  const at = (p: PageInfo) => segs(p.page.url).findIndex((s) => s.startsWith('['));
  return file(routesPath(c).replace(/\.ts$/, '.check.ts'), [
    '/** 사이트 주소 점검 — 겹치는 주소가 없는지, 만든 주소를 다시 읽으면 같은 값인지 */',
    `import { ${ROUTES}${items.length ? ', parseNumber, parseText' : ''} } from './site.routes';`,
    '',
    '/**',
    ' * 어긋난 것을 모은다 — 빈 배열이면 통과.',
    ' *   vitest · jest: expect(checkSiteRoutes()).toEqual([])  ·  개발 중: console.table(checkSiteRoutes())',
    ' */',
    'export function checkSiteRoutes(): string[] {',
    '  const fails: string[] = [];',
    `  const all: string[] = [${[...fixed, ...items.map((p) => `${ROUTES}.${p.key}('x-1')`)].join(', ')}];`,
    '  all.forEach((url, i) => {',
    '    if (all.indexOf(url) !== i) fails.push(`주소가 겹칩니다: ${url}`);',
    '  });',
    ...(items.length
      ? [
          `  const makers: [(id: string | number) => string, number][] = [${items.map((p) => `[${ROUTES}.${p.key}, ${at(p) + 1}]`).join(', ')}];`,
          '  for (const [make, at] of makers) {',
          "    for (const v of [1, 101, 0]) if (parseNumber(make(v).split('/')[at]) !== v) fails.push(`숫자 ${v} 를 다시 읽지 못합니다: ${make(v)}`);",
          "    for (const v of ['A-1', '한글 이름', 'a/b?c=1', '100%']) if (parseText(make(v).split('/')[at]) !== v) fails.push(`글자 ${v} 를 다시 읽지 못합니다: ${make(v)}`);",
          '  }',
          "  for (const raw of ['', 'abc', '1.5', '-1', '1e3']) if (parseNumber(raw) !== null) fails.push(`잘못된 값 \"${raw}\" 를 숫자로 읽음`);",
        ]
      : []),
    '  return fails;',
    '}',
  ]);
}

export { ind, kebab, lit, propKey };
