/**
 * npm run verify — FSD 규칙 → API 생성 검사(verify.mjs) → 상태 · 폼 검사(verify-form.mjs) 를 차례로.
 * 받은 인자는 verify.mjs 에 그대로 넘긴다 (npm run verify -- --openapi 문서.json [--unwrap data] [--singles] [--print]).
 * verify-form.mjs 에는 --print 만 넘긴다 (--openapi 는 쓰지 않는다). 하나라도 실패하면 거기서 멈춘다.
 */
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const steps = [
  ['check-fsd.mjs', []],
  ['verify.mjs', args],
  ['verify-form.mjs', args.includes('--print') ? ['--print'] : []],
];
for (const [file, a] of steps) {
  const r = spawnSync(process.execPath, [join(here, file), ...a], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
