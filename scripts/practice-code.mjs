// 실습 장(src/pages/practice)의 API 코드 — 예시로 생성기를 실제로 돌린 결과(L2)를 파일로 둔다. 화면이 그 파일을 실행하고 그대로 보여 준다.
//   npm run docs:practice        → 다시 만든다 (생성 규칙 · 예시를 바꿨을 때)
//   node scripts/practice-code.mjs --check   → 지금 생성 결과와 같은지만 (npm run verify 가 실행)
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out', 'practice.mjs');
const to = join(root, 'src', 'pages', 'practice', 'code');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: {
    contents: [
      "export { generateApiStack } from './features/api-codegen/lib/generate';",
      "export { API_SAMPLES } from './features/api-codegen/model/samples';",
      "export { FORM_SAMPLES } from './features/form-codegen/model/samples';",
      "export { defaultApiSettings, SCREEN_SAMPLES } from './entities/api';",
    ].join('\n'),
    resolveDir: join(root, 'src'),
    loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, jsx: 'automatic', logLevel: 'error', tsconfig: join(root, 'tsconfig.json'),
  external: ['react', 'react-dom'], loader: { '.css': 'empty', '.svg': 'dataurl' },
});
const m = await import(pathToFileURL(out).href);
const all = [m.SCREEN_SAMPLES.fetchMemberPhones, ...m.API_SAMPLES.map((s) => s.input()), ...m.FORM_SAMPLES.map((s) => s.input().api)];
const apis = ['fetchMemberPhones', 'deleteMemberPhone', 'sendPhoneCode', 'verifyPhoneCode'].map((name) => {
  const a = all.find((x) => x?.fnName === name);
  if (!a) throw new Error(`실습에 쓰는 예시가 없습니다: ${name}`);
  return a;
});
const { files } = m.generateApiStack(apis, { ...m.defaultApiSettings(), structure: 'flat', stripPrefix: '/api/v1', apiClientImport: "import apiClient from '../client';" }, 2);
const text = (s) => `${s.replace(/\r\n/g, '\n').trimEnd()}\n`;

if (process.argv.includes('--check')) {
  const old = files.filter((f) => !existsSync(join(to, f.path)) || text(readFileSync(join(to, f.path), 'utf8')) !== text(f.code)).map((f) => f.path);
  if (old.length) {
    console.error(`   ✘ 실습 장의 API 코드가 지금 생성 결과와 다릅니다 (${old.join(', ')}) — npm run docs:practice 로 다시 만드세요.`);
    process.exit(1);
  }
  console.log(`   ✔ 실습 장의 API 코드가 지금 생성 결과와 같습니다 (파일 ${files.length}개)`);
} else {
  for (const f of files) {
    mkdirSync(dirname(join(to, f.path)), { recursive: true });
    writeFileSync(join(to, f.path), text(f.code));
  }
  console.log(`실습 API 코드 ${files.length}개를 만들었습니다: ${files.map((f) => f.path).join(', ')}`);
}
