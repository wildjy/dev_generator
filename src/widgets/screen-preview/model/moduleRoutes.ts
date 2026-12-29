import type { makeCtx, SitePageInfo } from '@/features/module-codegen';
import { pagePathOf } from '@/shared/config/structure';

/** 페이지의 라우트 파일 경로 */
export const routeFileOf = (c: ReturnType<typeof makeCtx>, p: SitePageInfo) => pagePathOf(c.rule, 'route', { r: p.dir, name: 'page.tsx' })!;
