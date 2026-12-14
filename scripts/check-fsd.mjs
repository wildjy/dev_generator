// FSD(Feature-Sliced Design) 의존 규칙 검사 — npm run check:fsd (verify 첫 단계에서도 실행)
//
//   계층(위 → 아래): app › pages › widgets › features › entities › shared
//   1) 아래 계층만 가져온다 (위 계층 import 금지)
//   2) 같은 계층의 다른 슬라이스는 가져오지 않는다 (app · shared 는 슬라이스 없음)
//   3) 다른 슬라이스는 공개 API 로만: '@/features/api-codegen' (O) / '@/features/api-codegen/lib/x' (X)
//   4) 상대경로(./ ../)는 자기 슬라이스 안에서만
//   shared/ui/sharedUI (외부에서 가져온 공통 UI 원본)는 검사하지 않는다.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const LAYERS = ['shared', 'entities', 'features', 'widgets', 'pages', 'app'];
const SLICED = new Set(['entities', 'features', 'widgets', 'pages']);

const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const files = walk(src)
  .map((f) => relative(src, f).split('\\').join('/'))
  .filter((f) => /\.(ts|tsx)$/.test(f) && !f.startsWith('shared/ui/sharedUI/'));

/** 'features/api-codegen/lib/x.ts' → { layer, slice } */
const where = (p) => {
  const [layer, slice] = p.split('/');
  if (!LAYERS.includes(layer)) return null;
  return { layer, slice: SLICED.has(layer) ? slice : layer === 'shared' ? slice : '' };
};

const errors = [];
for (const f of files) {
  const me = where(f);
  if (!me) {
    errors.push(`${f}: 계층 폴더(${LAYERS.join(' · ')}) 밖에 있음`);
    continue;
  }
  const text = readFileSync(join(src, f), 'utf8');
  for (const m of text.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]/gm)) {
    const spec = m[1] ?? m[2];
    let target;
    if (spec.startsWith('@/')) target = spec.slice(2);
    else if (spec.startsWith('.')) target = posix.normalize(posix.join(posix.dirname(f), spec));
    else continue; // 외부 패키지
    const to = where(target);
    if (!to) {
      errors.push(`${f}: '${spec}' — 계층 밖 경로`);
      continue;
    }
    const same = to.layer === me.layer && (to.slice === me.slice || to.layer === 'app');
    if (spec.startsWith('.')) {
      if (!same) errors.push(`${f}: '${spec}' — 상대경로로 다른 슬라이스를 가져옴 (@/ 공개 API 를 쓰세요)`);
      continue;
    }
    if (same) {
      if (to.layer !== 'shared') errors.push(`${f}: '${spec}' — 자기 슬라이스는 상대경로로 가져오세요`);
      continue;
    }
    const up = LAYERS.indexOf(to.layer) > LAYERS.indexOf(me.layer);
    const sideways = to.layer === me.layer && to.layer !== 'shared';
    if (up) errors.push(`${f}: '${spec}' — 위 계층(${to.layer})을 가져옴`);
    else if (sideways) errors.push(`${f}: '${spec}' — 같은 계층의 다른 슬라이스(${to.layer}/${to.slice})를 가져옴`);
    else if (SLICED.has(to.layer) && target.split('/').length > 2) errors.push(`${f}: '${spec}' — 공개 API('@/${to.layer}/${to.slice}')로 가져오세요`);
  }
}

if (errors.length) {
  console.log(`   ✘ FSD 규칙 위반 ${errors.length}건`);
  for (const e of errors) console.log(`     - ${e}`);
  process.exitCode = 1;
} else {
  console.log(`   ✔ FSD 규칙 통과 (파일 ${files.length}개 · app › pages › widgets › features › entities › shared)`);
}
