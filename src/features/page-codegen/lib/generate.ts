/**
 * 페이지 조립(4단계) 생성 — 3단계 화면을 주소에 놓고 서로 잇는다 (화면 · 폼 · 훅은 다시 만들지 않는다).
 *   L1 라우트 파일 하나에 모두 · L2 얇은 라우트 + 페이지 컴포넌트 · L3 경로 상수 · 제목(metadata)
 *   L4 주소 값 해석(잘못된 값이면 안내) · L5 error.tsx · 주소 값 점검
 * Next.js App Router. 주소 값은 useParams 로 읽는다 (서버 쪽 params 는 버전마다 모양이 다름).
 */
import { type ActiveRule, buildSpec, type ComponentInput, defaultApiSettings, defaultFormSettings, prefixKeyLit, hasBack, ind, itemRules, jsxText, kebab, pascalCase, makeFormCtx, propKey, screenCall, screenComponent, sharedUiImports, submitLabel, viewButton } from '@/entities/api';
import { pagePathOf, screenPathOf, structureOf, type StructureId, type StructureRule } from '@/shared/config/structure';
import type { GenerateResult, Level, OutputFile, Variants } from '@/shared/lib/generator';
import { directSpec, importSpec } from '@/shared/lib/modulePath';
import { loadStructure } from '@/shared/lib/project';
import { blocksOf } from '../model/blocks';
import { type PageInput, type PageSettings, type Slot, SLOTS } from '../model/types';
import { attrText, type BlockUses, blockJsx, constLines, newBlockUses, tipJsx } from './blocks';
import { afterEditOf, asPopup, detailParam, linkState, targetOf } from './plan';

const file = (path: string, code: string[]): OutputFile => ({ label: path.split('/').pop()!, path, code: code.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n' });
const quote = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/** 페이지 하나 — 주소 · 이름 */
export interface PageInfo {
  slot: Slot;
  screen: ComponentInput;
  title: string;
  /** 페이지 컴포넌트 이름 (ProductListPage) */
  page: string;
  /** 라우트 폴더 (products/ · products/[productId]/ · products/new/ · products/[productId]/edit/, 첫 화면이 / 면 빈 값) */
  dir: string;
  /** 주소 모양 (/products/[productId]) */
  url: string;
}

/** 주소에 넣는 항목 값 — 상세의 경로 값, 상세가 없으면 수정 화면이 받는 값. 상세와 수정은 같은 자리라 이름이 하나여야 한다 (Next.js) */
function itemParam(v: PageInput): { name: string; num: boolean } | null {
  if (v.detail?.api) {
    const p = detailParam(v.detail);
    return { name: p.name, num: p.type === 'number' };
  }
  if (!v.edit?.form) return null;
  const t = targetOf(v.edit);
  return { name: t.key, num: t.num };
}

export function makePages(v: PageInput): PageInfo[] {
  const base = v.base.trim().replace(/^\/+|\/+$/g, '');
  const root = base ? `${base}/` : '';
  return SLOTS.flatMap((slot) => {
    const screen = v[slot];
    if (!screen?.api || slot === 'remove' || (slot === 'detail' && asPopup(v))) return [];
    const name = pascalCase(screen.name) || 'Screen';
    const dir = slot === 'main' ? root : slot === 'form' ? `${root}new/` : `${root}[${itemParam(v)!.name}]/${slot === 'edit' ? 'edit/' : ''}`;
    return [{ slot, screen, title: v.titles[slot]?.trim() || name, page: `${slot === 'form' || slot === 'edit' ? name.replace(/Form$/, '') || name : name}Page`, dir, url: `/${dir.replace(/\/$/, '')}` }];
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
  /** 상세를 목록 위 레이어 팝업으로 — 주소 · 라우트 파일이 없다 */
  popup: { screen: ComponentInput; title: string; /** 상세가 받는 경로 값 */ name: string; num: boolean } | null;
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
  const popup = asPopup(v);
  const p = pages.some((x) => x.slot === 'detail' || x.slot === 'edit') ? itemParam(v) : null;
  return {
    v,
    level,
    kit: variants.kit === 'tailwind' ? 'tailwind' : 'sharedui',
    rule,
    sharedUi: settings.sharedUiPath,
    pages,
    has: (s) => pages.some((x) => x.slot === s),
    link: linkState(v).on,
    popup: popup && linkState(v).on ? { screen: v.detail!, title: v.titles.detail.trim() || pascalCase(v.detail!.name), name: detailParam(v.detail!).name, num: detailParam(v.detail!).type === 'number' } : null,
    routes: `${kebab(key).replace(/-/g, '_').toUpperCase()}_ROUTES`,
    routesFile: pagePathOf(rule, 'routes', { name: `${camel}.routes.ts` })!,
    id: p ? { name: p.name, local: /^[A-Za-z_$][\w$]*$/.test(p.name) && !['params', 'raw', 'router', 'id'].includes(p.name) ? p.name : 'detailId', num: p.num, parse: `parse${pascalCase(p.name)}` } : null,
  };
}

/** 폴더에 공개 API 가 있으면 그리로, 없으면 파일을 바로 */
const importFrom = (c: Ctx, from: string, to: string, index: boolean) => (index ? importSpec(c.rule, from, to) : directSpec(from, to));
const screenDomain = (s: ComponentInput) => screenCall(s, 3).spec.domain;
const domainOf = (p: PageInfo) => screenDomain(p.screen);
const viewPath = (c: Ctx, p: PageInfo) => pagePathOf(c.rule, 'view', { f: kebab(p.page.replace(/Page$/, '')), d: domainOf(p), name: `${p.page}.tsx` })!;
const routePath = (c: Ctx, dir: string, name = 'page.tsx') => pagePathOf(c.rule, 'route', { r: dir, name })!;

/** 화면 컴포넌트의 import 경로 — 3단계가 놓은 자리에서 */
function screenSpec(c: Ctx, screen: ComponentInput, from: string): string {
  const comp = screenComponent(screen);
  const to = screenPathOf(c.rule, 'view', { f: kebab(pascalCase(screen.name) || 'Screen'), d: screenDomain(screen), name: `${comp}.tsx` })!;
  return importFrom(c, from, to, !!c.rule.screen.index);
}
const screenImport = (c: Ctx, screen: ComponentInput, from: string) => `import { ${screenComponent(screen)} } from '${screenSpec(c, screen, from)}';`;
/** 팝업을 처음 열 때 받는 화면 — 첫 화면의 코드에서 빠진다 */
const lazyScreen = (c: Ctx, screen: ComponentInput, from: string): string[] => {
  const comp = screenComponent(screen);
  return [
    '/** 팝업을 처음 열 때 코드를 받는다 — 첫 화면은 그만큼 가벼워진다 */',
    `const ${comp} = dynamic(() => import('${screenSpec(c, screen, from)}').then((m) => m.${comp}), {`,
    '  loading: () => <p role="status" className="text-sm text-gray-500">불러오는 중…</p>,',
    '});',
    '',
  ];
};

const mainUrl = (c: Ctx) => c.pages.find((p) => p.slot === 'main')!.url;
/** 이동할 주소 식 — L3+ 는 경로 상수 */
const hrefMain = (c: Ctx) => (c.level >= 3 ? `${c.routes}.main` : quote(mainUrl(c)));
const hrefNew = (c: Ctx) => (c.level >= 3 ? `${c.routes}.create` : quote(c.pages.find((p) => p.slot === 'form')!.url));
/** 상세 · 수정 주소 식 — id = 항목 값 식. raw 면 주소에서 읽은 글자 그대로라 L1 · L2 에서 다시 바꾸지 않는다 */
function hrefItem(c: Ctx, slot: 'detail' | 'edit', id: string, raw = false): string {
  if (c.level >= 3) return `${c.routes}.${slot}(${id})`;
  const url = c.pages.find((p) => p.slot === slot)!.url;
  return `\`${url.replace(/\[[^\]]+\]/, `\${${c.id!.num || raw ? id : `encodeURIComponent(${id})`}}`)}\``;
}

/** 주소에서 읽은 항목 값 식 — num = 받는 쪽이 숫자인지 (화면마다 타입이 다를 수 있다) */
function itemValue(c: Ctx, num = c.id!.num): string {
  const { local } = c.id!;
  if (c.level >= 4) return num === c.id!.num ? local : `${num ? 'Number' : 'String'}(${local})`;
  return num ? `Number(${local})` : `decodeURIComponent(${local})`;
}

/** 삭제 버튼 — 3단계 화면(버튼 → 확인 창)을 그대로 놓는다. value = 항목 값 식 */
const removeJsx = (c: Ctx, value: (num: boolean) => string, done: string[]): string[] => {
  const t = targetOf(c.v.remove!);
  const head = `<${screenComponent(c.v.remove!)} ${t.key}={${value(t.num)}} onSuccess={() =>`;
  return done.length === 1 ? [`${head} ${done[0]}} />`] : [`${head} {`, ...ind(done.map((x) => (x.startsWith('//') ? x : `${x};`)), 2), '}} />'];
};

/** 상세의 버튼 조건 중 이 묶음에 버튼이 있는 것 */
const pageRules = (c: Ctx): ActiveRule[] => (c.v.detail?.api ? itemRules(c.v.detail).filter((r) => (r.key === 'edit' ? c.has('edit') : !!c.v.remove?.api)) : []);
/** 삭제 버튼 글자 — 막혔을 때 같은 글자의 꺼진 버튼을 놓는다 */
const removeLabel = (c: Ctx) => submitLabel(makeFormCtx(c.v.remove!.form!, defaultFormSettings(), c.level));

/**
 * 상세에 놓는 화면 — 조건이 있으면 수정 · 삭제 버튼을 상세 안(renderActions)에 그린다: 막힘은 상세를 불러온 뒤에 알 수 있다.
 * remove · edit = 그 버튼의 줄 (없으면 빈 배열)
 */
function detailJsx(c: Ctx, attrs: string[], rules: ActiveRule[], buttons: { remove: string[]; edit: string[] }, ui: Parameters<typeof viewButton>[0]): string[] {
  const comp = screenComponent(c.v.detail!);
  if (!rules.length) return [`<${comp}${attrs.map((x) => ` ${x}`).join('')} />`];
  const one = (key: 'remove' | 'edit', label: string) => {
    const lines = buttons[key];
    const r = rules.find((x) => x.key === key);
    if (!r || !lines.length) return lines;
    const off = viewButton(ui, label, { disabled: 'true' }).map((x) => x.replace('disabled={true}', 'disabled'));
    return r.hide ? [`{!blocked.${key} && (`, ...ind(lines, 2), ')}'] : [`{blocked.${key} ? (`, ...ind(off, 2), ') : (', ...ind(lines, 2), ')}'];
  };
  const why = rules.filter((r) => !r.hide);
  // 두 버튼의 이유가 같으면 한 번만
  const same = why.length === 2 && why[0].reason === why[1].reason;
  const reason = (expr: string) => `{${expr} && <p className="w-full text-right text-xs text-gray-500">{${expr}}</p>}`;
  const reasons = same ? [`{(blocked.remove ?? blocked.edit) && <p className="w-full text-right text-xs text-gray-500">{blocked.remove ?? blocked.edit}</p>}`] : why.map((r) => reason(`blocked.${r.key}`));
  return [
    `<${comp}`,
    ...ind(attrs, 2),
    '  renderActions={(blocked) => (',
    '    <>',
    ...ind([...one('remove', buttons.remove.length ? removeLabel(c) : ''), ...one('edit', '수정'), ...reasons], 6),
    '    </>',
    '  )}',
    '/>',
  ];
}

/** 상세 화면 → 목록 위 레이어 팝업. 고른 행의 값(selected)이 있을 때만 그린다 */
function popupJsx(c: Ctx, u: BlockUses, id: string, ui: Parameters<typeof viewButton>[0]): string[] {
  const { screen, title, name } = c.popup!;
  u.shared.add('LayerPopup');
  u.shared.add('CloseButton');
  const props = screenCall(screen, c.level).props;
  const attr = c.level >= 4 && props.some((x) => x.name === 'params') ? `params={{ ${propKey(name)}: selected }}` : `${name}={selected}`;
  const blocks = blocksOf(c.v, 'detail');
  const at = (where: 'top' | 'bottom') => blocks.filter((b) => b.at === where).flatMap((b) => blockJsx(b, u, `${id}-detail-${b.id}`, { popup: true }));
  const tip = c.v.tips?.detail;
  const rules = pageRules(c);
  const remove = [
    ...(c.v.remove?.api
      ? removeJsx(c, (num) => (num === c.popup!.num ? 'selected' : `${num ? 'Number' : 'String'}(selected)`), [
          'setSelected(null)',
          // L3 부터는 1단계의 "무효화할 조회 함수명" 이 목록을 다시 불러온다
          ...(c.level <= 2 ? [`queryClient.invalidateQueries({ queryKey: ${prefixKeyLit(buildSpec(c.v.main!.api!, defaultApiSettings(), c.level))} })`] : []),
        ])
      : []),
  ];
  const edit = c.has('edit') ? viewButton(ui, '수정', { onClick: `() => router.push(${hrefItem(c, 'edit', 'selected')})` }) : [];
  const actions = rules.length ? [] : [...remove, ...edit];
  const detail = detailJsx(c, [attr, ...(hasBack(screen) ? ['onBack={() => setSelected(null)}'] : [])], rules, { remove, edit }, ui);
  const heading = `<h2 className="min-w-0 text-lg font-semibold">${jsxText(title)}</h2>`;
  return [
    '{selected !== null && (',
    // 높이는 화면의 80%, 큰 화면에서도 560px 까지 — 제목 · 닫기는 위에 고정하고 내용만 스크롤 (LayerPopup 은 가로 화면 높이를 따로 정해 landscape 도 적는다)
    `  <LayerPopup isOpen OpenEvent={() => setSelected(null)} outClose close={false} role="dialog" aria-modal="true" aria-label=${attrText(title)} addClass="w-[90vw] max-h-[min(80dvh,560px)] landscape:max-h-[min(80dvh,560px)] md:w-[640px] md:px-6 md:py-5">`,
    '    <LayerPopup.Header addClass="mb-3 flex shrink-0 items-center justify-between gap-3">',
    ...(tip ? ['      <div className="flex min-w-0 items-center gap-2">', `        ${heading}`, ...ind(tipJsx(tip, u.shared, true), 8), '      </div>'] : [`      ${heading}`]),
    '      <CloseButton onClick={() => setSelected(null)} addClass="h-8 w-8 shrink-0 bg-[length:50%_50%] sm:h-8 sm:w-8 md:h-8 md:w-8" />',
    '    </LayerPopup.Header>',
    '    <LayerPopup.Body addClass="min-h-0 overscroll-contain">',
    ...(blocks.length
      ? ['      <div className="flex flex-col gap-4">', ...ind([...at('top'), ...detail, ...at('bottom')], 8), '      </div>']
      : ind(detail, 6)),
    '    </LayerPopup.Body>',
    ...(actions.length ? ['    <LayerPopup.Footer addClass="mt-4 flex shrink-0 justify-end gap-2">', ...ind(actions, 6), '    </LayerPopup.Footer>'] : []),
    '  </LayerPopup>',
    ')}',
  ];
}

/** 페이지 컴포넌트 — path = 놓일 파일 (L1 은 라우트 파일). content = 블록 내용 상수를 나눠 둘 파일 (L3+) */
function pageBody(c: Ctx, p: PageInfo, path: string, u: BlockUses, content: string | null): string[] {
  const L1 = c.level === 1;
  const comp = screenComponent(p.screen);
  const ui = { kit: c.kit, used: new Set<string>() };
  const call = p.slot === 'form' || p.slot === 'edit' ? null : screenCall(p.screen, c.level);
  const attrs: string[] = [];
  const lines: string[] = [];
  let push = false;
  let guard: string[] = [];
  // 화면이 밖에서 받는 props — L4+ 는 조회 조건 묶음(params) 하나
  for (const x of call?.props ?? []) {
    // L4+ 는 조회 조건 묶음 params 하나, 그 아래는 값마다 props
    if (c.level >= 4 && x.name === 'params') attrs.push(p.slot === 'detail' ? `params={{ ${c.id!.name === c.id!.local ? c.id!.name : `${propKey(c.id!.name)}: ${c.id!.local}`} }}` : 'params={{}}');
    else if (p.slot === 'detail' && x.name === c.id!.name) attrs.push(`${x.name}={${itemValue(c)}}`);
  }
  const popup = p.slot === 'main' ? c.popup : null;
  const lazy = !!popup && !!c.v.lazyDetail;
  if (popup) {
    // 행의 값과 상세가 받는 값의 타입이 다르면 바꿔 넣는다
    const row = screenCall(p.screen, 3).select!.shape;
    const same = row.kind === 'prim' && row.t === (popup.num ? 'number' : 'string');
    lines.push(`  const [selected, setSelected] = useState<${popup.num ? 'number' : 'string'} | null>(null);`);
    attrs.push(`onSelect={${same ? 'setSelected' : `(id) => setSelected(${popup.num ? 'Number' : 'String'}(id))`}}`);
  } else if (p.slot === 'main' && c.link) {
    push = true;
    attrs.push(`onSelect={(id) => router.push(${hrefItem(c, c.has('detail') ? 'detail' : 'edit', 'id')})}`);
  }
  if (p.slot === 'form' && c.v.afterSave === 'list' && c.has('main')) {
    push = true;
    attrs.push(`onSuccess={() => router.push(${hrefMain(c)})}`);
  }
  const toItem = (slot: 'detail' | 'edit') => hrefItem(c, slot, c.level >= 3 ? itemValue(c) : c.id!.local, true);
  if (p.slot === 'edit') {
    const t = targetOf(p.screen);
    const goal = afterEditOf(c.v);
    attrs.push(`${t.key}={${itemValue(c, t.num)}}`);
    if (goal) attrs.push(`onSuccess={() => router.push(${goal === 'detail' ? toItem('detail') : hrefMain(c)})}`);
    if (goal) push = true;
  }
  /** 항목 하나에 하는 일 — 삭제 버튼은 상세에, 상세가 없으면 수정에 */
  const actions: string[] = [];
  if (c.v.remove?.api && !c.popup && p.slot === (c.has('detail') ? 'detail' : 'edit')) {
    // 지운 항목의 주소로 뒤로 가지 않게 replace
    actions.push(...removeJsx(c, (num) => itemValue(c, num), [c.has('main') ? `router.replace(${hrefMain(c)})` : 'router.back()']));
    push = true;
  }
  const removeLines = [...actions];
  const editLines = p.slot === 'detail' && c.has('edit') ? viewButton(ui, '수정', { onClick: `() => router.push(${toItem('edit')})` }) : [];
  const rules = p.slot === 'detail' ? pageRules(c) : [];
  // 조건이 있으면 버튼은 상세 안에 (detailJsx)
  if (rules.length) {
    actions.length = 0;
    push = true;
  } else actions.push(...editLines);
  if (p.slot === 'detail' && c.has('main') && hasBack(p.screen)) {
    push = true;
    attrs.push(`onBack={() => router.push(${hrefMain(c)})}`);
  }
  const button: string[] = [];
  if (p.slot === 'main' && c.has('form')) button.push(...viewButton(ui, '등록', { onClick: `() => router.push(${hrefNew(c)})` }));
  if (p.slot === 'edit' && c.has('detail')) {
    // 주소 값이 잘못됐으면(L4+) 돌아갈 상세가 없다 — 첫 화면으로, 첫 화면도 없으면 버튼을 그리지 않는다
    const to = toItem('detail');
    const back = viewButton(ui, '상세로', { onClick: `() => router.push(${c.level >= 4 && c.has('main') ? `${c.id!.local} === null ? ${hrefMain(c)} : ${to}` : to})` });
    (c.level >= 4 && !c.has('main') ? actions : button).push(...back);
  } else if (p.slot !== 'main' && c.has('main')) button.push(...viewButton(ui, '목록으로'.replace('목록', c.v.main && screenCall(c.v.main, 3).a.kind === 'list' ? '목록' : '처음'), { onClick: `() => router.push(${hrefMain(c)})` }));
  if (button.length || actions.some((x) => x.includes('router.'))) push = true;
  const onItem = p.slot === 'detail' || p.slot === 'edit';
  if (onItem) {
    const { name, local, num, parse } = c.id!;
    const key = propKey(name);
    // pages 폴더가 함께 있는 프로젝트(FSD)는 Next.js 가 useParams 의 타입에 null 을 더한다 — ?. 로 두 경우 모두
    const take = (as: string) => `  const ${as} = useParams<{ ${key}: string }>()?.${key === name ? name : `[${key}]`} ?? '';`;
    if (c.level >= 4) {
      lines.push(take('raw'), `  const ${local} = ${parse}(raw);`);
      guard = [`      {${local} === null ? (`, `        <p role="alert" className="text-sm text-red-600">주소가 올바르지 않습니다. 목록에서 다시 골라 주세요.</p>`, `      ) : (`];
    } else lines.push(`  // 주소의 값은 늘 글자다${num ? ' — 숫자로 바꿔 넘긴다' : ' — 한글 · 기호는 풀어서 넘긴다'}`, take(local));
  }
  const jsx = p.slot === 'detail' ? detailJsx(c, attrs, rules, { remove: removeLines, edit: editLines }, ui) : [`<${comp}${attrs.map((x) => ` ${x}`).join('')} />`];
  const id = kebab(p.page.replace(/Page$/, ''));
  const blocks = blocksOf(c.v, p.slot);
  const at = (where: 'top' | 'bottom') => blocks.filter((b) => b.at === where).flatMap((b) => blockJsx(b, u, `${id}-${b.id}`));
  const top = at('top');
  const bottom = at('bottom');
  const layer = popup ? popupJsx(c, u, id, ui) : [];
  const refetch = layer.some((x) => x.includes('queryClient.'));
  if (refetch) lines.unshift('  const queryClient = useQueryClient();');
  if (layer.some((x) => x.includes('router.'))) push = true;
  // 주소 값이 잘못되면(L4+) 항목에 하는 버튼은 그리지 않는다
  const safe = actions.length && guard.length ? [`{${c.id!.local} !== null && (`, ...(actions.length > 1 ? ['  <>', ...ind(actions, 4), '  </>'] : ind(actions, 2)), ')}'] : actions;
  const buttons = [...safe, ...button];
  const h1 = `<h1 className="min-w-0 text-xl font-semibold">${jsxText(p.title)}</h1>`;
  const tip = c.v.tips?.[p.slot];
  const heading = tip ? ['<div className="flex min-w-0 items-center gap-2">', `  ${h1}`, ...ind(tipJsx(tip, u.shared, false), 2), '</div>'] : [h1];
  // 버튼은 고른 키트로, 블록 · 팝업은 늘 sharedUI
  const shared = new Set([...ui.used, ...u.shared]);
  const nav = [...(onItem ? ['useParams'] : []), ...(push ? ['useRouter'] : [])];
  const fromRoutes = c.level < 3 ? [] : [...([...jsx, ...buttons, ...layer].some((x) => x.includes(`${c.routes}.`)) ? [c.routes] : []), ...(onItem && c.level >= 4 ? [c.id!.parse] : [])];
  return [
    `'use client';`,
    '',
    ...(nav.length ? [`import { ${nav.join(', ')} } from 'next/navigation';`] : []),
    ...(lazy ? [`import dynamic from 'next/dynamic';`] : []),
    ...(popup ? [`import { useState } from 'react';`] : []),
    ...(refetch ? [`import { useQueryClient } from '@tanstack/react-query';`] : []),
    ...(u.link ? [`import Link from 'next/link';`] : []),
    ...(u.swiper ? [`import { SwiperSlide } from 'swiper/react';`] : []),
    ...(shared.size ? sharedUiImports(shared, c.sharedUi) : []),
    screenImport(c, p.screen, path),
    ...(popup && !lazy ? [screenImport(c, popup.screen, path)] : []),
    ...([...actions, ...jsx, ...layer].some((x) => c.v.remove?.api && x.includes(`<${screenComponent(c.v.remove)} `)) ? [screenImport(c, c.v.remove!, path)] : []),
    ...(fromRoutes.length ? [`import { ${fromRoutes.join(', ')} } from '${directSpec(path, c.routesFile)}';`] : []),
    ...(content && u.consts.size ? [`import { ${[...u.consts.keys()].join(', ')} } from '${directSpec(path, content)}';`] : []),
    '',
    ...(lazy ? lazyScreen(c, popup.screen, path) : []),
    ...(content ? [] : constLines(u, false)),
    `/** ${p.title} — ${p.url}. 불러오는 중 · 오류 · 빈 화면 처리는 ${comp} 안에 있다 */`,
    `export ${L1 ? 'default ' : ''}function ${p.page}() {`,
    ...(push ? ['  const router = useRouter();'] : []),
    ...lines,
    '',
    '  return (',
    '    <section className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:p-6">',
    ...(buttons.length ? [`      <div className="flex ${actions.length ? 'flex-wrap ' : ''}items-center justify-between gap-3">`, ...ind(heading, 8), `        <div className="${actions.length ? 'flex ' : ''}shrink-0${actions.length ? ' items-center gap-2' : ''}">`, ...ind(buttons, 10), '        </div>', '      </div>'] : ind(heading, 6)),
    ...ind(top, 6),
    ...(guard.length ? [...guard, ...ind(jsx, 8), '      )}'] : ind(jsx, 6)),
    ...ind([...bottom, ...layer], 6),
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
  const item = (s: 'detail' | 'edit') => at(s) && `(${id!.local}: string | number) => \`${at(s)!.replace(/\[[^\]]+\]/, `\${encodeURIComponent(${id!.local})}`)}\``;
  return file(c.routesFile, [
    `/** ${c.v.base.trim()} 페이지 주소 — 주소 글자는 여기 한 곳에만 둔다 */`,
    `export const ${c.routes} = {`,
    ...(at('main') ? [`  main: ${quote(at('main')!)},`] : []),
    ...(at('detail') ? [`  detail: ${item('detail')},`] : []),
    ...(at('edit') ? [`  edit: ${item('edit')},`] : []),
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
    c.has('detail') ? `    const raw = ${c.routes}.detail(v).split('/').pop()!;` : `    const raw = ${c.routes}.edit(v).split('/').slice(-2)[0];`,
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
  let swiper = false;
  for (const p of c.pages) {
    const route = routePath(c, p.dir);
    const u = newBlockUses(new Set());
    if (level === 1) {
      files.push(file(route, pageBody(c, p, route, u, null)));
      swiper ||= u.swiper;
      continue;
    }
    const view = viewPath(c, p);
    const content = level >= 3 ? view.replace(/\.tsx$/, '.content.ts') : null;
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
      file(view, pageBody(c, p, view, u, content)),
    );
    if (content && u.consts.size) files.push(file(content, [`/** ${p.page} 에 적은 글 · 이미지 — 내용만 바꿀 때는 이 파일만 */`, '', ...constLines(u, true)]));
    swiper ||= u.swiper;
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
  if (swiper) warnings.push('슬라이더는 swiper 패키지를 씁니다 — 프로젝트에 없으면 설치하세요 (npm install swiper).');
  const main = v.main?.api;
  if (level >= 3) {
    /** 저장 · 삭제한 뒤 가는 화면의 조회 중 1단계의 무효화에 없는 것 */
    const stale = (screen: ComponentInput | null | undefined, reads: (string | undefined)[]) => {
      const keys = screen?.api?.invalidateKeys.split(/[\s,]+/) ?? [];
      return screen?.api ? [...new Set(reads.filter((x): x is string => !!x && !keys.includes(x)))] : [];
    };
    const tell = (what: string, screen: ComponentInput | null | undefined, reads: (string | undefined)[]) => {
      const names = stale(screen, reads);
      if (names.length) warnings.push(`${what} (캐시가 남은 동안) — 1단계 ${screen!.api!.fnName} 의 "무효화할 조회 함수명" 에 ${names.join(' · ')} 을(를) 넣으세요.`);
    };
    if (main && v.afterSave === 'list') tell('등록한 뒤 목록에 새 항목이 바로 안 보일 수 있습니다', v.form, [main.fnName]);
    tell('수정한 뒤 고치기 전 값이 잠시 보일 수 있습니다', v.edit, [main?.fnName, v.detail?.api?.fnName, v.edit?.source?.fnName]);
    if (main) tell('삭제한 뒤 목록에 지운 항목이 남아 보일 수 있습니다', v.remove, [main.fnName]);
    const gone = [v.detail?.api?.fnName, v.edit?.source?.fnName].find((x) => x && v.remove?.api?.invalidateKeys.split(/[\s,]+/).includes(x));
    if (gone) warnings.push(`삭제한 항목을 다시 조회해 없음(404) 오류가 나고 이동이 늦어집니다 — 1단계 ${v.remove!.api!.fnName} 의 "무효화할 조회 함수명" 에서 ${gone} 을(를) 빼세요.`);
  }
  if (level >= 2 && v.main?.store === 'slice' && [v.form, v.edit].some((s) => s?.store === 'slice') && screenCall(v.main, level).search) warnings.push('2단계는 폼마다 app/store.ts 를 따로 만듭니다 — 검색 조건과 등록 · 수정 폼의 슬라이스를 한 app/store.ts 에 함께 넣으세요.');
  return { files, warnings };
}

/** 미리 보기 — 주소 모양과 그 라우트 파일 */
export const pageRoutes = (v: PageInput, structure?: StructureId) => {
  const rule = structureOf(structure ?? loadStructure());
  return makePages(v).map((p) => ({ url: p.url, title: p.title, slot: p.slot, path: pagePathOf(rule, 'route', { r: p.dir, name: 'page.tsx' })! }));
};
