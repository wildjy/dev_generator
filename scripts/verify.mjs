// 생성기 검증: 모든 예시 × 레벨(1~5) × (조회/변경) 조합의 출력 코드를
//   1) 실제 ky / @tanstack/react-query 타입으로 tsc 컴파일하고
//   2) 실제로 실행해 목 서버로 요청을 보내 본다 (scripts/verify-runtime.mjs)
//   npm run verify            → 컴파일 + 실행 검증
//   npm run verify -- --print → 생성된 코드도 출력
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  stdin: {
    contents: "export * from './generate';\nexport { buildSpec, positionalArgs, argsFor } from './spec';",
    resolveDir: join(root, 'src/generators/apiQuery'),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: join(out, 'gen.mjs'),
  logLevel: 'error',
});
const { generateApi, generateApiStack, API_SAMPLES, buildSpec, positionalArgs, argsFor } = await import(pathToFileURL(join(out, 'gen.mjs')).href);

const settings = {
  apiClientImport: "import apiClient from '@/shared/api';",
  apiClientCall: 'apiClient()',
  typesImportPath: '../model/{domain}.types',
  apiImportPath: '../api',
  stripPrefix: '/api/v1',
};

const write = (p, c) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, c);
};

write(
  join(out, 'cases/shared/api/index.ts'),
  "import ky, { type KyInstance } from 'ky';\nexport default function apiClient(): KyInstance {\n  return ky.create({ prefixUrl: '/' });\n}\n",
);

// 변형 케이스: 각 예시를 조회/변경 양쪽으로, keyStyle 전부
const variants = [];
for (const sample of API_SAMPLES) {
  const base = sample.input();
  variants.push({ name: sample.name, input: base });
  if (base.method !== 'GET') variants.push({ name: `${sample.name} [purpose 반전]`, input: { ...base, purpose: base.purpose === 'query' ? 'mutation' : 'query' } });
  for (const keyStyle of ['fnName', 'domainPrefix', 'paramsObject', 'static'])
    if (keyStyle !== base.keyStyle && base.method === 'GET') variants.push({ name: `${sample.name} [${keyStyle}]`, input: { ...base, keyStyle } });
}
// 엣지: 파라미터/응답 없음, text · boolean 응답, body 배열
const GET = () => API_SAMPLES.find((x) => x.input().method === 'GET').input();
const POST_Q = () => API_SAMPLES.find((x) => { const i = x.input(); return i.method === 'POST' && i.purpose === 'query'; }).input();
variants.push({ name: '파라미터 없음 + 응답 비어있음', input: { ...GET(), url: 'GET /api/v1/categories', fnName: 'getCategories', params: [], responseExample: '', typeName: '', unwrapKey: '' } });
variants.push({ name: 'text 응답', input: { ...GET(), url: 'GET /api/v1/health', fnName: 'getHealth', params: [], responseExample: 'OK', typeName: '', unwrapKey: '' } });
variants.push({ name: 'boolean 응답', input: { ...GET(), url: 'GET /api/v1/products/{productId}/in-stock', fnName: 'checkInStock', params: [{ id: 'x', name: 'productId', type: 'number', in: 'path', required: true, desc: '' }], responseExample: 'true', typeName: '', unwrapKey: '', enabledBy: 'userId' } });
variants.push({ name: 'POST body 배열 + path', input: { ...POST_Q(), url: 'POST /api/v1/carts/{cartId}/items', fnName: 'addCartItems', purpose: 'mutation', params: [{ id: 'z', name: 'cartId', type: 'string', in: 'path', required: true, desc: '' }], bodyExample: '[{"productId":1,"option":null},{"productId":2}]', responseExample: '{"added":2}' } });

// 쌓기: 여러 API 를 한 번에 (도메인 2개 · 조회+변경 · 타입 이름 충돌 · 같은 타입 공유)
const all = API_SAMPLES.map((x) => x.input());
const stacks = [
  { name: '쌓기: 예시 7종 전부', inputs: all },
  { name: '쌓기: 상품 조회 2 + 수정 (도메인 prefix 무효화)', inputs: [all[0], all[1], { ...all[4], invalidateKeys: 'getProducts, getProduct' }] },
  { name: '쌓기: 같은 응답 모양 공유', inputs: [all[1], { ...all[1], fnName: 'getProductPreview', url: 'GET /api/v1/products/{productId}/preview' }] },
  { name: '쌓기: 같은 도메인 조회 키 방식 혼합', inputs: [{ ...all[0], keyStyle: 'fnName' }, { ...all[1], keyStyle: 'domainPrefix' }, { ...all[2], keyStyle: 'paramsObject' }] },
];

const print = process.argv.includes('--print');
let n = 0;
const index = [];
const runCases = [];
for (const v of variants) {
  for (const level of [1, 2, 3, 4, 5]) {
    const dir = join(out, 'cases', `c${String(n++).padStart(3, '0')}`);
    const res = generateApi(v.input, settings, level);
    index.push(`${dir}  ←  ${v.name} / L${level}`);
    runCases.push({ name: `${v.name} / L${level}`, dir, level, inputs: [v.input], files: res.files.map((f) => f.path) });
    for (const f of res.files) {
      write(join(dir, f.path), f.code);
      if (print) console.log(`\n===== ${v.name} / L${level} / ${f.path} =====\n${f.code}`);
    }
  }
}
for (const v of stacks) {
  for (const level of [1, 2, 3, 4, 5]) {
    const dir = join(out, 'cases', `c${String(n++).padStart(3, '0')}`);
    const res = generateApiStack(v.inputs, settings, level);
    index.push(`${dir}  ←  ${v.name} / L${level}`);
    runCases.push({ name: `${v.name} / L${level}`, dir, level, inputs: v.inputs, files: res.files.map((f) => f.path) });
    for (const f of res.files) {
      write(join(dir, f.path), f.code);
      if (print) console.log(`\n===== ${v.name} / L${level} / ${f.path} =====\n${f.code}`);
    }
    if (print && res.warnings.length) console.log(`\n----- 경고: ${res.warnings.join(' | ')}`);
  }
}
writeFileSync(join(out, 'index.txt'), index.join('\n'));

write(
  join(out, 'tsconfig.json'),
  JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'bundler',
        jsx: 'react-jsx',
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        types: ['node', 'react'],
        typeRoots: [join(root, 'node_modules/@types')],
        baseUrl: '.',
        paths: {
          '@/shared/api': ['cases/shared/api/index.ts'],
          ky: [join(root, 'node_modules/ky')],
          '@tanstack/react-query': [join(root, 'node_modules/@tanstack/react-query')],
          react: [join(root, 'node_modules/@types/react')],
          'react/jsx-runtime': [join(root, 'node_modules/@types/react/jsx-runtime')],
        },
      },
      include: ['cases/**/*'],
    },
    null,
    2,
  ),
);

console.log(`생성 케이스: ${n}개 (단일 ${variants.length} + 쌓기 ${stacks.length}) × 5 레벨`);
console.log('1) tsc 타입 검사 중...');
try {
  execSync(`node "${join(root, 'node_modules/typescript/bin/tsc')}" -p "${join(out, 'tsconfig.json')}"`, { stdio: 'inherit' });
  console.log('   ✔ 모든 생성 코드가 타입 검사를 통과했습니다.');
} catch {
  console.error(`   ✘ 타입 오류가 있습니다. 케이스 목록: ${join(out, 'index.txt')}`);
  process.exit(1);
}

console.log('2) 실행 검사 중 (목 서버로 실제 요청)...');
const { runRuntime } = await import('./verify-runtime.mjs');
const rt = await runRuntime({ root, out, cases: runCases, settings, helpers: { buildSpec, positionalArgs, argsFor } });
if (rt.failures.length) {
  console.error(`   ✘ 실행 검사 ${rt.checks}개 중 ${rt.failures.length}개 실패:`);
  for (const f of rt.failures.slice(0, 40)) console.error(`     - ${f}`);
  if (rt.failures.length > 40) console.error(`     ... 외 ${rt.failures.length - 40}개`);
  process.exit(1);
}
console.log(`   ✔ 실행 검사 ${rt.checks}개 모두 통과 (요청 · 응답 · queryKey · 캐시 무효화)`);
