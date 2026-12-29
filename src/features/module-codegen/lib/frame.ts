/**
 * 공통 틀 — 모든 페이지에 나오는 헤더 + 햄버거 메뉴 · 띠 공지 · LNB · 이동 경로 · 푸터 · 맨 위로 · 플로팅 버튼 · 하단 메뉴.
 * 메뉴는 한 파일(site.menu.ts)에서 정하고 모두가 그것을 읽는다. 묶는 곳은 app/(site)/layout.tsx — 프로젝트의 app/layout.tsx 는 건드리지 않는다.
 * 겹치는 순서: 본문 < 하단 메뉴(30) < 아래 띠 공지(35) < 헤더(40) < 위 띠 공지(50) < 팝업(100) < 햄버거 메뉴(<dialog> 라 늘 맨 위)
 */
import { jsxText } from '@/entities/api';
import type { OutputFile } from '@/shared/lib/generator';
import { directSpec } from '@/shared/lib/modulePath';
import type { BottomLink, FloatLink, FrameIcon, MenuNode, ScrollMode, SiteFrame, StripItem, StripPlace } from '../model/types';
import { pageItems } from './bind';
import { type Ctx, file, hrefOf, ind, libPath, lit, menuPath, pageById, routePath, Uses, viewIndex, viewPath, viewSpec } from './ctx';

const SLICE = 'site-frame';
const DOMAIN = 'site';
const at = (c: Ctx, name: string) => viewPath(c, SLICE, DOMAIN, name);

/** 아이콘 (24×24 선) — 쓰는 것만 생성 코드에 넣는다 */
export const FRAME_ICONS: Record<FrameIcon, { label: string; d: string }> = {
  home: { label: '집', d: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z' },
  search: { label: '돋보기', d: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4' },
  heart: { label: '하트', d: 'M12 20S4 15 4 9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15 12 20 12 20Z' },
  user: { label: '사람', d: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0' },
  cart: { label: '장바구니', d: 'M3 4h2l2.5 11h10L20 7H6M9 20h.01M16 20h.01' },
  list: { label: '목록', d: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01' },
  bell: { label: '종', d: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4Zm4 5h4' },
  chat: { label: '말풍선', d: 'M4 5h16v11H9l-5 4Z' },
  phone: { label: '전화', d: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1Z' },
  mail: { label: '편지', d: 'M4 6h16v12H4Zm0 1 8 6 8-6' },
};

const svg = (d: string, cls = 'h-6 w-6') => [
  `<svg viewBox="0 0 24 24" className="${cls}" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>`,
  `  <path d=${d.startsWith('{') ? d : `"${d}"`} />`,
  '</svg>',
];
const WRAP = 'mx-auto w-full max-w-7xl px-4 md:px-6';

/** 하단 메뉴를 켰는지 — 켜고 끄기 전에 저장한 것은 바로 가기가 있으면 켠 것 */
export const bottomOn = (f: SiteFrame) => f.bottom.on !== false && f.bottom.mobile.length + f.bottom.pc.length > 0;
export const footerScroll = (f: SiteFrame): ScrollMode => f.footer.scroll ?? 'static';
export const bottomScroll = (f: SiteFrame): ScrollMode => f.bottom.scroll ?? 'hide';

export const PLACES: StripPlace[] = ['top', 'under', 'bottom'];
/** 띠 공지 전부 */
export const stripsOf = (f: SiteFrame): StripItem[] => [{ id: 'strip', text: f.strip.text, page: f.strip.page, place: f.strip.place ?? 'top' }, ...(f.strip.more ?? [])];
export const stripScroll = (f: SiteFrame, p: StripPlace): ScrollMode => f.strip.scrolls?.[p] ?? 'static';
/** 이 자리에 만들 띠 */
const stripsAt = (f: SiteFrame, p: StripPlace) => (f.strip.on ? stripsOf(f).filter((s) => s.place === p && s.text.trim()) : []);
/** 이 자리의 띠가 화면에 붙는지 — 같은 쪽에 붙는 것들이 그 높이(--site-strip-*)만큼 비켜 선다 */
const stuckAt = (f: SiteFrame, p: StripPlace) => stripsAt(f, p).length > 0 && stripScroll(f, p) !== 'static';
const stripAbove = (f: SiteFrame) => stuckAt(f, 'top') || stuckAt(f, 'under');
const headerStuck = (f: SiteFrame) => f.header.on && f.header.scroll !== 'static';
/** 위에 붙은 헤더 · 띠 공지 아래에 붙일 때의 자리 (모바일 — 조건 칩 줄) */
export const stickyTop = (f: SiteFrame): string => {
  if (stripAbove(f)) return headerStuck(f) ? 'top-[calc(3.5rem+var(--site-strip-top,0px)+var(--site-strip-under,0px))]' : 'top-[calc(var(--site-strip-top,0px)+var(--site-strip-under,0px))]';
  return headerStuck(f) ? 'top-14' : 'top-0';
};
/** 하단 메뉴가 화면에 붙어 있는지 */
const bottomStuck = (f: SiteFrame) => bottomOn(f) && bottomScroll(f) !== 'static';
export const floatOn = (f: SiteFrame) => !!f.float?.on && f.float.links.length > 0;
/** 스크롤에 따라 숨고 나오는지 */
const moves = (m: ScrollMode) => m === 'hide' || m === 'show';
const MOVE_DOC: Record<ScrollMode, string> = { hide: '스크롤을 내리면 숨고 올리면 나온다', show: '스크롤을 내리면 나오고 올리면 숨는다', fixed: '늘 붙어 있다', static: '' };
/** 훅 부르기 — 거꾸로 움직이는 것은 when: 'up' */
const hideCall = (m: ScrollMode, enabled = '') => `useHideOnScroll(${[enabled || (m === 'show' ? 'true' : ''), m === 'show' ? "{ when: 'up' }" : ''].filter(Boolean).join(', ')})`;

const usedParts = (c: Ctx) => {
  const f = c.v.frame;
  return {
    header: f.header.on,
    footer: f.footer.on,
    lnb: f.lnb.on && f.menu.some((m) => m.children.length > 0),
    bottom: bottomOn(f),
    crumb: f.crumb,
    toTop: f.toTop,
    strips: PLACES.filter((p) => stripsAt(f, p).length > 0),
    float: floatOn(f),
    hides: (f.header.on && moves(f.header.scroll)) || (f.footer.on && moves(footerScroll(f))) || (bottomOn(f) && moves(bottomScroll(f))) || PLACES.some((p) => stuckAt(f, p) && moves(stripScroll(f, p))),
    stacks: PLACES.some((p) => stuckAt(f, p)),
    gate: c.v.pages.some((p) => p.needLogin),
  };
};

/** 메뉴 자료 — 헤더 · 햄버거 메뉴 · LNB · 이동 경로 · 푸터가 같이 읽는다 */
function menuFile(c: Ctx): OutputFile {
  const f = c.v.frame;
  const path = menuPath(c);
  const u = new Uses();
  const live = (nodes: MenuNode[]) => nodes.filter((n) => n.label.trim() && pageById(c, n.page));
  const node = (n: MenuNode, pad: string): string[] => {
    const kids = live(n.children);
    const head = `${pad}{ label: ${lit(n.label.trim())}, href: ${hrefOf(c, n.page, path, u)}`;
    return kids.length ? [`${head}, children: [`, ...kids.flatMap((k) => node(k, `${pad}  `)), `${pad}] },`] : [`${head} },`];
  };
  const menu = live(f.menu).flatMap((n) => node(n, '  '));
  const pages = c.pages.map((p) => {
    // 장바구니는 합계 줄이 아래에 붙는다 — 하단 메뉴와 겹치지 않게
    const hide = [...new Set([...p.page.hide, ...(pageItems(p.page).some((m) => m.def === 'cart') ? ['bottom' as const] : [])])];
    const more = [...(hide.length ? [`hide: [${hide.map(lit).join(', ')}]`] : []), ...(p.page.needLogin ? ['needLogin: true'] : [])];
    return `  { url: ${lit(p.page.url)}, title: ${lit(p.page.title.trim())}${more.length ? `, ${more.join(', ')}` : ''} },`;
  });
  return file(path, [
    ...u.lines(c.sharedUi),
    '',
    '/** 사이트 메뉴 · 페이지 — 헤더 · 햄버거 메뉴 · 옆 메뉴 · 이동 경로 · 푸터가 같이 읽는다. 메뉴를 바꿀 때는 이 파일만 고친다 */',
    'export interface SiteMenuItem {',
    '  label: string;',
    '  href: string;',
    '  children?: SiteMenuItem[];',
    '}',
    '/** 페이지마다 끌 수 있는 틀 */',
    "export type FramePart = 'lnb' | 'bottom' | 'crumb' | 'footer' | 'float';",
    'export interface SitePageInfo {',
    '  url: string;',
    '  title: string;',
    '  hide?: FramePart[];',
    '  needLogin?: boolean;',
    '}',
    '',
    `export const SITE_NAME = ${lit(f.name.trim() || '사이트')};`,
    '',
    'export const SITE_MENU: SiteMenuItem[] = [',
    ...menu,
    '];',
    '',
    'export const SITE_PAGES: SitePageInfo[] = [',
    ...pages,
    '];',
    '',
    "const parts = (path: string) => path.split('/').filter(Boolean);",
    "const isParam = (s: string) => s.startsWith('[');",
    '',
    '/** 주소에 맞는 페이지 — 고정 주소(/products/new)가 주소 값(/products/[productId])보다 먼저 */',
    'export function pageOf(pathname: string): SitePageInfo | undefined {',
    '  const now = parts(pathname);',
    '  const hits = SITE_PAGES.filter((p) => parts(p.url).length === now.length && parts(p.url).every((s, i) => isParam(s) || s === now[i]));',
    '  return hits.sort((a, b) => parts(a.url).filter(isParam).length - parts(b.url).filter(isParam).length)[0];',
    '}',
    '',
    '/** 이 페이지에서 끈 틀인지 */',
    'export const isHidden = (pathname: string, part: FramePart) => !!pageOf(pathname)?.hide?.includes(part);',
    '',
    '/** 지금 주소가 이 메뉴이거나 그 아래인지 (첫 화면 / 는 정확히 같을 때만) */',
    "export const isUnder = (pathname: string, href: string) => pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));",
    '',
    '/** 지금 페이지까지의 메뉴 — [큰 메뉴, 하위 메뉴]. 주소가 가장 길게 맞는 것 */',
    'export function trailOf(pathname: string): SiteMenuItem[] {',
    '  const trails = SITE_MENU.flatMap((m) => [[m], ...(m.children ?? []).map((k) => [m, k])]);',
    '  const href = (t: SiteMenuItem[]) => t[t.length - 1].href;',
    '  const hits = trails.filter((t) => isUnder(pathname, href(t)));',
    '  return hits.sort((a, b) => href(b).length - href(a).length || b.length - a.length)[0] ?? [];',
    '}',
  ]);
}

/** 스크롤 숨김 훅 */
const hideHook = (c: Ctx) =>
  file(libPath(c, 'useHideOnScroll.ts'), [
    `'use client';`,
    '',
    `import { useEffect, useState } from 'react';`,
    '',
    '/**',
    ' * 스크롤을 내리면 숨기고(true) 올리면 보인다(false) — 헤더 · 푸터 · 하단 메뉴 · 띠 공지.',
    " * - when: 'up' 이면 거꾸로 — 올리면 숨기고 내리면 보인다",
    ' * - 맨 위 근처(threshold px 안)와 페이지 맨 끝에서는 늘 보인다',
    ' * - 손떨림으로 깜빡이지 않게 delta px 이상 움직였을 때만 바꾼다',
    ' */',
    "export function useHideOnScroll(enabled = true, { when = 'down', threshold = 80, delta = 8 }: { when?: 'down' | 'up'; threshold?: number; delta?: number } = {}): boolean {",
    '  const [hidden, setHidden] = useState(false);',
    '  useEffect(() => {',
    '    if (!enabled) return;',
    '    let last = window.scrollY;',
    '    const onScroll = () => {',
    '      const y = window.scrollY;',
    '      const atEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 2;',
    '      if (y <= threshold || atEnd) {',
    '        setHidden(false);',
    '        last = y;',
    '        return;',
    '      }',
    '      if (Math.abs(y - last) < delta) return;',
    "      setHidden(when === 'down' ? y > last : y < last);",
    '      last = y;',
    '    };',
    "    window.addEventListener('scroll', onScroll, { passive: true });",
    "    return () => window.removeEventListener('scroll', onScroll);",
    '  }, [enabled, when, threshold, delta]);',
    '  return enabled && hidden;',
    '}',
  ]);

/** 붙어 있는 띠의 높이를 다른 틀에 알리는 훅 */
const barHook = (c: Ctx) =>
  file(libPath(c, 'useBarHeight.ts'), [
    `'use client';`,
    '',
    `import { useEffect, useState } from 'react';`,
    '',
    '/**',
    ' * 화면에 붙은 띠(헤더 · 띠 공지)의 높이를 CSS 변수로 알린다 — 같은 쪽에 붙는 다른 것이 그만큼 비켜 선다.',
    ' * 숨었거나 닫혔으면 0px. 돌려주는 ref 를 그 띠에 단다',
    ' */',
    "export function useBarHeight(name: `--${string}`, shown: boolean) {",
    '  const [el, ref] = useState<HTMLElement | null>(null);',
    '  useEffect(() => {',
    '    if (!el) return;',
    '    const root = document.documentElement;',
    "    const write = () => root.style.setProperty(name, `${shown ? el.offsetHeight : 0}px`);",
    '    write();',
    '    const watch = new ResizeObserver(write);',
    '    watch.observe(el);',
    '    return () => {',
    '      watch.disconnect();',
    '      root.style.removeProperty(name);',
    '    };',
    '  }, [el, name, shown]);',
    '  return ref;',
    '}',
  ]);

/** 숨길 때 — 자리에서 밀려 나가고, 숨은 동안 초점이 들어가지 않는다 (visibility) */
const HIDE_MOVE = 'transition-[transform,visibility] duration-300 motion-reduce:transition-none';
/** 다른 띠를 비켜 서는 것은 자리(top)도 함께 움직인다 */
const STACK_MOVE = 'transition-[top,transform,visibility] duration-300 motion-reduce:transition-none';

function headerFile(c: Ctx): OutputFile {
  const { header } = c.v.frame;
  const path = at(c, 'SiteHeader');
  const u = new Uses();
  u.add('next/navigation', 'usePathname').def('next/link', 'Link').react('useEffect', 'useRef', 'useState').add(directSpec(path, menuPath(c)), 'isUnder', 'SITE_MENU', 'SITE_NAME');
  const hide = moves(header.scroll);
  const f = c.v.frame;
  // 헤더 위 띠 공지가 붙어 있으면 그 아래로, 헤더 아래 띠 공지가 붙으면 헤더가 높이를 알린다
  const below = stuckAt(f, 'top');
  const tells = stuckAt(f, 'under') && headerStuck(f);
  if (tells) u.add(directSpec(path, libPath(c, 'useBarHeight.ts')), 'useBarHeight');
  const stick = `sticky ${below ? 'top-[var(--site-strip-top,0px)]' : 'top-0'} z-40`;
  if (hide) u.add(directSpec(path, libPath(c, 'useHideOnScroll.ts')), 'useHideOnScroll');
  const login = pageById(c, header.login) ? hrefOf(c, header.login, path, u) : null;
  // 메뉴 글자가 많으면 태블릿에서 한 줄에 들어가지 않아 lg 부터 펼친다
  const wide = c.v.frame.menu.length > 6 || c.v.frame.menu.reduce((n, m) => n + m.label.length, 0) > 26;
  const bp = wide ? { nav: 'hidden lg:block', menu: 'lg:hidden', login: 'hidden lg:inline-flex' } : { nav: 'hidden md:block', menu: 'md:hidden', login: 'hidden md:inline-flex' };
  const center = header.logo === 'center';
  const left = header.drawer === 'left';
  const logo = ['<Link href="/" className="inline-flex h-11 shrink-0 items-center text-lg font-bold text-gray-900">', '  {SITE_NAME}', '</Link>'];
  const nav = [
    `<nav aria-label="주 메뉴" className="${bp.nav}">`,
    '  <ul className="flex items-center gap-1">',
    '    {SITE_MENU.map((m) => (',
    '      <li key={m.label} className="group relative">',
    '        <Link',
    '          href={m.href}',
    "          aria-current={isUnder(pathname, m.href) ? 'page' : undefined}",
    '          className="inline-flex h-11 items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium text-gray-700 hover:text-blue-800 aria-[current=page]:font-semibold aria-[current=page]:text-blue-800"',
    '        >',
    '          {m.label}',
    '        </Link>',
    '        {/* 하위 메뉴 — 마우스를 올리거나 키보드 초점이 들어오면 펼친다 */}',
    '        {m.children && (',
    '          <ul className="invisible absolute left-0 top-full min-w-40 rounded-lg border border-gray-200 bg-white p-1 opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">',
    '            {m.children.map((k) => (',
    '              <li key={k.label}>',
    "                <Link href={k.href} aria-current={pathname === k.href ? 'page' : undefined} className=\"block whitespace-nowrap rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 aria-[current=page]:font-semibold aria-[current=page]:text-blue-800\">",
    '                  {k.label}',
    '                </Link>',
    '              </li>',
    '            ))}',
    '          </ul>',
    '        )}',
    '      </li>',
    '    ))}',
    '  </ul>',
    '</nav>',
  ];
  const burger = [`<button ref={button} type="button" aria-label="메뉴 열기" aria-haspopup="dialog" onClick={() => setOpen(true)} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-50 ${bp.menu}">`, ...ind(svg('M4 6h16M4 12h16M4 18h16'), 2), '</button>'];
  const loginLink = login ? [`<Link href={${login}} className="${bp.login} h-9 items-center rounded-lg border border-gray-300 px-3 text-sm text-gray-700 hover:border-blue-800 hover:text-blue-800">`, '  로그인', '</Link>'] : [];
  const side = (lines: string[], cls: string) => [`<div className="${cls}">`, ...ind(lines, 2), '</div>'];
  const row = center
    ? [...side([...(left ? burger : []), ...nav], 'flex min-w-0 items-center'), ...logo, ...side([...loginLink, ...(left ? [] : burger)], 'flex items-center justify-end gap-2')]
    : [...(left ? burger : []), ...logo, ...nav, ...side([...loginLink, ...(left ? [] : burger)], 'ml-auto flex items-center gap-2')];
  return file(path, [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    `/** 헤더 — 넓은 화면은 메뉴를 가로로, 모바일은 ☰ → ${left ? '왼쪽' : '오른쪽'}에서 밀려 나오는 메뉴${hide ? `. ${MOVE_DOC[header.scroll]}` : ''} */`,
    'export function SiteHeader() {',
    "  const pathname = usePathname() ?? '/';",
    '  const [open, setOpen] = useState(false);',
    '  const button = useRef<HTMLButtonElement>(null);',
    ...(hide
      ? ['  /** 키보드 초점이 헤더 안에 있으면 숨기지 않는다 */', '  const [focused, setFocused] = useState(false);', `  const hidden = ${hideCall(header.scroll)} && !focused && !open;`]
      : []),
    ...(tells ? [`  const bar = useBarHeight('--site-header', ${hide ? '!hidden' : 'true'});`] : []),
    '  // 다른 페이지로 가면 메뉴를 닫는다',
    '  useEffect(() => setOpen(false), [pathname]);',
    '',
    '  return (',
    '    <>',
    '      <header',
    ...(tells ? ['        ref={bar}'] : []),
    ...(hide ? ["        onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}", '        onBlur={() => setFocused(false)}', "        data-hidden={hidden || undefined}"] : []),
    `        className=${hide ? `{\`${stick} border-b border-gray-200 bg-white ${below ? STACK_MOVE : HIDE_MOVE} \${hidden ? 'invisible -translate-y-full' : ''}\`}` : `"${header.scroll === 'fixed' ? `${stick} ${below ? 'transition-[top] duration-300 motion-reduce:transition-none ' : ''}` : 'relative z-40 '}border-b border-gray-200 bg-white"`}`,
    '      >',
    `        <div className="${WRAP} ${center ? 'grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-4 md:h-16' : 'flex h-14 items-center gap-4 md:h-16'}">`,
    ...ind(row, 10),
    '        </div>',
    '      </header>',
    '      {open && (',
    '        <SiteDrawer',
    '          pathname={pathname}',
    '          onClose={() => {',
    '            setOpen(false);',
    '            button.current?.focus();',
    '          }}',
    '        />',
    '      )}',
    '    </>',
    '  );',
    '}',
    '',
    '/** 햄버거 메뉴 — <dialog> 라 초점이 밖으로 나가지 않고 Esc 로 닫힌다. 열린 동안 뒤 화면은 스크롤되지 않는다 */',
    'function SiteDrawer({ pathname, onClose }: { pathname: string; onClose: () => void }) {',
    '  const dialog = useRef<HTMLDialogElement>(null);',
    '  const [shown, setShown] = useState(false);',
    '  useEffect(() => {',
    '    const el = dialog.current;',
    '    if (el && !el.open) el.showModal();',
    '    const frame = requestAnimationFrame(() => setShown(true));',
    '    const before = document.body.style.overflow;',
    "    document.body.style.overflow = 'hidden';",
    '    return () => {',
    '      cancelAnimationFrame(frame);',
    '      document.body.style.overflow = before;',
    '    };',
    '  }, []);',
    '  // 먼저 닫아야 초점을 메뉴 단추로 돌려줄 수 있다 (열린 동안 뒤 화면은 초점을 받지 못한다)',
    '  const close = () => {',
    '    dialog.current?.close();',
    '    onClose();',
    '  };',
    '',
    '  return (',
    '    <dialog',
    '      ref={dialog}',
    '      aria-label="메뉴"',
    '      onCancel={(e) => {',
    '        e.preventDefault();',
    '        close();',
    '      }}',
    '      // 메뉴 밖(어두운 곳)을 누르면 닫는다',
    '      onClick={(e) => e.target === e.currentTarget && close()}',
    `      className={\`m-0 ${left ? 'mr-auto' : 'ml-auto'} h-dvh max-h-none w-[min(80vw,320px)] max-w-none bg-white p-0 text-gray-900 transition-transform duration-300 backdrop:bg-black/50 motion-reduce:transition-none \${shown ? 'translate-x-0' : '${left ? '-translate-x-full' : 'translate-x-full'}'}\`}`,
    '    >',
    '      <div className="flex h-full flex-col">',
    '        <div className="flex h-14 shrink-0 items-center justify-between border-b border-gray-200 pl-4 pr-2">',
    '          <b className="text-md">{SITE_NAME}</b>',
    '          <button type="button" aria-label="메뉴 닫기" onClick={close} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-50">',
    ...ind(svg('M6 6l12 12M18 6 6 18'), 12),
    '          </button>',
    '        </div>',
    '        <nav aria-label="모바일 메뉴" className="min-h-0 flex-1 overflow-y-auto p-2">',
    '          <ul>',
    '            {SITE_MENU.map((m) => (',
    '              <li key={m.label} className="border-b border-gray-100 last:border-0">',
    '                {m.children ? (',
    '                  // 하위 메뉴 — 지금 보는 메뉴는 펼쳐 둔다',
    '                  <details open={isUnder(pathname, m.href) || m.children.some((k) => isUnder(pathname, k.href))}>',
    '                    <summary className="flex min-h-11 cursor-pointer items-center px-3 text-base font-medium">{m.label}</summary>',
    '                    <ul className="pb-2 pl-3">',
    '                      {[{ label: `${m.label} 전체`, href: m.href }, ...m.children.filter((k) => k.href !== m.href)].map((k) => (',
    '                        <li key={k.label}>',
    '                          <DrawerLink href={k.href} label={k.label} active={pathname === k.href} onClose={close} />',
    '                        </li>',
    '                      ))}',
    '                    </ul>',
    '                  </details>',
    '                ) : (',
    '                  <DrawerLink href={m.href} label={m.label} active={isUnder(pathname, m.href)} onClose={close} />',
    '                )}',
    '              </li>',
    '            ))}',
    '          </ul>',
    '        </nav>',
    ...(login
      ? ['        <div className="shrink-0 border-t border-gray-200 p-4">', `          <Link href={${login}} onClick={close} className="flex h-11 items-center justify-center rounded-lg bg-blue-800 text-sm font-semibold text-white">`, '            로그인', '          </Link>', '        </div>']
      : []),
    '      </div>',
    '    </dialog>',
    '  );',
    '}',
    '',
    'function DrawerLink({ href, label, active, onClose }: { href: string; label: string; active: boolean; onClose: () => void }) {',
    '  return (',
    "    <Link href={href} onClick={onClose} aria-current={active ? 'page' : undefined} className=\"flex min-h-11 items-center rounded-lg px-3 text-base text-gray-700 hover:bg-gray-50 aria-[current=page]:font-semibold aria-[current=page]:text-blue-800\">",
    '      {label}',
    '    </Link>',
    '  );',
    '}',
  ]);
}

function lnbFile(c: Ctx): OutputFile {
  const path = at(c, 'SiteLnb');
  const u = new Uses().def('next/link', 'Link').add('next/navigation', 'usePathname').add(directSpec(path, menuPath(c)), 'isHidden', 'trailOf');
  const { header, lnb } = c.v.frame;
  return file(path, [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    '/** 옆 메뉴(LNB) — 지금 큰 메뉴의 하위 메뉴. 넓은 화면은 옆에 세로로 따라오고, 그 아래 너비는 가로로 넘기는 탭 */',
    'export function SiteLnb() {',
    "  const pathname = usePathname() ?? '/';",
    '  const trail = trailOf(pathname);',
    '  const items = trail[0]?.children ?? [];',
    "  if (!items.length || isHidden(pathname, 'lnb')) return null;",
    '  return (',
    `    <aside className="min-w-0 pt-4 lg:w-52 lg:shrink-0 lg:py-6 ${lnb.side === 'right' ? 'lg:order-last' : ''}">`,
    `      <nav aria-label={\`\${trail[0].label} 하위 메뉴\`} className="lg:sticky ${stripAbove(c.v.frame) ? (headerStuck(c.v.frame) ? 'lg:top-[calc(6rem+var(--site-strip-top,0px)+var(--site-strip-under,0px))]' : 'lg:top-[calc(1.5rem+var(--site-strip-top,0px)+var(--site-strip-under,0px))]') : headerStuck(c.v.frame) ? 'lg:top-24' : 'lg:top-6'}">`,
    '        <p className="mb-2 hidden px-3 text-lg font-bold text-gray-900 lg:block">{trail[0].label}</p>',
    '        <ul className="flex gap-1 overflow-x-auto border-b border-gray-200 lg:block lg:border-0">',
    '          {items.map((m) => (',
    '            <li key={m.label} className="shrink-0">',
    '              <Link',
    '                href={m.href}',
    "                aria-current={trail[1] === m ? 'page' : undefined}",
    '                className="flex min-h-11 items-center whitespace-nowrap px-3 text-sm text-gray-600 hover:text-blue-800 aria-[current=page]:border-b-2 aria-[current=page]:border-blue-800 aria-[current=page]:font-semibold aria-[current=page]:text-blue-800 lg:rounded-lg lg:aria-[current=page]:border-0 lg:aria-[current=page]:bg-blue-50"',
    '              >',
    '                {m.label}',
    '              </Link>',
    '            </li>',
    '          ))}',
    '        </ul>',
    '      </nav>',
    '    </aside>',
    '  );',
    '}',
  ].map((l) => l.replace(/ +"/g, '"').replace(/className="([^"]*?) "/g, 'className="$1"')));
}

function crumbFile(c: Ctx): OutputFile {
  const path = at(c, 'SiteCrumb');
  const u = new Uses().def('next/link', 'Link').add('next/navigation', 'usePathname').add(directSpec(path, menuPath(c)), 'isHidden', 'pageOf', 'trailOf');
  return file(path, [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    '/** 이동 경로 — 홈 › 메뉴 › 페이지. 첫 화면에는 나오지 않는다 */',
    'export function SiteCrumb() {',
    "  const pathname = usePathname() ?? '/';",
    '  const title = pageOf(pathname)?.title;',
    "  if (pathname === '/' || !title || isHidden(pathname, 'crumb')) return null;",
    '  // 메뉴에 있는 페이지면 마지막이 지금 페이지다',
    '  const trail = trailOf(pathname).filter((m) => m.href !== pathname);',
    '  return (',
    '    <nav aria-label="이동 경로" className="mb-3">',
    '      <ol className="flex flex-wrap items-center gap-x-1.5 text-xs text-gray-500">',
    "        {[{ label: '홈', href: '/' }, ...trail].map((m) => (",
    '          <li key={m.href} className="flex items-center gap-1.5">',
    '            <Link href={m.href} className="inline-flex min-h-6 items-center hover:text-blue-800">',
    '              {m.label}',
    '            </Link>',
    '            <span aria-hidden>›</span>',
    '          </li>',
    '        ))}',
    '        <li aria-current="page" className="font-medium text-gray-900">',
    '          {title}',
    '        </li>',
    '      </ol>',
    '    </nav>',
    '  );',
    '}',
  ]);
}

function footerFile(c: Ctx): OutputFile {
  const path = at(c, 'SiteFooter');
  const { footer } = c.v.frame;
  const u = new Uses().add('next/navigation', 'usePathname').add(directSpec(path, menuPath(c)), 'isHidden', 'SITE_NAME');
  const groups = footer.groups.map((g) => ({ title: g.title.trim(), links: g.links.filter((l) => l.label.trim() && pageById(c, l.page)) })).filter((g) => g.title && g.links.length);
  if (groups.length) u.def('next/link', 'Link').react('useState');
  const mode = footerScroll(c.v.frame);
  const hide = moves(mode);
  const lift = stuckAt(c.v.frame, 'bottom') ? 'bottom-[var(--site-strip-bottom,0px)]' : 'bottom-0';
  if (hide) u.react('useState').add(directSpec(path, libPath(c, 'useHideOnScroll.ts')), 'useHideOnScroll');
  // 화면 아래에 붙이면 하단 메뉴와 같은 자리다 — 그 높이만큼 안쪽을 비우고(내용이 가려지지 않게), 하단 메뉴가 비워 둔 자리와는 겹친다
  const bottom = c.v.frame.bottom;
  const under = bottomOn(c.v.frame) && bottomScroll(c.v.frame) !== 'static';
  const room = under ? [bottom.mobile.length ? 'pb-[calc(3.5rem+1px+env(safe-area-inset-bottom))] -mb-[calc(3.5rem+1px+env(safe-area-inset-bottom))]' : '', bottom.pc.length ? 'md:pb-24 md:-mb-24' : bottom.mobile.length ? 'md:pb-0 md:mb-0' : ''].filter(Boolean).join(' ') : '';
  const base = `mt-10 border-t border-gray-200 bg-gray-50${mode === 'static' ? '' : ` sticky ${lift} z-20${room ? ` ${room}` : ''}`}`;
  // 긴 푸터가 화면을 다 가리지 않게
  const cap = mode === 'static' ? '' : ' scrollbar-thin max-h-[50dvh] overflow-y-auto';
  const rows = groups.map((g) => `  { title: ${lit(g.title)}, links: [${g.links.map((l) => `{ label: ${lit(l.label.trim())}, href: ${hrefOf(c, l.page, path, u)} }`).join(', ')}] },`);
  const cols = groups.length <= 2 ? 'md:grid-cols-2' : groups.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-4';
  return file(path, [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    ...(rows.length ? ['/** 링크 묶음 */', 'const FOOTER_GROUPS = [', ...rows, '];', ''] : []),
    `/** 푸터 — ${rows.length ? '링크 묶음은 넓은 화면에서 여러 열, 모바일에서는 제목을 눌러 펼친다' : '회사 정보'}${mode === 'static' ? '' : hide ? `. 화면 아래에 붙고, ${MOVE_DOC[mode]}` : '. 늘 화면 아래에 붙어 있다'} */`,
    'export function SiteFooter() {',
    "  const pathname = usePathname() ?? '/';",
    ...(hide ? ['  /** 키보드 초점이 푸터 안에 있으면 숨기지 않는다 */', '  const [focused, setFocused] = useState(false);', "  const off = isHidden(pathname, 'footer');", `  const hidden = ${hideCall(mode, '!off')} && !focused;`, '  if (off) return null;'] : ["  if (isHidden(pathname, 'footer')) return null;"]),
    '  return (',
    ...(hide
      ? ['    <footer', "      onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}", '      onBlur={() => setFocused(false)}', '      data-hidden={hidden || undefined}', `      className={\`${base} ${HIDE_MOVE} \${hidden ? 'invisible translate-y-full' : ''}\`}`, '    >']
      : [`    <footer className="${base}">`]),
    `      <div className="${WRAP} ${mode === 'static' ? 'py-6 md:py-10' : 'py-4'}${cap}">`,
    ...(rows.length ? [`        <div className="grid ${cols} md:gap-8">`, '          {FOOTER_GROUPS.map((g) => (', '            <FooterGroup key={g.title} {...g} />', '          ))}', '        </div>'] : []),
    `        <div className="${rows.length ? 'mt-6 ' : ''}text-xs leading-relaxed text-gray-500">`,
    '          <b className="text-sm text-gray-700">{SITE_NAME}</b>',
    ...(footer.text.trim() ? [`          <p className="mt-1 whitespace-pre-line break-keep">${/[\r\n]/.test(footer.text) ? `{${lit(footer.text.trim())}}` : jsxText(footer.text.trim())}</p>`] : []),
    '        </div>',
    '      </div>',
    '    </footer>',
    '  );',
    '}',
    ...(rows.length
      ? [
          '',
          'function FooterGroup({ title, links }: (typeof FOOTER_GROUPS)[number]) {',
          '  const [open, setOpen] = useState(false);',
          '  return (',
          '    <section className="border-b border-gray-200 md:border-0">',
          '      <h2 className="text-sm font-semibold text-gray-900">',
          '        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center justify-between md:hidden">',
          '          {title}',
          "          <span aria-hidden>{open ? '−' : '+'}</span>",
          '        </button>',
          '        <span className="hidden md:block">{title}</span>',
          '      </h2>',
          "      <ul className={`pb-3 md:mt-3 md:block md:pb-0 ${open ? 'block' : 'hidden'}`}>",
          '        {links.map((l) => (',
          '          <li key={l.label}>',
          '            <Link href={l.href} className="flex min-h-11 items-center text-sm text-gray-600 hover:text-blue-800 md:min-h-8">',
          '              {l.label}',
          '            </Link>',
          '          </li>',
          '        ))}',
          '      </ul>',
          '    </section>',
          '  );',
          '}',
        ]
      : []),
  ]);
}

function bottomFile(c: Ctx): OutputFile {
  const path = at(c, 'SiteBottomMenu');
  const b = c.v.frame.bottom;
  const live = (l: BottomLink[]) => l.filter((x) => x.label.trim() && pageById(c, x.page));
  const mobile = live(b.mobile);
  const pc = live(b.pc);
  const mode = bottomScroll(c.v.frame);
  const hide = moves(mode);
  const lift = stuckAt(c.v.frame, 'bottom') ? 'mb-[var(--site-strip-bottom,0px)] ' : '';
  const side = { left: 'ml-6', center: 'mx-auto', right: 'ml-auto mr-6' }[b.place ?? 'center'];
  const stuck = mode !== 'static';
  const u = new Uses().def('next/link', 'Link').add('next/navigation', 'usePathname').add(directSpec(path, menuPath(c)), 'isHidden', 'isUnder');
  if (stuck) u.react('useEffect', 'useState');
  if (hide) u.add(directSpec(path, libPath(c, 'useHideOnScroll.ts')), 'useHideOnScroll');
  const icons = [...new Set([...mobile, ...pc].map((x) => x.icon))];
  const row = (x: BottomLink) => `  { label: ${lit(x.label.trim())}, href: ${hrefOf(c, x.page, path, u)}, icon: ICONS.${x.icon} },`;
  const lists = [...(mobile.length ? ['/** 모바일 — 화면 너비 전체의 탭 막대 */', 'const MOBILE_LINKS = [', ...mobile.map(row), '];', ''] : []), ...(pc.length ? [`/** 넓은 화면 — ${{ left: '왼쪽', center: '가운데', right: '오른쪽' }[b.place ?? 'center']} 아래에 뜬 막대 */`, 'const PC_LINKS = [', ...pc.map(row), '];', ''] : [])];
  const both = mobile.length && pc.length;
  return file(path, [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    'const ICONS = {',
    ...icons.map((i) => `  ${i}: '${FRAME_ICONS[i].d}',`),
    '};',
    '',
    ...lists,
    ...(stuck
      ? ['/**', ` * 하단 메뉴 — ${hide ? `${MOVE_DOC[mode]}. 맨 위 · 맨 끝에서는 늘 보이고, 키보드 초점이 안에 있으면 숨지 않는다` : '늘 화면 아래에 붙어 있다'}.`, ' * 모바일에서 입력칸을 쓰는 동안은 치운다 (화면 키보드 위로 올라와 입력칸을 가림)', ' */']
      : ['/** 하단 메뉴 — 화면에 붙지 않고 페이지 맨 끝에 놓인다 */']),
    'export function SiteBottomMenu() {',
    "  const pathname = usePathname() ?? '/';",
    ...(hide ? ['  const [focused, setFocused] = useState(false);'] : []),
    ...(stuck
      ? [
          '  const [typing, setTyping] = useState(false);',
          "  const off = isHidden(pathname, 'bottom');",
          `  const hidden = ${hide ? `(${hideCall(mode, '!off')} && !focused) || typing` : 'typing'};`,
          '  useEffect(() => {',
          "    const isInput = (t: EventTarget | null) => t instanceof HTMLElement && t.matches('input:not([type=checkbox], [type=radio], [type=button]), textarea, select') && window.matchMedia('(max-width: 767px)').matches;",
          '    const onIn = (e: FocusEvent) => setTyping(isInput(e.target));',
          '    const onOut = () => setTyping(false);',
          "    document.addEventListener('focusin', onIn);",
          "    document.addEventListener('focusout', onOut);",
          '    return () => {',
          "      document.removeEventListener('focusin', onIn);",
          "      document.removeEventListener('focusout', onOut);",
          '    };',
          '  }, []);',
          '  if (off) return null;',
        ]
      : ["  if (isHidden(pathname, 'bottom')) return null;"]),
    '  return (',
    '    <>',
    ...(stuck ? ['      {/* 메뉴 높이만큼 비워 마지막 내용이 가려지지 않게 */}', `      <div aria-hidden className="${mobile.length ? 'h-[calc(3.5rem+1px+env(safe-area-inset-bottom))]' : ''} ${pc.length ? (mobile.length ? 'md:h-24' : 'hidden h-24 md:block') : 'md:hidden'}" />`] : []),
    '      <div',
    '        data-bottom-menu',
    ...(stuck ? ['        data-hidden={hidden || undefined}'] : []),
    ...(hide ? ["        onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}", '        onBlur={() => setFocused(false)}'] : []),
    stuck ? `        className={\`fixed inset-x-0 bottom-0 z-30 ${lift}${mobile.length ? '' : 'hidden md:block '}${pc.length ? '' : 'md:hidden '}${HIDE_MOVE} \${hidden ? 'invisible translate-y-full' : ''}\`}` : `        className="${[mobile.length ? '' : 'hidden md:block', pc.length ? 'md:pt-6' : 'md:hidden'].filter(Boolean).join(' ')}"`,
    '      >',
    ...(mobile.length
      ? [
          `        <nav aria-label="바로 가기" className="border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)]${both ? ' md:hidden' : ''}">`,
          '          <ul className="flex">',
          '            {MOBILE_LINKS.map((l) => (',
          '              <li key={l.label} className="min-w-0 flex-1">',
          "                <Link href={l.href} aria-current={isUnder(pathname, l.href) ? 'page' : undefined} className=\"flex h-14 flex-col items-center justify-center gap-0.5 text-2xs text-gray-500 aria-[current=page]:font-semibold aria-[current=page]:text-blue-800\">",
          ...ind(svg('{l.icon}', 'h-6 w-6'), 18),
          '                  <span className="max-w-full truncate">{l.label}</span>',
          '                </Link>',
          '              </li>',
          '            ))}',
          '          </ul>',
          '        </nav>',
        ]
      : []),
    ...(pc.length
      ? [
          `        <nav aria-label="${both ? '빠른 메뉴' : '바로 가기'}" className="${side} mb-6 ${both ? 'hidden md:block ' : ''}w-fit rounded-full border border-gray-200 bg-white px-2 shadow-lg">`,
          '          <ul className="flex items-center">',
          '            {PC_LINKS.map((l) => (',
          '              <li key={l.label}>',
          "                <Link href={l.href} aria-current={isUnder(pathname, l.href) ? 'page' : undefined} className=\"flex h-12 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm text-gray-700 hover:text-blue-800 aria-[current=page]:font-semibold aria-[current=page]:text-blue-800\">",
          ...ind(svg('{l.icon}', 'h-5 w-5'), 18),
          '                  {l.label}',
          '                </Link>',
          '              </li>',
          '            ))}',
          '          </ul>',
          '        </nav>',
        ]
      : []),
    '      </div>',
    '    </>',
    '  );',
    '}',
  ].map((l) => l.replace(/className=" +/, 'className="')));
}

function toTopFile(c: Ctx): OutputFile {
  const u = new Uses().react('useEffect', 'useState');
  const high = bottomOn(c.v.frame) && bottomScroll(c.v.frame) !== 'static' && c.v.frame.bottom.mobile.length > 0;
  // 오른쪽 아래의 PC 막대 · 아래에 붙은 띠 공지와 겹치지 않게
  const wide = bottomOn(c.v.frame) && bottomScroll(c.v.frame) !== 'static' && c.v.frame.bottom.pc.length > 0 && c.v.frame.bottom.place === 'right' ? 'md:bottom-24' : 'md:bottom-6';
  const lift = stuckAt(c.v.frame, 'bottom') ? 'mb-[var(--site-strip-bottom,0px)] ' : '';
  return file(at(c, 'SiteTopButton'), [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    `/** 맨 위로 — 한 화면 가까이 내려가면 오른쪽 아래에 뜬다${high ? ' (모바일은 하단 메뉴 위)' : ''} */`,
    'export function SiteTopButton() {',
    '  const [show, setShow] = useState(false);',
    '  useEffect(() => {',
    '    const onScroll = () => setShow(window.scrollY > window.innerHeight * 0.8);',
    '    onScroll();',
    "    window.addEventListener('scroll', onScroll, { passive: true });",
    "    return () => window.removeEventListener('scroll', onScroll);",
    '  }, []);',
    '  return (',
    '    <button',
    '      type="button"',
    '      aria-label="맨 위로"',
    "      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}",
    `      className={\`fixed right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-lg transition-opacity hover:border-blue-800 hover:text-blue-800 md:right-6 ${wide} ${lift}${high ? 'bottom-20' : 'bottom-4'} \${show ? 'opacity-100' : 'invisible opacity-0'}\`}`,
    '    >',
    ...ind(svg('M5 4h14M12 20V9m-6 6 6-6 6 6', 'h-5 w-5'), 6),
    '    </button>',
    '  );',
    '}',
  ]);
}

/** 띠 한 줄 + 닫은 것 기억하기 — 자리마다 만드는 띠가 같이 쓴다 */
function stripRowFile(c: Ctx, linked: boolean): OutputFile {
  const u = new Uses().react('useEffect', 'useState');
  if (linked) u.def('next/link', 'Link');
  const text = 'min-w-0 flex-1 py-2 text-center text-sm break-keep';
  return file(at(c, 'SiteStripRow'), [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    'export interface SiteNotice {',
    '  text: string;',
    ...(linked ? ['  /** 누르면 갈 곳 */', '  href?: string;'] : []),
    '}',
    '',
    '/** 닫은 공지를 기억하는 이름 — 글이 바뀌면 다시 보인다 */',
    'const closedKey = (n: SiteNotice) => `site-strip-closed:${n.text}`;',
    '',
    '/** 이 브라우저에서 아직 닫지 않은 공지 — 닫았는지는 브라우저에서만 알 수 있어 처음에는 비어 있다 */',
    'export function useOpenNotices(all: SiteNotice[]) {',
    '  const [notices, setNotices] = useState<SiteNotice[]>([]);',
    '  useEffect(() => setNotices(all.filter((n) => !window.localStorage.getItem(closedKey(n)))), [all]);',
    '  const close = (n: SiteNotice) => {',
    "    window.localStorage.setItem(closedKey(n), '1');",
    '    setNotices((list) => list.filter((x) => x !== n));',
    '  };',
    '  return { notices, close };',
    '}',
    '',
    '/** 띠 공지 한 줄 */',
    'export function SiteStripRow({ notice, onClose }: { notice: SiteNotice; onClose: () => void }) {',
    '  return (',
    '    <div className="flex items-center gap-2 pl-4 pr-1">',
    ...(linked
      ? ['      {notice.href ? (', `        <Link href={notice.href} className="${text} underline-offset-4 hover:underline">`, '          {notice.text}', '        </Link>', '      ) : (', `        <p className="${text}">{notice.text}</p>`, '      )}']
      : [`      <p className="${text}">{notice.text}</p>`]),
    '      <button type="button" aria-label={`공지 닫기 — ${notice.text}`} onClick={onClose} className="inline-flex h-11 w-11 shrink-0 items-center justify-center">',
    ...ind(svg('M6 6l12 12M18 6 6 18', 'h-5 w-5'), 8),
    '      </button>',
    '    </div>',
    '  );',
    '}',
  ]);
}

const STRIP_NAME: Record<StripPlace, string> = { top: 'SiteStrip', under: 'SiteStripUnder', bottom: 'SiteStripBottom' };
/** 자리 하나의 띠 공지 — 같은 자리에 여럿이면 줄로 쌓고 함께 움직인다 */
function stripFile(c: Ctx, place: StripPlace): OutputFile {
  const name = STRIP_NAME[place];
  const path = at(c, name);
  const f = c.v.frame;
  const u = new Uses().add(directSpec(path, at(c, 'SiteStripRow')), 'SiteStripRow', 'useOpenNotices').type(directSpec(path, at(c, 'SiteStripRow')), 'SiteNotice');
  const rows = stripsAt(f, place).map((s) => `  { text: ${lit(s.text.trim())}${pageById(c, s.page) ? `, href: ${hrefOf(c, s.page, path, u)}` : ''} },`);
  const mode = stripScroll(f, place);
  const hide = moves(mode);
  const stuck = mode !== 'static';
  if (hide) u.react('useState').add(directSpec(path, libPath(c, 'useHideOnScroll.ts')), 'useHideOnScroll');
  if (stuck) u.add(directSpec(path, libPath(c, 'useBarHeight.ts')), 'useBarHeight');
  // 헤더 아래 띠는 위에 붙은 띠 · 헤더의 높이를 더한 자리에
  const shifts = place === 'under' && (headerStuck(f) || stuckAt(f, 'top'));
  const stick = !stuck ? '' : place === 'bottom' ? ' sticky bottom-0 z-[35] pb-[env(safe-area-inset-bottom)]' : place === 'top' ? ' sticky top-0 z-50' : shifts ? ' sticky top-[calc(var(--site-strip-top,0px)+var(--site-header,0px))] z-30' : ' sticky top-0 z-30';
  const base = `divide-y divide-white/20 bg-blue-800 text-white${stick}`;
  const where = { top: '헤더 위', under: '헤더 아래', bottom: stuck ? '화면 아래' : '페이지 맨 아래' }[place];
  const label = { top: '공지', under: '공지 (헤더 아래)', bottom: '공지 (화면 아래)' }[place];
  return file(path, [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    'const NOTICES: SiteNotice[] = [',
    ...rows,
    '];',
    '',
    `/** 띠 공지 — ${where}${rows.length > 1 ? `에 ${rows.length}줄` : ' 한 줄'}${MOVE_DOC[mode] && `. ${MOVE_DOC[mode]}`}. 닫으면 이 브라우저에서 같은 글은 다시 보이지 않는다 */`,
    `export function ${name}() {`,
    '  const { notices, close } = useOpenNotices(NOTICES);',
    ...(hide ? ['  /** 키보드 초점이 안에 있으면 숨기지 않는다 */', '  const [focused, setFocused] = useState(false);', `  const hidden = ${hideCall(mode, 'notices.length > 0')} && !focused;`] : []),
    ...(stuck ? [`  const bar = useBarHeight('--site-strip-${place}', ${hide ? '!hidden' : 'true'});`] : []),
    '  if (!notices.length) return null;',
    '  return (',
    ...(stuck
      ? [
          '    <div',
          '      ref={bar}',
          '      role="region"',
          `      aria-label="${label}"`,
          ...(hide ? ["      onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}", '      onBlur={() => setFocused(false)}', '      data-hidden={hidden || undefined}'] : []),
          hide ? `      className={\`${base} ${shifts ? STACK_MOVE : HIDE_MOVE} \${hidden ? 'invisible ${place === 'bottom' ? 'translate-y-full' : '-translate-y-full'}' : ''}\`}` : `      className="${base}${shifts ? ' transition-[top] duration-300 motion-reduce:transition-none' : ''}"`,
          '    >',
        ]
      : [`    <div role="region" aria-label="${label}" className="${base}">`]),
    '      {notices.map((n) => (',
    '        <SiteStripRow key={n.text} notice={n} onClose={() => close(n)} />',
    '      ))}',
    '    </div>',
    '  );',
    '}',
  ]);
}

/** 플로팅 버튼 — 오른쪽이면 "맨 위로" 버튼 위에 쌓는다 */
function floatFile(c: Ctx): OutputFile {
  const path = at(c, 'SiteFloatMenu');
  const f = c.v.frame;
  const m = f.float!;
  const u = new Uses().add('next/navigation', 'usePathname').add(directSpec(path, menuPath(c)), 'isHidden');
  if (m.expand) u.react('useEffect', 'useId', 'useRef', 'useState');
  const out = (l: FloatLink) => l.href?.trim() ?? '';
  const links = m.links.filter((l) => l.label.trim() && (out(l) || pageById(c, l.page)));
  const outs = links.some(out);
  const ins = links.some((l) => !out(l));
  if (ins) u.def('next/link', 'Link');
  // 주소를 만들며 import 가 늘어나므로 import 줄보다 먼저
  const rows = links.map((l) => `  { label: ${lit(l.label.trim())}, href: ${out(l) ? lit(out(l)) : hrefOf(c, l.page, path, u)}, icon: '${l.icon}'${out(l) && ins ? ', out: true' : ''} },`);
  const icons = [...new Set(links.map((l) => l.icon))];
  const right = m.side === 'right';
  // 아래에 있는 것(맨 위로 버튼 · 하단 메뉴 · 아래 띠 공지)을 비켜 선다
  const above = right && f.toTop;
  const high = bottomStuck(f) && f.bottom.mobile.length > 0;
  const wide = bottomStuck(f) && f.bottom.pc.length > 0 && f.bottom.place === m.side;
  const pos = [
    right ? 'right-2.5 md:right-[1.125rem]' : 'left-2.5 md:left-[1.125rem]',
    high ? (above ? 'bottom-[8.5rem]' : 'bottom-20') : above ? 'bottom-[4.5rem]' : 'bottom-4',
    wide ? (above ? 'md:bottom-[9.5rem]' : 'md:bottom-24') : above ? 'md:bottom-20' : 'md:bottom-6',
    ...(stuckAt(f, 'bottom') ? ['mb-[var(--site-strip-bottom,0px)]'] : []),
  ].join(' ');
  const shape = m.expand
    ? 'flex h-11 items-center gap-2 whitespace-nowrap rounded-full border border-gray-200 bg-white pl-3 pr-4 text-sm text-gray-700 shadow-lg hover:border-blue-800 hover:text-blue-800'
    : 'flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-full border border-gray-200 bg-white px-1 text-2xs text-gray-700 shadow-lg hover:border-blue-800 hover:text-blue-800';
  const inner = [...svg('{ICONS[link.icon]}', 'h-5 w-5 shrink-0'), m.expand ? '{link.label}' : '<span className="max-w-full truncate">{link.label}</span>'];
  const outTag = ["<a href={link.href} target={link.href.startsWith('http') ? '_blank' : undefined} rel=\"noreferrer\" title={link.label} className={SHAPE}>", ...ind(inner, 2), '</a>'];
  const inTag = ['<Link href={link.href} title={link.label} className={SHAPE}>', ...ind(inner, 2), '</Link>'];
  const list = ['{FLOAT_LINKS.map((l) => (', '  <li key={l.label}>', '    <FloatItem link={l} />', '  </li>', '))}'];
  return file(path, [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    'const ICONS = {',
    ...icons.map((i) => `  ${i}: '${FRAME_ICONS[i].d}',`),
    '};',
    '',
    `interface FloatLink {`,
    '  label: string;',
    '  href: string;',
    '  icon: keyof typeof ICONS;',
    ...(outs && ins ? ['  /** 이 사이트 밖(다른 사이트 · 전화 · 메일) */', '  out?: boolean;'] : []),
    '}',
    'const FLOAT_LINKS: FloatLink[] = [',
    ...rows,
    '];',
    `const SHAPE = '${shape}';`,
    '',
    'function FloatItem({ link }: { link: FloatLink }) {',
    ...(outs && ins ? ['  if (link.out)', '    return (', ...ind(outTag, 6), '    );'] : []),
    '  return (',
    ...ind(ins ? inTag : outTag, 4),
    '  );',
    '}',
    '',
    `/** 플로팅 버튼 — ${right ? `오른쪽 아래${above ? ', 맨 위로 버튼 위' : ''}` : '왼쪽 아래'}. ${m.expand ? '누르면 위로 펼쳐지고 Esc · 바깥 누르기 · 페이지 이동에 접힌다' : '늘 펼쳐져 있다'} */`,
    'export function SiteFloatMenu() {',
    "  const pathname = usePathname() ?? '/';",
    ...(m.expand
      ? [
          '  const [open, setOpen] = useState(false);',
          '  const id = useId();',
          '  const box = useRef<HTMLElement>(null);',
          '  const button = useRef<HTMLButtonElement>(null);',
          '  useEffect(() => setOpen(false), [pathname]);',
          '  useEffect(() => {',
          '    if (!open) return;',
          '    const onDown = (e: PointerEvent) => {',
          '      if (!box.current?.contains(e.target as Node)) setOpen(false);',
          '    };',
          '    const onKey = (e: KeyboardEvent) => {',
          "      if (e.key !== 'Escape') return;",
          '      setOpen(false);',
          '      button.current?.focus();',
          '    };',
          "    document.addEventListener('pointerdown', onDown);",
          "    document.addEventListener('keydown', onKey);",
          '    return () => {',
          "      document.removeEventListener('pointerdown', onDown);",
          "      document.removeEventListener('keydown', onKey);",
          '    };',
          '  }, [open]);',
        ]
      : []),
    "  if (isHidden(pathname, 'float')) return null;",
    '  return (',
    `    <nav ${m.expand ? 'ref={box} ' : ''}aria-label="플로팅 버튼" className="fixed z-30 ${pos}">`,
    ...(m.expand
      ? [
          `      <ul id={id} className={\`absolute bottom-full ${right ? 'right-0 items-end' : 'left-0 items-start'} mb-3 flex flex-col gap-2 transition-[transform,opacity,visibility] duration-200 motion-reduce:transition-none \${open ? '' : 'invisible translate-y-2 opacity-0'}\`}>`,
          ...ind(list, 8),
          '      </ul>',
          `      <button ref={button} type="button" aria-label=${/["{}<>&\\\n]/.test(m.title) ? `{${lit(m.title.trim())}}` : `"${m.title.trim()}"`} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-800 text-white shadow-lg">`,
          ...ind(svg('M12 5v14M5 12h14', "h-6 w-6 transition-transform ROTATE"), 8).map((l) => l.replace('className="h-6 w-6 transition-transform ROTATE"', "className={`h-6 w-6 transition-transform motion-reduce:transition-none ${open ? 'rotate-45' : ''}`}")),
          '      </button>',
        ]
      : ['      <ul className="flex flex-col gap-2">', ...ind(list, 8), '      </ul>']),
    '    </nav>',
    '  );',
    '}',
  ]);
}

/** 로그인 확인 자리 — 확인하는 방법은 프로젝트마다 달라 비워 둔다 */
function gateFile(c: Ctx): OutputFile {
  const path = at(c, 'SiteLoginGate');
  const login = pageById(c, c.v.frame.header.login);
  const u = new Uses().add('next/navigation', 'usePathname').type('react', 'ReactNode').add(directSpec(path, menuPath(c)), 'pageOf');
  const to = login ? hrefOf(c, login.page.id, path, u) : null;
  if (to) u.def('next/link', 'Link');
  return file(path, [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    '/** 로그인했는지 — TODO: 프로젝트의 로그인 상태(토큰 · 세션 · store)로 바꾸세요. 지금은 늘 통과한다 */',
    'const useLoggedIn = (): boolean => true;',
    '',
    '/** 로그인이 필요한 페이지(site.menu.ts 의 needLogin)를 막는 자리 — 진짜 판단은 서버가 한다 */',
    'export function SiteLoginGate({ children }: { children: ReactNode }) {',
    "  const page = pageOf(usePathname() ?? '/');",
    '  const loggedIn = useLoggedIn();',
    '  if (!page?.needLogin || loggedIn) return children;',
    '  return (',
    '    <div role="alert" className="flex flex-col items-center gap-3 py-16 text-sm text-gray-700">',
    '      <p>로그인이 필요한 페이지입니다.</p>',
    ...(to ? [`      <Link href={${to}} className="inline-flex h-11 items-center rounded-lg bg-blue-800 px-5 text-white">`, '        로그인', '      </Link>'] : []),
    '    </div>',
    '  );',
    '}',
  ]);
}

const providerFile = (c: Ctx) =>
  file(at(c, 'SiteProviders'), [
    `'use client';`,
    '',
    `import { type ReactNode, useState } from 'react';`,
    `import { QueryClient, QueryClientProvider } from '@tanstack/react-query';`,
    '',
    '/** React Query 준비 — 프로젝트의 app/layout.tsx 에 이미 있으면 이 파일을 지우고 layout 에서 빼세요 (둘이면 캐시가 나뉜다) */',
    'export function SiteProviders({ children }: { children: ReactNode }) {',
    '  const [client] = useState(() => new QueryClient());',
    '  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;',
    '}',
  ]);

export const layoutPath = (c: Ctx) => routePath(c, '(site)/', 'layout.tsx');

/** 공통 틀 파일 전부 + 묶는 layout */
export function frameFiles(c: Ctx): OutputFile[] {
  const p = usedParts(c);
  const files: OutputFile[] = [menuFile(c)];
  if (p.hides) files.push(hideHook(c));
  if (p.stacks) files.push(barHook(c));
  if (p.strips.length) files.push(stripRowFile(c, stripsOf(c.v.frame).some((s) => s.text.trim() && pageById(c, s.page))));
  const views: [string, boolean, () => OutputFile][] = [
    ...PLACES.map((x): [string, boolean, () => OutputFile] => [STRIP_NAME[x], p.strips.includes(x), () => stripFile(c, x)]),
    ['SiteHeader', p.header, () => headerFile(c)],
    ['SiteLnb', p.lnb, () => lnbFile(c)],
    ['SiteCrumb', p.crumb, () => crumbFile(c)],
    ['SiteFooter', p.footer, () => footerFile(c)],
    ['SiteTopButton', p.toTop, () => toTopFile(c)],
    ['SiteFloatMenu', p.float, () => floatFile(c)],
    ['SiteBottomMenu', p.bottom, () => bottomFile(c)],
    ['SiteLoginGate', p.gate, () => gateFile(c)],
    ['SiteProviders', c.v.frame.provider, () => providerFile(c)],
  ];
  const used = views.filter(([, on]) => on);
  files.push(...used.map(([, , make]) => make()));
  const index = viewIndex(c, SLICE, DOMAIN);
  if (index && used.length) files.push(file(index, ['/** 사이트 공통 틀 공개 API */', ...used.map(([n]) => `export { ${n} } from './ui/${n}';`)]));

  const path = layoutPath(c);
  const u = new Uses().type('react', 'ReactNode');
  for (const [n] of used) u.add(viewSpec(c, path, at(c, n)), n);
  if (c.level >= 3) u.type('next', 'Metadata').add(directSpec(path, menuPath(c)), 'SITE_NAME');
  const has = (n: string) => used.some(([x]) => x === n);
  const body = [...(has('SiteCrumb') ? ['<SiteCrumb />'] : []), ...(has('SiteLoginGate') ? ['<SiteLoginGate>{children}</SiteLoginGate>'] : ['{children}'])];
  // 아래 띠 공지 — 붙는 것은 맨 끝에(자리를 스스로 차지한다). 붙지 않는 것은 푸터 뒤, 푸터가 붙어 있으면 그 앞에 (푸터가 덮지 않게)
  const low = stuckAt(c.v.frame, 'bottom') ? 'end' : c.v.frame.footer.on && footerScroll(c.v.frame) !== 'static' ? 'before' : 'after';
  const ends = [...(low === 'before' ? [STRIP_NAME.bottom] : []), 'SiteFooter', ...(low === 'after' ? [STRIP_NAME.bottom] : []), 'SiteFloatMenu', 'SiteTopButton', 'SiteBottomMenu', ...(low === 'end' ? [STRIP_NAME.bottom] : [])];
  const shell = [
    '<div className="flex min-h-dvh flex-col bg-white text-gray-900">',
    '  <a href="#content" className="sr-only z-50 rounded-lg bg-blue-800 px-4 py-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">',
    '    본문으로 바로 가기',
    '  </a>',
    ...[STRIP_NAME.top, 'SiteHeader', STRIP_NAME.under].filter(has).map((n) => `  <${n} />`),
    `  <div className="${WRAP} flex flex-1 flex-col${has('SiteLnb') ? ' lg:flex-row lg:gap-8' : ''}">`,
    ...(has('SiteLnb') ? ['    <SiteLnb />'] : []),
    '    <main id="content" className="min-w-0 flex-1 py-4 md:py-6">',
    ...ind(body, 6),
    '    </main>',
    '  </div>',
    ...ends.filter(has).map((n) => `  <${n} />`),
    '</div>',
  ];
  files.push(
    file(path, [
      ...u.lines(c.sharedUi),
      '',
      ...(c.level >= 3 ? ['export const metadata: Metadata = { title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` } };', ''] : []),
      '/** 사이트 공통 틀 — (site) 폴더 안의 페이지에만 쓰인다. 주소에는 (site) 가 나타나지 않는다 */',
      'export default function SiteLayout({ children }: { children: ReactNode }) {',
      '  return (',
      ...ind(has('SiteProviders') ? ['<SiteProviders>', ...ind(shell, 2), '</SiteProviders>'] : shell, 4),
      '  );',
      '}',
    ]),
  );
  return files;
}
