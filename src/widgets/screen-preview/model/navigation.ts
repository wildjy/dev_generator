/**
 * next/navigation 흉내 — 미리 보기 안에서 useRouter · usePathname · useSearchParams 가 동작하게.
 * 주소는 진짜 브라우저 주소가 아니라 이 객체 안에만 있고, 미리 보기 위의 주소 막대에 보인다.
 */
import { useSyncExternalStore } from 'react';

export interface PreviewNavigation {
  /** 생성 코드가 import 하는 'next/navigation' 자리 */
  module: Record<string, unknown>;
  subscribe: (fn: () => void) => () => void;
  /** 지금 주소 (/preview?…) */
  getUrl: () => string;
  /** 주소 바꾸기 (주소 막대 · 뒤로) */
  go: (href: string) => void;
  back: () => void;
  canBack: () => boolean;
}

export function createNavigation(pathname = '/preview'): PreviewNavigation {
  let search = '';
  let params = new URLSearchParams();
  const history: string[] = [];
  const subs = new Set<() => void>();
  const set = (href: string, push: boolean) => {
    const q = href.includes('?') ? href.slice(href.indexOf('?') + 1) : '';
    if (q === search) return;
    if (push) history.push(search);
    search = q;
    params = new URLSearchParams(q);
    subs.forEach((f) => f());
  };
  const subscribe = (fn: () => void) => {
    subs.add(fn);
    return () => {
      subs.delete(fn);
    };
  };
  const back = () => {
    if (!history.length) return;
    const prev = history.pop()!;
    set(`?${prev}`, false);
  };
  // replace 도 기록에 남겨 "뒤로" 로 이전 조건을 다시 볼 수 있게 한다 (미리 보기 편의)
  const router = { push: (h: string) => set(h, true), replace: (h: string) => set(h, true), back, forward: () => {}, refresh: () => {}, prefetch: () => {} };
  return {
    module: {
      __esModule: true,
      useRouter: () => router,
      usePathname: () => pathname,
      useSearchParams: () => useSyncExternalStore(subscribe, () => params),
    },
    subscribe,
    getUrl: () => pathname + (search ? `?${search}` : ''),
    go: (href) => set(href, true),
    back,
    canBack: () => history.length > 0,
  };
}
