/** 생성 파일(TypeScript)을 sucrase 로 바꿔 모듈처럼 불러오는 로더 */
import { transform } from 'sucrase';
import type { ApiSettings } from '@/entities/api';
import type { OutputFile } from '@/shared/lib/generator';
import { resolveSpec } from '@/shared/lib/modulePath';

export const norm = (p: string) => {
  const out: string[] = [];
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') out.pop();
    else out.push(seg);
  }
  return out.join('/');
};
export const dirOf = (p: string) => p.split('/').slice(0, -1).join('/');
export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const moduleOf = (importLine: string) => importLine.match(/from\s+['"]([^'"]+)['"]/)?.[1] ?? '';

/** 생성 파일을 모듈처럼 불러온다 */
export function makeLoader(files: OutputFile[], settings: ApiSettings, externals: Record<string, unknown>, sandbox: { fetch: typeof fetch; console: Console; alert: (m?: unknown) => void }) {
  const sources = new Map(files.map((f) => [f.path, f.code]));
  const cache = new Map<string, { exports: Record<string, unknown> }>();
  const typesRe = new RegExp(`^${escapeRe(settings.typesImportPath).replace(escapeRe('{domain}'), '([\\w-]+)')}$`);

  const resolve = (from: string, spec: string): string | null => {
    // 평면 구조: ⚙ 설정의 import 경로 (별칭일 수 있다)
    if (spec === settings.apiImportPath && sources.has('api/index.ts')) return 'api/index.ts';
    const t = spec.match(typesRe);
    if (t && !spec.startsWith('.') && sources.has(`model/${t[1]}.types.ts`)) return `model/${t[1]}.types.ts`;
    // 나눠 넣는 구조: 상대경로 · @/ 별칭 (파일 경로에서 계산한 import)
    return resolveSpec(from, spec, (p) => sources.has(p));
  };

  const load = (path: string): Record<string, unknown> => {
    const hit = cache.get(path);
    if (hit) return hit.exports;
    const mod = { exports: {} as Record<string, unknown> };
    cache.set(path, mod);
    const { code } = transform(sources.get(path)!, {
      transforms: ['typescript', 'imports', 'jsx'],
      jsxRuntime: 'automatic',
      production: true,
      filePath: path,
    });
    const req = (spec: string) => {
      if (spec in externals) return externals[spec];
      const r = resolve(path, spec);
      if (!r) throw new Error(`${path}: 불러올 수 없는 모듈 "${spec}"`);
      return load(r);
    };
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const fn = new Function('require', 'exports', 'module', 'process', 'fetch', 'console', 'alert', code);
    fn(req, mod.exports, mod, { env: {} }, sandbox.fetch, sandbox.console, sandbox.alert);
    return mod.exports;
  };
  return { load, has: (p: string) => sources.has(p) };
}
