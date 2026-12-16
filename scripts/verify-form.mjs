// 상태 · 폼(2단계) 생성기 검증: 예시 × 레벨(1~5) × 폼 방식(useState · react-hook-form + zod) × 화면 상태(5가지)
//   1) 1단계(API 연동) 생성 코드와 함께 실제 라이브러리 타입으로 tsc 컴파일
//   2) 검증 함수 · 요청 값 변환 · URL 쿼리 · 서버 오류 · store 를 실제로 실행
//   node scripts/verify-form.mjs [--print]   (npm run verify 가 마지막에 함께 실행)
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out', 'form');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const print = process.argv.includes('--print');

await build({
  stdin: {
    contents: [
      "export { generateForm } from './features/form-codegen/lib/generate';",
      "export { fieldInfos } from './features/form-codegen/lib/fields';",
      "export { validateForm } from './features/form-codegen/lib/validate';",
      "export { FORM_SAMPLES } from './features/form-codegen/model/samples';",
      "export { FLAVORS, STORES } from './features/form-codegen/model/constants';",
      "export { formFromApi, defaultFormInput, defaultFormSettings } from './features/form-codegen/model/form';",
      "export { generateApi } from './features/api-codegen/lib/generate';",
      "export { readOpenApi, toApiInput, uniqueFnNames } from './features/swagger-import';",
    ].join('\n'),
    resolveDir: join(root, 'src'),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: join(out, 'gen.mjs'),
  logLevel: 'error',
});
const { generateForm, fieldInfos, validateForm, FORM_SAMPLES, FLAVORS, STORES, formFromApi, defaultFormInput, defaultFormSettings, generateApi, readOpenApi, toApiInput, uniqueFnNames } = await import(pathToFileURL(join(out, 'gen.mjs')).href);

const apiSettings = {
  apiClientImport: "import apiClient from '@/shared/api';",
  apiClientCall: 'apiClient()',
  typesImportPath: '../model/{domain}.types',
  apiImportPath: '../api',
  stripPrefix: '/api/v1',
  // 2단계 폼은 아직 평면 구조 경로(../queries/…)로 가져온다 — C단계에서 구조를 따르게 바꾼다
  structure: 'flat',
};
const formSettings = defaultFormSettings();
const write = (p, c) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, c);
};

// 예시 + Swagger 예시 문서의 API (값 제약 · 선택지가 Swagger 에서 오는 경우)
const inputs = FORM_SAMPLES.map((s) => ({ name: s.name, input: s.input() }));
{
  const doc = readOpenApi(JSON.parse(readFileSync(join(root, 'scripts/fixtures/openapi-sample.json'), 'utf8')));
  const conv = doc.ops.map((op) => toApiInput(doc, op, undefined, { unwrapKey: 'data' }));
  uniqueFnNames(conv.map((c) => c.input));
  const pick = (fn) => conv.find((c) => fn(c.input))?.input;
  const picks = [
    ['Swagger │ 상품 등록 (본문 제약)', pick((i) => i.method === 'POST' && /\/products$/.test(i.url.split('?')[0]))],
    ['Swagger │ 상품 목록 (쿼리 제약 · 선택지)', pick((i) => i.method === 'GET' && /\/products\?/.test(i.url))],
    ['Swagger │ 검색 POST (본문 · 고정 값)', pick((i) => i.fnName === 'search')],
  ];
  for (const [name, api] of picks) {
    if (!api) throw new Error(`예시 문서에서 ${name} 을(를) 찾지 못했습니다.`);
    inputs.push({ name, input: { ...defaultFormInput(), ...formFromApi({ ...api, url: api.url.replace(doc.commonPrefix, '/api/v1') }) } });
  }
}

const fails = [];
for (const it of inputs) {
  const errs = validateForm(it.input);
  if (errs.length) fails.push(`${it.name}: 입력 검증 실패 — ${errs.join(' / ')}`);
}

// next/navigation 타입 (Next.js 를 설치하지 않고 검사) — 실제 시그니처의 필요한 부분만
write(
  join(out, 'stubs/next-navigation.d.ts'),
  [
    "declare module 'next/navigation' {",
    '  export function useRouter(): { push(href: string): void; replace(href: string): void; back(): void; refresh(): void };',
    '  export function usePathname(): string;',
    '  export function useSearchParams(): URLSearchParams;',
    '}',
    '',
  ].join('\n'),
);
write(join(out, 'cases/shared/api/index.ts'), "import ky, { type KyInstance } from 'ky';\nexport default function apiClient(): KyInstance {\n  return ky.create({ prefixUrl: '/' });\n}\n");

const cases = [];
let n = 0;
for (const it of inputs) {
  for (const level of [1, 2, 3, 4, 5]) {
    const api = generateApi(it.input.api, apiSettings, level);
    for (const flavor of FLAVORS.map((f) => f.value)) {
      for (const store of level === 1 ? ['query'] : STORES.map((s) => s.value)) {
        const dir = join(out, 'cases', `f${String(n++).padStart(3, '0')}`);
        const res = generateForm(it.input, formSettings, level, { flavor, store });
        for (const f of api.files) write(join(dir, f.path), f.code);
        for (const f of res.files) {
          write(join(dir, f.path), f.code);
          if (print) console.log(`\n===== ${it.name} / L${level} / ${flavor} / ${store} / ${f.path} =====\n${f.code}`);
        }
        cases.push({ name: `${it.name} / L${level} / ${flavor}${level > 1 ? ` / ${store}` : ''}`, dir, level, flavor, store, input: it.input, files: res.files.map((f) => f.path) });
      }
    }
  }
}
writeFileSync(join(out, 'index.txt'), cases.map((c) => `${c.dir}  ←  ${c.name}`).join('\n'));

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
        paths: { '@/shared/api': ['cases/shared/api/index.ts'] },
      },
      include: ['cases/**/*', 'stubs/*.d.ts'],
    },
    null,
    2,
  ),
);

console.log(`   · 상태 · 폼: 예시 ${inputs.length}개 × 레벨 · 폼 방식 · 화면 상태 → ${cases.length}개 조합`);
try {
  execSync(`node "${join(root, 'node_modules/typescript/bin/tsc')}" -p "${join(out, 'tsconfig.json')}"`, { stdio: 'inherit' });
  console.log('   ✔ 상태 · 폼 생성 코드가 모두 타입 검사를 통과했습니다 (1단계 코드 · react-hook-form · zod · Redux Toolkit · zustand · Next.js 타입).');
} catch {
  console.error(`   ✘ 상태 · 폼 생성 코드에 타입 오류가 있습니다. 케이스 목록: ${join(out, 'index.txt')}`);
  process.exit(1);
}

const { runFormRuntime } = await import('./verify-form-runtime.mjs');
const rt = await runFormRuntime({ out, cases, fieldInfos });
fails.push(...rt.failures);
if (fails.length) {
  console.error(`   ✘ 상태 · 폼 실행 검사 ${rt.checks}개 중 ${fails.length}개 실패:`);
  for (const f of fails.slice(0, 40)) console.error(`     - ${f}`);
  if (fails.length > 40) console.error(`     ... 외 ${fails.length - 40}개`);
  process.exit(1);
}
console.log(`   ✔ 상태 · 폼 실행 검사 ${rt.checks}개 모두 통과 (검증 · 오류 문구 · 요청 값 변환 · URL 쿼리 · 서버 오류 · store)`);
