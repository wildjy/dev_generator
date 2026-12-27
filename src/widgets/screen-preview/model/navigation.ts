/**
 * next/navigation 흉내 — 미리 보기 안에서 useRouter · usePathname · useSearchParams · useParams 가 동작하게.
 * 주소는 진짜 브라우저 주소가 아니라 이 객체 안에만 있고, 미리 보기 위의 주소 막대에 보인다.
 */
import { createElement, type AnchorHTMLAttributes, useSyncExternalStore } from 'react';

export interface PreviewNavigation {
  /** 생성 코드가 import 하는 'next/navigation' 자리 */
  module: Record<string, unknown>;
  /** 'next/link' 자리 — 안쪽 주소는 미리 보기 안에서만 옮기고, 바깥 주소는 새 탭으로 */
  linkModule: Record<string, unknown>;
  subscribe: (fn: () => void) => () => void;
  /** 지금 주소 (/preview?… · /products/101) */
  getUrl: () => string;
  /** 주소 바꾸기 (주소 막대 · 뒤로) */
  go: (href: string) => void;
  back: () => void;
  canBack: () => boolean;
}

export interface NavigationOptions {
  /** 처음 주소 (경로) */
  start?: string;
  /** 페이지 주소 모양 (/products/[productId]) — 있으면 경로도 옮겨 다닌다 (페이지 조립). 고정 주소(/products/new)가 먼저 맞는다 */
  routes?: string[];
}

const segs = (p: string) => p.split('/').filter(Boolean);
const isParam = (s: string) => /^\[.+\]$/.test(s);

/** 주소에 맞는 페이지 모양과 주소 값 (값은 Next.js 처럼 % 표기 그대로) — 없으면 null */
export function matchRoute(routes: string[], pathname: string): { route: string; params: Record<string, string> } | null {
  const at = segs(pathname);
  const hits = routes.filter((r) => segs(r).length === at.length && segs(r).every((s, i) => isParam(s) || s === at[i]));
  const route = hits.sort((a, b) => segs(a).filter(isParam).length - segs(b).filter(isParam).length)[0];
  return route === undefined ? null : { route, params: Object.fromEntries(segs(route).flatMap((s, i) => (isParam(s) ? [[s.slice(1, -1), at[i]]] : []))) };
}

export function createNavigation({ start = '/preview', routes }: NavigationOptions = {}): PreviewNavigation {
  let url = start;
  const read = () => {
    const [pathname, search = ''] = url.split('?');
    return { pathname, searchParams: new URLSearchParams(search), params: (routes && matchRoute(routes, pathname)?.params) || {} };
  };
  let now = read();
  const history: string[] = [];
  const subs = new Set<() => void>();
  const set = (href: string, push: boolean) => {
    const q = href.indexOf('?');
    // 한 화면 미리 보기는 경로를 옮기지 않는다 — 검색 조건(?…)만
    const path = routes && !href.startsWith('?') ? (q < 0 ? href : href.slice(0, q)).replace(/(.)\/+$/, '$1') : now.pathname;
    const search = q < 0 ? '' : href.slice(q + 1);
    const next = path + (search ? `?${search}` : '');
    if (next === url) return;
    if (push) history.push(url);
    url = next;
    const prev = now;
    now = read();
    // 경로가 같으면 주소 값 객체를 그대로 — 검색 조건만 바뀔 때 다시 그리지 않게
    if (prev.pathname === now.pathname) now.params = prev.params;
    subs.forEach((f) => f());
  };
  const subscribe = (fn: () => void) => {
    subs.add(fn);
    return () => {
      subs.delete(fn);
    };
  };
  const back = () => {
    if (history.length) set(history.pop()!, false);
  };
  // replace 도 기록에 남겨 "뒤로" 로 이전 조건을 다시 볼 수 있게 한다 (미리 보기 편의)
  const router = { push: (h: string) => set(h, true), replace: (h: string) => set(h, true), back, forward: () => {}, refresh: () => {}, prefetch: () => {} };
  const Link = ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    createElement('a', /^https?:/i.test(href) ? { ...rest, href, target: '_blank', rel: 'noreferrer' } : { ...rest, href, onClick: (e: { preventDefault: () => void }) => (e.preventDefault(), router.push(href)) });
  return {
    linkModule: { __esModule: true, default: Link },
    module: {
      __esModule: true,
      useRouter: () => router,
      usePathname: () => useSyncExternalStore(subscribe, () => now.pathname),
      useSearchParams: () => useSyncExternalStore(subscribe, () => now.searchParams),
      useParams: () => useSyncExternalStore(subscribe, () => now.params),
    },
    subscribe,
    getUrl: () => url,
    go: (href) => set(href, true),
    back,
    canBack: () => history.length > 0,
  };
}
