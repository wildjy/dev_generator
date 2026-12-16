/**
 * 파일 경로 → import 경로 계산 (생성 코드가 서로를 가져올 때).
 *   같은 도메인 폴더 · 같은 폴더 안 = 상대경로 (./x, ../api/x)
 *   다른 도메인 폴더 = 그 폴더의 공개 API (@/entities/product)
 *   그 밖의 src/ 파일 = 별칭 (@/shared/api/response)
 *   src/ 밖(평면 구조) = 상대경로
 */
import type { StructureRule } from '@/shared/config/structure';

export const normPath = (p: string) => {
  const out: string[] = [];
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') out.pop();
    else out.push(seg);
  }
  return out.join('/');
};
export const dirOf = (p: string) => p.split('/').slice(0, -1).join('/');
const noExt = (p: string) => p.replace(/\.tsx?$/, '');

/** from 파일에서 to 파일로 가는 상대 import 경로 */
export function relativeSpec(from: string, to: string): string {
  const a = dirOf(from).split('/').filter(Boolean);
  const b = noExt(to).split('/').filter(Boolean);
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  const up = a.length - i;
  const rest = b.slice(i).join('/');
  return up ? `${'../'.repeat(up)}${rest}` : `./${rest}`;
}

/** 경로가 들어 있는 도메인 폴더 (구조에 도메인 폴더가 없거나 밖이면 null) */
export function sliceOf(rule: StructureRule, path: string): string | null {
  if (!rule.slice) return null;
  const re = new RegExp(`^(${rule.slice.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace('\\{d\\}', '[^/]+').replace('{d}', '[^/]+')})/`);
  return re.exec(path)?.[1] ?? null;
}

/** from 파일이 to 파일을 가져올 import 경로 */
export function importSpec(rule: StructureRule, from: string, to: string): string {
  const fs = sliceOf(rule, from);
  const ts = sliceOf(rule, to);
  if (ts && fs === ts) return relativeSpec(from, to);
  if (ts && rule.paths.index) return `@/${ts.replace(/^src\//, '')}`;
  if (dirOf(from) === dirOf(to) || !to.startsWith('src/') || !from.startsWith('src/')) return relativeSpec(from, to);
  return `@/${noExt(to).replace(/^src\//, '')}`;
}

/** import 경로 → 파일 경로 (has 로 있는 파일만). '@/x' = src/x. 못 찾으면 null */
export function resolveSpec(from: string, spec: string, has: (p: string) => boolean): string | null {
  let base: string;
  if (spec.startsWith('@/')) base = `src/${spec.slice(2)}`;
  else if (spec.startsWith('.')) base = normPath(`${dirOf(from)}/${spec}`);
  else return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`]) if (has(c)) return c;
  return null;
}
