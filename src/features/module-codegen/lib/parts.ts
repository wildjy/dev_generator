/** 함께 만드는 화면 조각(슬라이드 · 카드 · 팝업 …) — 같은 코드면 하나를 같이 쓰고, 다르면 이름에 번호를 붙인다 */
import type { OutputFile } from '@/shared/lib/generator';
import { type Ctx, file, kebab, viewIndex, viewPath, viewSpec } from './ctx';
import type { PageEnv } from './env';

export interface PartSpec {
  /** 이름 바탕 — ProductCards */
  base: string;
  /** 도메인 폴더 — API 가 없는 조각은 site */
  domain?: string;
  /** FSD 슬라이스 — 비면 이름 그대로. 서로 가져다 쓰는 조각은 같은 슬라이스에 둔다 (widgets 끼리는 가져올 수 없음) */
  slice?: string;
  /** 함께 내보낼 타입 이름 — '{N}' 은 정한 이름 */
  types?: string[];
}

export function addPart(c: Ctx, s: PartSpec, make: (name: string, path: string) => string[]): { name: string; path: string } {
  for (let n = 1; ; n++) {
    const name = n === 1 ? s.base : `${s.base}${n}`;
    const slice = s.slice ?? kebab(name);
    const domain = s.domain ?? 'site';
    const path = viewPath(c, slice, domain, name);
    const f = file(path, make(name, path));
    const prev = c.parts.find((p) => p.name === name);
    if (prev ? prev.file.path === path && prev.file.code === f.code : !c.screens.has(name)) {
      if (!prev) c.parts.push({ slice, domain, name, types: (s.types ?? []).map((t) => t.replace('{N}', name)), file: f });
      return { name, path };
    }
  }
}

/** 조각 파일 + 슬라이스 공개 API */
export function partFiles(c: Ctx): OutputFile[] {
  const out = c.parts.map((p) => p.file);
  const bySlice = new Map<string, Ctx['parts']>();
  for (const p of c.parts) {
    const index = viewIndex(c, p.slice, p.domain);
    if (index) bySlice.set(index, [...(bySlice.get(index) ?? []), p]);
  }
  for (const [index, list] of bySlice) out.push(file(index, [`/** ${list.map((p) => p.name).join(' · ')} 공개 API */`, ...list.map((p) => `export { ${[p.name, ...p.types.map((t) => `type ${t}`)].join(', ')} } from './ui/${p.name}';`)]));
  return out;
}

/** 페이지가 조각을 가져온다 */
export function usePart(e: PageEnv, part: { name: string; path: string }): string {
  e.u.add(viewSpec(e.c, e.path, part.path), part.name);
  return part.name;
}

/** import 자리 — 본문을 만들면서 쓴 부품까지 들어가게 마지막에 채운다 */
export const IMPORTS = '@imports';
export const withImports = (u: { lines: (sharedUi: string) => string[] }, c: Ctx, code: string[]): string[] => code.flatMap((l) => (l === IMPORTS ? u.lines(c.sharedUi) : [l]));
