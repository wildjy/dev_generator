/**
 * 공통 틀 — 모든 페이지에 나오는 헤더 + 햄버거 메뉴 · 띠 공지 · LNB · 이동 경로 · 푸터 · 맨 위로 · 하단 메뉴.
 * 메뉴는 한 파일(site.menu.ts)에서 정하고 모두가 그것을 읽는다. 묶는 곳은 app/(site)/layout.tsx — 프로젝트의 app/layout.tsx 는 건드리지 않는다.
 * 겹치는 순서: 본문 < 하단 메뉴(30) < 헤더(40) < 팝업(100) < 햄버거 메뉴(<dialog> 라 늘 맨 위)
 */
import { jsxText } from '@/entities/api';
import type { OutputFile } from '@/shared/lib/generator';
import { directSpec } from '@/shared/lib/modulePath';
import type { BottomLink, FrameIcon, MenuNode, ScrollMode, SiteFrame } from '../model/types';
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

const usedParts = (c: Ctx) => {
  const f = c.v.frame;
  return {
    header: f.header.on,
    footer: f.footer.on,
    lnb: f.lnb.on && f.menu.some((m) => m.children.length > 0),
    bottom: bottomOn(f),
    crumb: f.crumb,
    toTop: f.toTop,
    strip: f.strip.on && !!f.strip.text.trim(),
    hides: (f.header.on && f.header.scroll === 'hide') || (f.footer.on && footerScroll(f) === 'hide') || (bottomOn(f) && bottomScroll(f) === 'hide'),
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
    "export type FramePart = 'lnb' | 'bottom' | 'crumb' | 'footer';",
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
    ' * 스크롤을 내리면 숨기고(true) 올리면 보인다(false) — 헤더 · 푸터 · 하단 메뉴.',
    ' * - 맨 위 근처(threshold px 안)와 페이지 맨 끝에서는 늘 보인다',
    ' * - 손떨림으로 깜빡이지 않게 delta px 이상 움직였을 때만 바꾼다',
    ' */',
    'export function useHideOnScroll(enabled = true, { threshold = 80, delta = 8 } = {}): boolean {',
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
    '      setHidden(y > last);',
    '      last = y;',
    '    };',
    "    window.addEventListener('scroll', onScroll, { passive: true });",
    "    return () => window.removeEventListener('scroll', onScroll);",
    '  }, [enabled, threshold, delta]);',
    '  return enabled && hidden;',
    '}',
  ]);

/** 숨길 때 — 자리에서 밀려 나가고, 숨은 동안 초점이 들어가지 않는다 (visibility) */
const HIDE_MOVE = 'transition-[transform,visibility] duration-300 motion-reduce:transition-none';

function headerFile(c: Ctx): OutputFile {
  const { header } = c.v.frame;
  const path = at(c, 'SiteHeader');
  const u = new Uses();
  u.add('next/navigation', 'usePathname').def('next/link', 'Link').react('useEffect', 'useRef', 'useState').add(directSpec(path, menuPath(c)), 'isUnder', 'SITE_MENU', 'SITE_NAME');
  const hide = header.scroll === 'hide';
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
    `/** 헤더 — 넓은 화면은 메뉴를 가로로, 모바일은 ☰ → ${left ? '왼쪽' : '오른쪽'}에서 밀려 나오는 메뉴${hide ? '. 스크롤을 내리면 숨고 올리면 나온다' : ''} */`,
    'export function SiteHeader() {',
    "  const pathname = usePathname() ?? '/';",
    '  const [open, setOpen] = useState(false);',
    '  const button = useRef<HTMLButtonElement>(null);',
    ...(hide
      ? ['  /** 키보드 초점이 헤더 안에 있으면 숨기지 않는다 */', '  const [focused, setFocused] = useState(false);', '  const hidden = useHideOnScroll() && !focused && !open;']
      : []),
    '  // 다른 페이지로 가면 메뉴를 닫는다',
    '  useEffect(() => setOpen(false), [pathname]);',
    '',
    '  return (',
    '    <>',
    '      <header',
    ...(hide ? ["        onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}", '        onBlur={() => setFocused(false)}', "        data-hidden={hidden || undefined}"] : []),
    `        className=${hide ? `{\`sticky top-0 z-40 border-b border-gray-200 bg-white ${HIDE_MOVE} \${hidden ? 'invisible -translate-y-full' : ''}\`}` : `"${header.scroll === 'fixed' ? 'sticky top-0 z-40 ' : 'relative z-40 '}border-b border-gray-200 bg-white"`}`,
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
    `      <nav aria-label={\`\${trail[0].label} 하위 메뉴\`} className="lg:sticky ${header.on && header.scroll !== 'static' ? 'lg:top-24' : 'lg:top-6'}">`,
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
  const hide = mode === 'hide';
  if (hide) u.react('useState').add(directSpec(path, libPath(c, 'useHideOnScroll.ts')), 'useHideOnScroll');
  // 화면 아래에 붙이면 하단 메뉴와 같은 자리다 — 그 높이만큼 안쪽을 비우고(내용이 가려지지 않게), 하단 메뉴가 비워 둔 자리와는 겹친다
  const bottom = c.v.frame.bottom;
  const under = bottomOn(c.v.frame) && bottomScroll(c.v.frame) !== 'static';
  const room = under ? [bottom.mobile.length ? 'pb-[calc(3.5rem+1px+env(safe-area-inset-bottom))] -mb-[calc(3.5rem+1px+env(safe-area-inset-bottom))]' : '', bottom.pc.length ? 'md:pb-24 md:-mb-24' : bottom.mobile.length ? 'md:pb-0 md:mb-0' : ''].filter(Boolean).join(' ') : '';
  const base = `mt-10 border-t border-gray-200 bg-gray-50${mode === 'static' ? '' : ` sticky bottom-0 z-20${room ? ` ${room}` : ''}`}`;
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
    `/** 푸터 — ${rows.length ? '링크 묶음은 넓은 화면에서 여러 열, 모바일에서는 제목을 눌러 펼친다' : '회사 정보'}${mode === 'static' ? '' : hide ? '. 화면 아래에 붙고, 스크롤을 내리면 숨고 올리면 나온다' : '. 늘 화면 아래에 붙어 있다'} */`,
    'export function SiteFooter() {',
    "  const pathname = usePathname() ?? '/';",
    ...(hide ? ['  /** 키보드 초점이 푸터 안에 있으면 숨기지 않는다 */', '  const [focused, setFocused] = useState(false);', "  const off = isHidden(pathname, 'footer');", '  const hidden = useHideOnScroll(!off) && !focused;', '  if (off) return null;'] : ["  if (isHidden(pathname, 'footer')) return null;"]),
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
  const hide = mode === 'hide';
  const stuck = mode !== 'static';
  const u = new Uses().def('next/link', 'Link').add('next/navigation', 'usePathname').add(directSpec(path, menuPath(c)), 'isHidden', 'isUnder');
  if (stuck) u.react('useEffect', 'useState');
  if (hide) u.add(directSpec(path, libPath(c, 'useHideOnScroll.ts')), 'useHideOnScroll');
  const icons = [...new Set([...mobile, ...pc].map((x) => x.icon))];
  const row = (x: BottomLink) => `  { label: ${lit(x.label.trim())}, href: ${hrefOf(c, x.page, path, u)}, icon: ICONS.${x.icon} },`;
  const lists = [...(mobile.length ? ['/** 모바일 — 화면 너비 전체의 탭 막대 */', 'const MOBILE_LINKS = [', ...mobile.map(row), '];', ''] : []), ...(pc.length ? ['/** 넓은 화면 — 가운데 아래에 뜬 막대 */', 'const PC_LINKS = [', ...pc.map(row), '];', ''] : [])];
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
      ? ['/**', ` * 하단 메뉴 — ${hide ? '내리면 숨고 올리면 나온다. 맨 위 · 맨 끝에서는 늘 보이고, 키보드 초점이 안에 있으면 숨지 않는다' : '늘 화면 아래에 붙어 있다'}.`, ' * 모바일에서 입력칸을 쓰는 동안은 치운다 (화면 키보드 위로 올라와 입력칸을 가림)', ' */']
      : ['/** 하단 메뉴 — 화면에 붙지 않고 페이지 맨 끝에 놓인다 */']),
    'export function SiteBottomMenu() {',
    "  const pathname = usePathname() ?? '/';",
    ...(hide ? ['  const [focused, setFocused] = useState(false);'] : []),
    ...(stuck
      ? [
          '  const [typing, setTyping] = useState(false);',
          "  const off = isHidden(pathname, 'bottom');",
          `  const hidden = ${hide ? '(useHideOnScroll(!off) && !focused) || typing' : 'typing'};`,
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
    stuck ? `        className={\`fixed inset-x-0 bottom-0 z-30 ${mobile.length ? '' : 'hidden md:block '}${pc.length ? '' : 'md:hidden '}${HIDE_MOVE} \${hidden ? 'invisible translate-y-full' : ''}\`}` : `        className="${[mobile.length ? '' : 'hidden md:block', pc.length ? 'md:pt-6' : 'md:hidden'].filter(Boolean).join(' ')}"`,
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
          `        <nav aria-label="${both ? '빠른 메뉴' : '바로 가기'}" className="mx-auto mb-6 ${both ? 'hidden md:block ' : ''}w-fit rounded-full border border-gray-200 bg-white px-2 shadow-lg">`,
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
    `      className={\`fixed right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-lg transition-opacity hover:border-blue-800 hover:text-blue-800 md:right-6 md:bottom-6 ${high ? 'bottom-20' : 'bottom-4'} \${show ? 'opacity-100' : 'invisible opacity-0'}\`}`,
    '    >',
    ...ind(svg('M5 4h14M12 20V9m-6 6 6-6 6 6', 'h-5 w-5'), 6),
    '    </button>',
    '  );',
    '}',
  ]);
}

function stripFile(c: Ctx): OutputFile {
  const path = at(c, 'SiteStrip');
  const { strip } = c.v.frame;
  const u = new Uses().react('useEffect', 'useState');
  const to = pageById(c, strip.page) ? hrefOf(c, strip.page, path, u) : null;
  if (to) u.def('next/link', 'Link');
  const text = 'min-w-0 flex-1 py-2 text-center text-sm break-keep';
  return file(path, [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    `const TEXT = ${lit(strip.text.trim())};`,
    '/** 닫은 공지를 기억하는 이름 — 글이 바뀌면 다시 보인다 */',
    "const CLOSED_KEY = 'site-strip-closed';",
    '',
    '/** 띠 공지 — 헤더 위 한 줄 알림. 닫으면 이 브라우저에서 같은 글은 다시 보이지 않는다 */',
    'export function SiteStrip() {',
    '  // 닫았는지는 브라우저에서만 알 수 있어 처음에는 그리지 않는다',
    '  const [open, setOpen] = useState(false);',
    '  useEffect(() => setOpen(window.localStorage.getItem(CLOSED_KEY) !== TEXT), []);',
    '  if (!open) return null;',
    '  return (',
    '    <div role="region" aria-label="공지" className="flex items-center gap-2 bg-blue-800 pl-4 pr-1 text-white">',
    ...(to ? [`      <Link href={${to}} className="${text} underline-offset-4 hover:underline">`, '        {TEXT}', '      </Link>'] : [`      <p className="${text}">{TEXT}</p>`]),
    '      <button',
    '        type="button"',
    '        aria-label="공지 닫기"',
    '        onClick={() => {',
    '          window.localStorage.setItem(CLOSED_KEY, TEXT);',
    '          setOpen(false);',
    '        }}',
    '        className="inline-flex h-11 w-11 shrink-0 items-center justify-center"',
    '      >',
    ...ind(svg('M6 6l12 12M18 6 6 18', 'h-5 w-5'), 8),
    '      </button>',
    '    </div>',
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
  const views: [string, boolean, () => OutputFile][] = [
    ['SiteStrip', p.strip, () => stripFile(c)],
    ['SiteHeader', p.header, () => headerFile(c)],
    ['SiteLnb', p.lnb, () => lnbFile(c)],
    ['SiteCrumb', p.crumb, () => crumbFile(c)],
    ['SiteFooter', p.footer, () => footerFile(c)],
    ['SiteTopButton', p.toTop, () => toTopFile(c)],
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
  const shell = [
    '<div className="flex min-h-dvh flex-col bg-white text-gray-900">',
    '  <a href="#content" className="sr-only z-50 rounded-lg bg-blue-800 px-4 py-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">',
    '    본문으로 바로 가기',
    '  </a>',
    ...['SiteStrip', 'SiteHeader'].filter(has).map((n) => `  <${n} />`),
    `  <div className="${WRAP} flex flex-1 flex-col${has('SiteLnb') ? ' lg:flex-row lg:gap-8' : ''}">`,
    ...(has('SiteLnb') ? ['    <SiteLnb />'] : []),
    '    <main id="content" className="min-w-0 flex-1 py-4 md:py-6">',
    ...ind(body, 6),
    '    </main>',
    '  </div>',
    ...['SiteFooter', 'SiteTopButton', 'SiteBottomMenu'].filter(has).map((n) => `  <${n} />`),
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
