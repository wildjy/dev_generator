/**
 * npm run verify — FSD 규칙 → 실습 장의 API 코드 대조(practice-code.mjs) → API 생성 검사(verify.mjs) → 상태 · 폼 검사(verify-form.mjs) → UI 컴포넌트 검사(verify-component.mjs) → 페이지 조립 검사(verify-page.mjs) → 모듈 조립 검사(verify-module.mjs) → 목 데이터 · 테스트 검사(verify-mock.mjs) → API 문서 조합 검사(verify-matrix.mjs) 를 차례로.
 * 마지막에 사용 설명서 대조(verify-guide.mjs --warn) — 어긋나도 실패하지 않고 알리기만 (설명서는 요청할 때만 고친다).
 * 받은 인자는 verify.mjs 에 그대로 넘긴다 (npm run verify -- --openapi 문서.json [--unwrap data] [--singles] [--print]).
 * verify-form.mjs · verify-component.mjs · verify-page.mjs · verify-mock.mjs 에는 --print 만 넘긴다 (--openapi 는 쓰지 않는다). 하나라도 실패하면 거기서 멈춘다.
 */
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const steps = [
  ['check-fsd.mjs', []],
  ['practice-code.mjs', ['--check']],
  ['verify.mjs', args],
  ['verify-form.mjs', args.includes('--print') ? ['--print'] : []],
  ['verify-component.mjs', args.includes('--print') ? ['--print'] : []],
  ['verify-page.mjs', args.includes('--print') ? ['--print'] : []],
  ['verify-module.mjs', args.includes('--print') ? ['--print'] : []],
  ['verify-mock.mjs', args.includes('--print') ? ['--print'] : []],
  ['verify-matrix.mjs', []],
  ['verify-guide.mjs', ['--warn']],
];
for (const [file, a] of steps) {
  const r = spawnSync(process.execPath, [join(here, file), ...a], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
