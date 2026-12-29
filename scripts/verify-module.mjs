// 모듈 조립 검증 — 아래로 내려갈수록 뒤 단계에서 더한 검사
//   1) zip 저장: 만든 파일을 실제 압축 풀기 도구로 풀어 경로 · 내용이 그대로인지
//   node scripts/verify-module.mjs [--print]   (npm run verify 가 함께 실행)
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out', 'module');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  stdin: { contents: ["export { zipFiles } from './shared/lib/zip';"].join('\n'), resolveDir: join(root, 'src'), loader: 'ts' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  external: ['react', 'react-dom'],
  loader: { '.css': 'empty', '.svg': 'dataurl' },
  outfile: join(out, 'gen.mjs'),
  logLevel: 'error',
});
const m = await import(pathToFileURL(join(out, 'gen.mjs')).href);
const fails = [];
let checks = 0;
const has = (name, ok, got = '') => {
  checks++;
  if (!ok) fails.push(`${name}${got === '' ? '' : ` — ${got}`}`);
};

/* ───────── zip ───────── */
{
  const files = [
    { path: 'app/(site)/products/[productId]/page.tsx', text: 'export default 1;\n' },
    { path: 'src/한글/파일.ts', text: "export const a = '가나다';\n" },
    { path: 'empty.ts', text: '' },
    { path: '../../밖으로.ts', text: 'x' },
  ];
  const at = join(out, 'zip');
  mkdirSync(at, { recursive: true });
  writeFileSync(join(out, 'a.zip'), m.zipFiles(files));
  // tar(bsdtar)는 Windows 10+ · macOS 에 있다. Linux 는 unzip
  try {
    execFileSync('tar', ['-xf', join(out, 'a.zip'), '-C', at], { stdio: 'pipe' });
  } catch {
    execFileSync('unzip', ['-q', join(out, 'a.zip'), '-d', at], { stdio: 'pipe' });
  }
  for (const f of files) has(`zip: ${f.path}`, readFileSync(join(at, f.path.replace(/\.\.\//g, '')), 'utf8') === f.text);
}

if (fails.length) {
  console.log(`   ✘ 모듈 조립 검사 실패 ${fails.length}건`);
  for (const f of fails.slice(0, 40)) console.log(`   - ${f}`);
  process.exit(1);
}
console.log(`   ✔ 모듈 조립 검사 ${checks}개 통과`);
