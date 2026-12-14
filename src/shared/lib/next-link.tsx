/**
 * next/link 대체 (Vite 환경용).
 * sharedUI 를 Next.js 없이 쓰기 위해 vite alias 로 'next/link' 를 이 파일로 연결한다.
 */
import { forwardRef, type AnchorHTMLAttributes, type ReactNode } from 'react';

type Url = string | { pathname?: string; query?: Record<string, string | number> };

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: Url;
  children?: ReactNode;
  /* next/link 전용 props — 무시 */
  prefetch?: boolean | null;
  passHref?: boolean;
  replace?: boolean;
  scroll?: boolean;
  shallow?: boolean;
  legacyBehavior?: boolean;
  locale?: string | false;
}

const toHref = (href: Url): string => {
  if (typeof href === 'string') return href;
  const qs = href.query ? `?${new URLSearchParams(Object.entries(href.query).map(([k, v]) => [k, String(v)]))}` : '';
  return `${href.pathname ?? ''}${qs}`;
};

const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { href, prefetch: _p, passHref: _ph, replace: _r, scroll: _s, shallow: _sh, legacyBehavior: _l, locale: _lo, ...rest },
  ref,
) {
  return <a ref={ref} href={toHref(href)} {...rest} />;
});

export default Link;
