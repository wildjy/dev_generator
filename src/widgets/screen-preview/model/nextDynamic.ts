/** next/dynamic 흉내 — 미리 보기 안에서 dynamic(() => import(…)) 이 동작하게 (React.lazy + Suspense) */
import { type ComponentType, createElement, lazy, type ReactNode, Suspense } from 'react';

type Loaded = ComponentType<Record<string, unknown>>;

function dynamic(loader: () => Promise<Loaded | { default: Loaded }>, options: { loading?: () => ReactNode } = {}) {
  const Lazy = lazy(async () => {
    const got = await loader();
    return 'default' in got ? got : { default: got as Loaded };
  });
  return function Dynamic(props: Record<string, unknown>) {
    return createElement(Suspense, { fallback: options.loading?.() ?? null }, createElement(Lazy, props));
  };
}

export const dynamicModule = { __esModule: true, default: dynamic };
