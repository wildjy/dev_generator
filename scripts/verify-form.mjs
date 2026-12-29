// 상태 · 폼(2단계) 생성기 검증: 예시 × 레벨(1~5) × 폼 방식(useState · react-hook-form + zod) × 화면 상태(5가지) × 폴더 구조
//   1) 1단계(API 연동) 생성 코드와 함께 실제 라이브러리 타입으로 tsc 컴파일 — FSD(기본)는 전부, 나머지 세 구조는 레벨마다 폼 방식 하나씩
//      FSD 는 생성 코드의 계층 규칙도 (features 가 app 을 가져오지 않음, 다른 슬라이스는 공개 API 로만, 폼 슬라이스 index.ts)
//   2) 검증 함수 · 요청 값 변환 · URL 쿼리 · 서버 오류 · store 를 실제로 실행
//   node scripts/verify-form.mjs [--print]   (npm run verify 가 마지막에 함께 실행)
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tscParts } from './tsc-parts.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out', 'form');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const print = process.argv.includes('--print');

await build({
  stdin: {
    contents: [
      "export { generateForm } from './features/form-codegen/lib/generate';",
      "export { fieldInfos, propInfos } from './entities/api/lib/form/fields';",
      "export { validateForm } from './entities/api/lib/form/validate';",
      "export { FORM_SAMPLES } from './features/form-codegen/model/samples';",
      "export { FLAVORS, STORES } from './features/form-codegen/model/constants';",
      "export { formFromApi, mergeFormApi, defaultFormInput, defaultFormSettings } from './features/form-codegen/model/form';",
      "export { isFieldsParam, isPagingParam, koLabel, refreshFormLabels } from './entities/api';",
      "export { generateApi } from './features/api-codegen/lib/generate';",
      "export { readOpenApi, toApiInput, uniqueFnNames } from './features/swagger-import';",
      "export { resolveSpec, relativeSpec } from './shared/lib/modulePath';",
      "export { STRUCTURES } from './shared/config/structure';",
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
const { generateForm, fieldInfos, propInfos, validateForm, FORM_SAMPLES, FLAVORS, STORES, formFromApi, mergeFormApi, isFieldsParam, isPagingParam, koLabel, refreshFormLabels, defaultFormInput, defaultFormSettings, generateApi, readOpenApi, toApiInput, uniqueFnNames, resolveSpec, relativeSpec, STRUCTURES } = await import(pathToFileURL(join(out, 'gen.mjs')).href);

const apiSettings = {
  apiClientImport: "import apiClient from '@/shared/api';",
  apiClientCall: 'apiClient()',
  typesImportPath: '../model/{domain}.types',
  apiImportPath: '../api',
  stripPrefix: '/api/v1',
};
const formSettings = defaultFormSettings();
const write = (p, c) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, c);
};
/** 케이스 폴더마다 src/ 가 따로라 케이스 안 파일을 가리키는 '@/…' 별칭은 상대경로로 바꿔 쓴다 (verify.mjs 와 같음 — '@/shared/api' 는 tsconfig paths) */
const localize = (file, files) => {
  const has = (p) => files.some((f) => f.path === p);
  return file.code.replace(/from '(@\/[^']+)'/g, (m, spec) => {
    const t = resolveSpec(file.path, spec, has);
    return t ? `from '${relativeSpec(file.path, t)}'` : m;
  });
};
/** FSD 생성 코드의 계층 규칙 — features/{폼} 은 app 을 가져오지 않고, 다른 슬라이스는 공개 API(@/entities/x)로만 */
const fsdFails = (files, name) => {
  const out = [];
  for (const f of files) {
    const m = /^src\/features\/([^/]+)\//.exec(f.path);
    if (!m) continue;
    for (const [, spec] of f.code.matchAll(/from '([^']+)'/g)) {
      if (spec.startsWith('@/app')) out.push(`${name} · ${f.path}: features 가 app 을 가져옴 (${spec})`);
      if (/^@\/(entities|features)\/[^/]+\//.test(spec)) out.push(`${name} · ${f.path}: 공개 API 를 거치지 않고 가져옴 (${spec})`);
    }
    if (!files.some((x) => x.path === `src/features/${m[1]}/index.ts`)) out.push(`${name}: 폼 슬라이스 공개 API src/features/${m[1]}/index.ts 가 없음`);
  }
  return out;
};

// 예시 + Swagger 예시 문서의 API (값 제약 · 선택지가 Swagger 에서 오는 경우)
const inputs = FORM_SAMPLES.map((s) => ({ name: s.name, input: s.input() }));
// 1단계 조회 옵션 · 참/거짓 enabled 조건 — L1 화면의 useQuery 에도 들어가야 한다 (조건 폼 · 조건 없는 목록)
const OPTION_LINE = 'enabled: !!isOpen, staleTime: Infinity, gcTime: Infinity, retry: false';
for (const s of FORM_SAMPLES.filter((x) => x.input().api?.enabledBy)) {
  const input = s.input();
  inputs.push({ name: `조회 옵션 │ ${s.name}`, input: { ...input, api: { ...input.api, enabledBy: 'isOpen', enabledByType: 'boolean', staleTime: 'Infinity', gcTime: 'Infinity', retry: 'false' } }, queryOptions: true });
}
// 입력을 멈추면 바로 검색 (디바운스) — 검색 조건 예시 모두
for (const s of FORM_SAMPLES.filter((x) => x.input().kind === 'search' && x.input().fields.length)) inputs.push({ name: `바로 검색 │ ${s.name}`, input: { ...s.input(), autoSearch: true } });
// 경로 값 → 화면 props 의 경우들: 경로만(삭제 버튼) · 경로 두 개 · 전에 저장한 입력(입력칸 그대로) · 화면 안 이름과 겹침 · 선택지
{
  const base = FORM_SAMPLES.find((x) => x.name.includes('상품 수정')).input().api;
  const path = (name, type = 'number', x = {}) => ({ ...base.params[0], id: name, name, type, in: 'path', desc: name, ...x });
  const mk = (fnName, method, url, params, bodyExample = '') => ({ ...base, fnName, method, url: `${method} https://api.example.com${url}`, params, bodyExample, schema: undefined });
  const form = (api) => ({ ...defaultFormInput(), ...formFromApi(api) });
  const day = (name, x = {}) => ({ ...base.params[0], id: name, name, type: 'string', in: 'query', required: false, desc: '', rules: { format: 'date' }, ...x });
  // 예시만으로는 날짜인지 몰라 글자 칸이 된다 — 2단계에서 날짜 칸으로 고른 경우
  const nested = (f) => ({ ...f, fields: f.fields.map((x) => ({ ...x, control: 'date' })) });
  const old = form(base);
  old.fields = old.fields.map(({ fromProps, ...f }) => f);
  inputs.push(
    { name: '경로 값 │ 삭제 (경로만)', input: form(mk('deleteProduct', 'DELETE', '/api/v1/products/{productId}', [path('productId')])) },
    { name: '경로 값 │ 두 개', input: form(mk('updateOrderItem', 'PATCH', '/api/v1/orders/{orderId}/items/{itemId}', [path('orderId', 'string'), path('itemId')], '{"quantity":2}')) },
    { name: '경로 값 │ 전에 저장한 입력', input: old },
    { name: '경로 값 │ 화면 안 이름과 겹침', input: form(mk('updateForm', 'PUT', '/api/v1/forms/{form}', [path('form')], '{"title":"a"}')) },
    // 기간 — periods = 거꾸로 넣으면 끝 칸에 안내가 나올 짝, 나머지 날짜 칸은 견주지 않는다
    ...[
      ['선택 · 시각으로', [day('modifiedAfter', { desc: 'ISO 8601 date; return items updated after this time.' }), day('modifiedBefore', { desc: 'ISO 8601 date; return items updated before this time.' })], [['modifiedAfter', 'modifiedBefore']]],
      ['필수 · 날짜 그대로', [day('from', { required: true }), day('to', { required: true })], [['from', 'to']]],
      ['짝 두 개', [day('createdFrom'), day('createdTo'), day('paidFrom'), day('paidTo')], [['createdFrom', 'createdTo'], ['paidFrom', 'paidTo']]],
      ['이름에 밑줄', [day('start_date'), day('end_date')], [['start_date', 'end_date']]],
      ['서로 다른 날짜', [day('createdFrom'), day('paidTo')], []],
      ['글자 칸', [day('startYmd', { rules: undefined }), day('endYmd', { rules: undefined })], []],
    ].map(([n, params, periods]) => ({ name: `기간 │ ${n}`, periods, input: form({ ...mk('fetchOrders', 'GET', '/api/v1/orders', params), purpose: 'query' }) })),
    { name: '기간 │ 본문 안쪽', periods: [['period.from', 'period.to']], input: nested(form({ ...mk('searchOrders', 'POST', '/api/v1/orders/search', [], '{"period":{"from":"2026-12-01","to":"2026-12-31"}}'), purpose: 'query' })) },
    { name: '경로 값 │ 선택지', input: form(mk('updateSetting', 'PUT', '/api/v1/settings/{kind}', [path('kind', 'string', { enum: ['MAIL', 'SMS'] })], '{"enabled":true,"memo":"a"}')) },
  );
}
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

// 입력칸 조건의 경우들 — 기준 칸(선택지 · 직접 적는 숫자 · 글자 · 체크박스 끔 · 여러 개 체크 · 중첩 · 날짜) × 걸린 칸(글자 · 숫자 · 비밀번호 · 목록 · 여러 개 체크 · 체크박스 · 파일 · 중첩 · nullable), 이어지는 조건, 검색 · 수정 화면
const COND = {};
{
  const base = FORM_SAMPLES.find((x) => x.name.includes('주문 결제')).input().api;
  const row = (name, type = 'string', x = {}) => ({ ...base.params[0], id: name, name, type, in: 'body', required: false, desc: name, enum: undefined, rules: undefined, ...x });
  const api = (fnName, params, x = {}) => ({ ...base, fnName, method: 'POST', url: 'POST https://api.example.com/api/v1/things', params, bodyExample: '', schema: undefined, ...x });
  const form = (a, patch, x = {}) => { const f = { ...defaultFormInput(), ...formFromApi(a), ...x }; return { ...f, fields: f.fields.map((i) => ({ ...i, ...(patch[i.name] ?? {}) })) }; };
  const show = (field, values, required = false) => ({ required, when: { act: 'show', field, values } });
  const need = (field, values) => ({ when: { act: 'require', field, values } });
  const KIND = row('kind', 'string', { required: true, enum: ['A', 'B', 'C'] });
  Object.assign(COND, {
    kinds: form(api('createThing', [KIND, row('count', 'number', { rules: { min: 0 } }), row('level'), row('useMail', 'boolean'), row('days', 'string[]', { enum: ['MON', 'TUE', 'SUN'] }), row('ids', 'number[]'), row('secret', 'string'), row('agree', 'boolean'), row('tags', 'string[]'), row('grade', 'number', { enum: [1, 2, 3] })]), {
      ids: show('kind', 'A, B', true),
      secret: { ...show('count', '1, 2', true), control: 'password' },
      agree: show('useMail', 'false'),
      tags: need('days', 'SUN, TUE'),
      grade: need('level', '급함'),
    }),
    chain: form(api('createChain', [KIND, row('sub', 'string', { enum: ['X', 'Y'] }), row('deep'), row('deeper', 'number', { rules: { integer: true } })]), { sub: show('kind', 'A', true), deep: show('sub', 'X', true), deeper: need('deep', 'go') }),
    label: form(api('createLabel', [KIND, row('memo', 'string', { desc: '메모' }), row('etc')]), { memo: { ...need('kind', 'B'), label: "'따옴표' `백틱` ${x} \\ 끝" }, etc: { ...show('kind', 'C', true), label: "'따옴표' `백틱`" } }),
    file: form(api('createFile', [KIND, row('image', 'File', { rules: { maxMb: 1 } }), row('images', 'File[]'), row('doc', 'File')]), { image: show('kind', 'A', true), images: need('kind', 'B'), doc: show('kind', 'C') }),
    nested: (() => {
      const S = (t, x = {}) => ({ kind: 'prim', t, ...x });
      const opt = (key, shape) => ({ key, shape, optional: true });
      const example = JSON.stringify({ delivery: { type: 'HOME', memo: 'a', box: 'b' }, reason: 'c' });
      return form(api('createNested', [], { bodyExample: example, schema: { body: { example, shape: { kind: 'object', fields: [{ key: 'delivery', optional: false, shape: { kind: 'object', fields: [{ key: 'type', optional: false, shape: S('string', { enum: ['HOME', 'BOX'] }) }, opt('memo', S('string')), opt('box', S('string'))] } }, opt('reason', { kind: 'union', options: [S('string'), { kind: 'null' }] })] } } } }), { 'delivery.memo': show('delivery.type', 'HOME'), 'delivery.box': show('delivery.type', 'BOX', true), reason: need('delivery.type', 'BOX') });
    })(),
    search: form(api('getThings', [row('kind', 'string', { in: 'query', enum: ['A', 'B'] }), row('min', 'number', { in: 'query' }), row('from', 'string', { in: 'query', rules: { format: 'date' } }), row('onSale', 'boolean', { in: 'query' }), row('codes', 'string[]', { in: 'query', enum: ['x', 'y'] })], { method: 'GET', purpose: 'query', url: 'GET https://api.example.com/api/v1/things' }), { min: show('kind', 'A', true), from: need('min', '10'), onSale: show('kind', 'B'), codes: show('from', '2026-12-20') }),
    edit: form(api('updateThing', [row('thingId', 'number', { in: 'path', required: true }), KIND, row('memo')], { method: 'PUT', url: 'PUT https://api.example.com/api/v1/things/{thingId}' }), { memo: show('kind', 'B', true) }),
  });
  COND.auto = { ...COND.search, autoSearch: true };
  for (const [k, input] of Object.entries(COND)) inputs.push({ name: `입력칸 조건 │ ${k}`, input });
}

const fails = [];
{
  // 막아야 하는 조건 — 이유가 하나씩
  const patch = (input, name, p) => ({ ...input, fields: input.fields.map((f) => (f.name === name ? { ...f, ...p } : f)) });
  const w = (act, field, values) => ({ when: { act, field, values } });
  const E = (what, input, re) => { const e = validateForm(input); if (e.length !== 1 || !re.test(e[0])) fails.push(`입력칸 조건 검증(${what}): ${e.join(' / ') || '(오류 없음)'}`); };
  const { kinds, chain, edit } = COND;
  E('기준 칸이 사라짐', { ...chain, fields: chain.fields.filter((f) => f.name !== 'kind') }, /기준 칸 "kind"/);
  E('자기 자신', patch(kinds, 'ids', w('show', 'ids', '1')), /기준 칸 "ids"/);
  E('비밀번호를 기준으로', patch(kinds, 'ids', w('show', 'secret', '1')), /기준 칸 "secret"/);
  E('경로 값(props)을 기준으로', patch(edit, 'memo', w('show', 'thingId', '1')), /기준 칸 "thingId"/);
  E('값이 없음', patch(kinds, 'ids', w('show', 'kind', ' , ')), /값을 하나 이상/);
  E('선택지에 없는 값', patch(kinds, 'ids', w('show', 'kind', 'A, Z')), /값 Z 이\(가\)/);
  E('숫자 칸에 글자', patch(kinds, 'ids', w('show', 'count', '많음')), /숫자입니다/);
  E('체크박스의 필수', patch(kinds, 'agree', w('require', 'kind', 'A')), /체크박스는 늘/);
  E('API 필수 값', patch(chain, 'kind', w('show', 'deeper', '1')), /API 에서 꼭 보내야/);
  const loop = validateForm(patch(chain, 'sub', w('show', 'deep', 'x')));
  if (!loop.length || !loop.every((e) => /물고 돕니다/.test(e))) fails.push(`입력칸 조건 검증(물고 도는 조건): ${loop.join(' / ') || '(오류 없음)'}`);
  // 조건이 없으면 조건 코드도 없다
  for (const s of FORM_SAMPLES.filter((x) => !x.input().fields.some((f) => f.when)))
    for (const level of [1, 3, 5]) for (const flavor of ['state', 'rhf']) if (generateForm(s.input(), formSettings, level, { flavor, store: 'query' }, 'fsd').files.some((f) => /FormWhen|dropHidden|LINKED|FieldRules/.test(f.code))) fails.push(`조건이 없는데 조건 코드가 있음: ${s.name} L${level} ${flavor}`);
}
for (const it of inputs) {
  const errs = validateForm(it.input);
  if (errs.length) fails.push(`${it.name}: 입력 검증 실패 — ${errs.join(' / ')}`);
}

// next/navigation 타입 (Next.js 를 설치하지 않고 검사) — 실제 시그니처의 필요한 부분만
write(
  join(out, 'stubs/next-navigation.d.ts'),
  [
    // null 이 섞인 타입 — pages 폴더가 함께 있는 프로젝트(FSD)의 Next.js 와 같게 (더 엄격한 쪽)
    "declare module 'next/navigation' {",
    '  export function useRouter(): { push(href: string): void; replace(href: string): void; back(): void; refresh(): void };',
    '  export function usePathname(): string | null;',
    '  export function useSearchParams(): URLSearchParams | null;',
    '}',
    '',
  ].join('\n'),
);
write(join(out, 'cases/shared/api/index.ts'), "import ky, { type KyInstance } from 'ky';\nexport default function apiClient(): KyInstance {\n  return ky.create({ prefixUrl: '/' });\n}\n");

const cases = [];
let n = 0;
const flavors = FLAVORS.map((f) => f.value);
for (const rule of STRUCTURES) {
  const settings = { ...apiSettings, structure: rule.id };
  for (const it of inputs) {
    for (const level of [1, 2, 3, 4, 5]) {
      const api = generateApi(it.input.api, settings, level);
      // FSD(기본)는 폼 방식 전부, 나머지 구조는 레벨마다 하나씩 번갈아 (import 경로 · 파일 위치 검사가 목적)
      for (const flavor of rule.id === 'fsd' ? flavors : [flavors[level % flavors.length]]) {
        for (const [si, store] of (level === 1 ? ['query'] : STORES.map((s) => s.value)).entries()) {
          // UI 키트는 조합마다 번갈아 (sharedUI · Tailwind 둘 다 타입 검사 — 조합 수는 그대로)
          const kit = ['sharedui', 'tailwind'][(level + si + n) % 2];
          const dir = join(out, 'cases', `f${String(n++).padStart(4, '0')}`);
          const res = generateForm(it.input, formSettings, level, { flavor, store, kit }, rule.id);
          const name = `${rule.id} │ ${it.name} / L${level} / ${flavor}${level > 1 ? ` / ${store}` : ''} / ${kit}`;
          const all = [...api.files, ...res.files];
          const paths = new Set(api.files.map((f) => f.path));
          if (it.queryOptions) {
            const code = res.files.map((f) => f.code).join('\n');
            if (level === 1 && !code.includes(OPTION_LINE)) fails.push(`${name}: L1 useQuery 에 1단계 조회 옵션이 없음`);
            if (!/isOpen: boolean/.test(code)) fails.push(`${name}: 조건 isOpen 이 boolean 이 아님`);
          }
          for (const f of res.files) if (paths.has(f.path)) fails.push(`${name}: 1단계 파일과 경로가 겹침 — ${f.path}`);
          if (rule.id === 'fsd') fails.push(...fsdFails(res.files, name));
          for (const f of all) write(join(dir, f.path), localize(f, all));
          if (print) for (const f of res.files) console.log(`\n===== ${name} / ${f.path} =====\n${f.code}`);
          cases.push({ name, structure: rule.id, dir, level, flavor, store, input: it.input, periods: it.periods, files: res.files.map((f) => f.path) });
        }
      }
    }
  }
}
writeFileSync(join(out, 'index.txt'), cases.map((c) => `${c.dir}  ←  ${c.name}`).join('\n'));

console.log(`   · 상태 · 폼: 예시 ${inputs.length}개 × 레벨 · 폼 방식 · 화면 상태 · UI 키트 × 폴더 구조 ${STRUCTURES.length}가지 → ${cases.length}개 조합`);
const typed = await tscParts({
  root,
  out,
  dirs: cases.map((c) => c.dir),
  parts: 6,
  atOnce: 3,
  include: ['cases/shared/**/*', 'stubs/*.d.ts'],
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
    paths: { '@/shared/api': ['cases/shared/api/index.ts'], '@/shared/ui/sharedUI/*': [join(root, 'src/shared/ui/sharedUI/*')], 'next/link': [join(root, 'src/shared/lib/next-link.tsx')] },
  },
});
if (!typed) {
  console.error(`   ✘ 상태 · 폼 생성 코드에 타입 오류가 있습니다. 케이스 목록: ${join(out, 'index.txt')}`);
  process.exit(1);
}
console.log('   ✔ 상태 · 폼 생성 코드가 모두 타입 검사를 통과했습니다 (1단계 코드 · react-hook-form · zod · Redux Toolkit · zustand · Next.js · sharedUI 타입).');

const { runFormRuntime } = await import('./verify-form-runtime.mjs');
// 실행 검사: 모델 · store 코드는 구조와 무관(import 경로만 다름) — FSD 케이스로
const rt = await runFormRuntime({ out, cases: cases.filter((c) => c.structure === 'fsd'), fieldInfos, propInfos });
{
  const n = (re) => inputs.find((x) => re.test(x.name)).input;
  const got = [/삭제/, /두 개/, /전에 저장한/, /겹침/, /상품 수정/].map((re) => `${propInfos(n(re)).map((i) => i.key).join('+') || '-'}/${fieldInfos(n(re)).filter((i) => i.f.in === 'path').length}`).join(' ');
  if (got !== 'productId/0 orderId+itemId/0 -/1 -/1 productId/0') fails.push(`경로 값 나누기: ${got}`);
}
// 본문 필드와 이름이 같은 파라미터
// - 경로: 경로 쪽 입력칸이 currentCategoryCode (생성 함수 인자와 같은 이름) · 오류 없음 — 생성 · 실행은 예시 '카테고리 코드 변경' 으로
// - 쿼리: 이름(서버로 가는 키)을 바꿀 수 없어 이유를 알리고 막는다
{
  const sample = FORM_SAMPLES.find((x) => x.name.includes('카테고리 코드 변경')).input();
  const names = sample.fields.map((f) => `${f.in}:${f.name}`).join(', ');
  if (names !== 'path:currentCategoryCode, body:categoryCode, body:name') fails.push(`이름 겹침 폼(경로): 입력칸 ${names}`);
  const errs = validateForm(sample);
  if (errs.length) fails.push(`이름 겹침 폼(경로): 오류 ${errs.join(' / ')}`);
  const base = sample.api;
  const api = { ...base, url: 'POST https://api.example.com/api/v1/categories?version={version}', method: 'POST', fnName: 'createCategory',
    params: [{ ...base.params[0], name: 'version', type: 'number', in: 'query', required: true, desc: '버전' }],
    bodyExample: JSON.stringify({ version: 2, name: '키보드' }) };
  const qerrs = validateForm({ ...defaultFormInput(), ...formFromApi(api) });
  if (!qerrs.some((e) => e.includes('쿼리 파라미터와 본문 필드의 이름이 같아(version)'))) fails.push(`이름 겹침 폼(쿼리): 이유를 알리는 오류가 없음 — ${qerrs.join(' / ') || '(오류 없음)'}`);
  if (qerrs.some((e) => e.includes('두 번 있습니다'))) fails.push('이름 겹침 폼(쿼리): "두 번 있습니다" 문구가 함께 나옴');
}
// 입력칸이 없는 API 의 이유 안내 · 1단계가 바뀌었을 때 입력칸 맞추기
{
  const base = FORM_SAMPLES[0].input().api;
  const mk = (bodyExample, x = {}) => ({ ...base, url: 'POST /api/v1/orders', method: 'POST', purpose: 'mutation', fnName: 'createOrder', params: [], schema: undefined, bodyExample, ...x });
  const form = (api) => ({ ...defaultFormInput(), ...formFromApi(api) });
  const q = { purpose: 'query', fnName: 'getResult' };
  const row = (name, type, where, required = true) => ({ ...base.params[0], id: name, name, type, in: where, required, desc: '' });
  const E = (name, api, ...want) => {
    const errs = validateForm(form(api));
    if (want.length ? errs.length !== 1 || !want.every((w) => errs[0].includes(w)) : errs.length) fails.push(`입력칸 없음(${name}): ${errs.join(' / ') || '(오류 없음)'}`);
  };
  const items = '{"items":[{"productId":1,"count":2}]}';
  E('객체 목록', mk(items), 'items(객체 목록)', 'useCreateOrderMutation');
  E('깊은 중첩', mk('{"order":{"address":{"city":"a"}}}'), 'order(중첩 객체)', '1단계 훅');
  E('빈 배열', mk('{"ids":[]}'), 'ids(빈 배열)', '예시에 값을');
  E('본문 전체가 배열', mk('[{"productId":1}]'), '본문이 배열', '1단계 훅');
  E('빈 객체', mk('{}'), '1단계');
  E('보낼 값 없음', mk(''), '보낼 값', '1단계 훅');
  E('조회 · 객체 목록', mk(items, q), 'items(객체 목록)', 'useResult');
  E('조회 · 본문 전체가 배열', mk('[1]', q), '본문이 배열');
  E('조회 · 보낼 값 없음', mk('', q));
  E('객체 목록 + 글자', mk('{"memo":"a","items":[{"productId":1}]}'));
  E('객체 목록 + 경로', mk(items, { url: 'POST /api/v1/orders/{id}', params: [row('id', 'number', 'path')] }));
  const M = (name, cur, api, exp) => {
    const r = mergeFormApi(cur, api);
    const got = `${r.fields.map((f) => `${f.in}:${f.name}`).join()}|${r.fixed.map((x) => x.name).join()}`;
    if (got !== exp || r.api !== api) fails.push(`1단계 변경 맞추기(${name}): ${got} (기대 ${exp})`);
    return r;
  };
  const ab = mk('{"a":"x","b":1}');
  M('본문을 나중에 채움', form(mk('')), ab, 'body:a,body:b|');
  M('이미 빈 채로 저장된 입력', { ...form(mk('')), api: ab }, ab, 'body:a,body:b|');
  M('경로만 있다가 본문 추가', form(mk('', { params: [row('id', 'number', 'path')], url: 'POST /api/v1/orders/{id}' })), mk('{"a":"x"}', { params: [row('id', 'number', 'path')], url: 'POST /api/v1/orders/{id}' }), 'path:id,body:a|');
  M('필드가 없어짐', form(ab), mk('{"a":"x"}'), 'body:a|');
  M('빈 배열에 값을 채움', form(mk('{"ids":[]}')), mk('{"ids":[1]}'), 'body:ids|');
  M('글자가 객체 목록이 됨', form(mk('{"a":"x","items":"y"}')), mk('{"a":"x","items":[{"id":1}]}'), 'body:a|items');
  const cut = form(ab);
  cut.fields = cut.fields.filter((f) => f.name !== 'b').map((f) => ({ ...f, label: '다듬은 라벨' }));
  const r = M('사용자가 뺀 칸은 그대로', cut, mk('{"a":"x","b":1,"c":2}'), 'body:a,body:c|');
  if (r.fields[0].label !== '다듬은 라벨') fails.push('1단계 변경 맞추기: 다듬은 라벨이 사라짐');

  // 영어로만 적힌 설명 → 짧은 한국어 라벨 (모르는 낱말이 있으면 문서의 말 그대로)
  const L = (name, desc, exp, opts) => { const got = koLabel(name, desc, opts); if (got !== exp) fails.push(`한국어 라벨 ${name} ("${desc}"): ${got} (기대 ${exp})`); };
  L('select', 'Comma-separated fields to include (id is always included).', '가져올 항목 (쉼표 구분)');
  L('select', 'Selected option', null);
  L('fields', 'Fields', '가져올 항목');
  L('limit', 'Number of items', '가져올 개수');
  L('skip', 'Number of items to skip', '건너뛸 개수');
  L('sortBy', 'Field to sort by', '정렬 기준');
  L('order', 'Sort order', '정렬 방향', ['asc', 'desc']);
  L('order', 'Field to order by', '정렬 기준');
  L('order', 'The order', '주문');
  L('orderBy', 'x', '정렬 기준');
  L('minPrice', 'Minimum price', '최소 가격');
  L('price_to', 'Upper price', '최대 가격');
  L('createdFrom', 'From', '등록일 시작');
  L('updatedAt', 'Last update', '수정일');
  L('orderDate', 'Date', '주문일');
  L('orderId', 'Order id', '주문 ID');
  L('isActive', 'Active or not', '활성 여부');
  L('category.name', 'Name', '카테고리 이름');
  L('warpFactor', 'Warp factor', null);
  L('constructor', 'x', null);

  // 정렬 선택 상자가 맡는 이름 — 검색 조건 칸으로 그리지 않는다 (주문 번호 · 주문 상태는 조건)
  for (const [n, exp] of [...['sort', 'sortBy', 'sort_by', 'sortField', 'orderBy', 'order', 'sortOrder', 'sort_order', 'direction'].map((x) => [x, true]), ...['orderId', 'orderStatus', 'orderDate', 'sorted'].map((x) => [x, false])])
    if (isPagingParam(n) !== exp) fails.push(`정렬 이름 ${n}: ${!exp} (기대 ${exp})`);

  // 예전에 저장한 입력 — 영어 설명 라벨만 새것으로, 직접 고친 라벨 · 값은 그대로
  const D = { select: 'Comma-separated fields to include (id is always included).', delay: 'Artificial response delay in milliseconds (0–5000).', modifiedAfter: 'ISO 8601 date; return items updated after this time.', modifiedBefore: 'ISO 8601 date; return items updated before this time.' };
  const old = mk('', { ...q, method: 'GET', url: 'GET /products', params: Object.entries(D).map(([n, desc]) => ({ ...row(n, n === 'delay' ? 'number' : 'string', 'query'), required: false, desc })) });
  const field = (n, label) => ({ ...form(ab).fields[0], id: n, name: n, label, in: 'query', type: n === 'delay' ? 'number' : 'string', control: n === 'delay' ? 'number' : 'text', required: false, defaultValue: '', options: '', rules: {} });
  const legacy = { ...form(old), fields: Object.entries(D).map(([n, d]) => field(n, d)) };
  const show = (f) => f.fields.map((x) => `${x.name}=${x.label}/${x.control}`).join(' | ');
  const want = 'modifiedAfter=수정일 시작/date | modifiedBefore=수정일 끝/date';
  for (const [how, got] of [['불러오기', refreshFormLabels(legacy)], ['1단계 맞추기', mergeFormApi(legacy, { ...old, description: '바뀜' })], ['새로 가져오기', form(old)]])
    if (show(got) !== want) fails.push(`영어 설명 라벨(${how}): ${show(got)}`);
  // 이미 한국어 라벨로 바뀐 채 저장된 select 도 뺀다. 값을 넣었거나 라벨을 고쳤으면 그대로
  const ko = { ...legacy, fields: [field('select', '가져올 항목 (쉼표 구분)')] };
  if (refreshFormLabels(ko).fields.length) fails.push('응답 필드 고르기: 저장된 칸이 남음');
  for (const x of [{ label: '내 항목' }, { defaultValue: 'title' }]) if (refreshFormLabels({ ...ko, fields: [{ ...ko.fields[0], ...x }] }).fields.length !== 1) fails.push(`응답 필드 고르기: 고친 칸을 뺌 ${JSON.stringify(x)}`);
  for (const [n, desc, required, exp] of [['fields', '응답 필드 (쉼표 구분)', false, true], ['select', 'Selected option', false, false], ['select', '', false, false], ['fields', 'Fields to return', true, false], ['field', 'Column to match', false, false], ['fields', 'Fields to search in', false, false]])
    if (isFieldsParam({ name: n, type: 'string', desc, required }) !== exp) fails.push(`응답 필드 고르기 판단 ${n} "${desc}": 기대 ${exp}`);
  const mine = { ...legacy, fields: legacy.fields.map((f) => ({ ...f, label: `내 ${f.name}` })) };
  if (refreshFormLabels(mine) !== mine) fails.push('영어 설명 라벨: 직접 고친 라벨을 바꿈');
  const once = refreshFormLabels(legacy);
  if (refreshFormLabels(once) !== once) fails.push('영어 설명 라벨: 두 번째에도 바뀜');
}
fails.push(...rt.failures);
if (fails.length) {
  console.error(`   ✘ 상태 · 폼 실행 검사 ${rt.checks}개 중 ${fails.length}개 실패:`);
  for (const f of fails.slice(0, 40)) console.error(`     - ${f}`);
  if (fails.length > 40) console.error(`     ... 외 ${fails.length - 40}개`);
  process.exit(1);
}
console.log(`   ✔ 상태 · 폼 실행 검사 ${rt.checks}개 모두 통과 (검증 · 오류 문구 · 요청 값 변환 · URL 쿼리 · 서버 오류 · store)`);
