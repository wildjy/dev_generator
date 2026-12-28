// 생성 코드 타입 검사를 나눠 돌리기 — 조합이 많아 한 번에 하면 느리고 메모리가 모자란다.
// 케이스 폴더를 parts 개로 나누고 atOnce 개씩만 동시에 (다른 프로그램과 함께 써도 메모리가 남게)
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** dirs = 케이스 폴더, include = 묶음마다 함께 넣을 것. 모두 통과하면 true */
export async function tscParts({ root, out, dirs, compilerOptions, include, parts, atOnce }) {
  const groups = Array.from({ length: parts }, (_, k) => dirs.filter((_, i) => i % parts === k).map((d) => `${relative(out, d).replace(/\\/g, '/')}/**/*`));
  groups.forEach((g, k) => writeFileSync(join(out, `tsconfig.${k}.json`), JSON.stringify({ compilerOptions, include: [...g, ...include] })));
  const codes = [];
  const queue = groups.map((_, k) => k);
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      for (let k = queue.shift(); k !== undefined; k = queue.shift())
        codes[k] = await new Promise((done) => spawn(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(out, `tsconfig.${k}.json`)], { stdio: 'inherit' }).on('close', (code) => done(code ?? 1)).on('error', () => done(1)));
    }),
  );
  if (codes.filter((c) => c !== undefined).length !== parts) throw new Error('돌리지 않은 타입 검사 묶음이 있습니다.');
  return codes.every((c) => c === 0);
}
