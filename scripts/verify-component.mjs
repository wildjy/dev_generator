// UI 컴포넌트(3단계) 생성기 검증: 예시 · 1단계 예시 · Swagger 예시 문서의 조회 API × 레벨(1~5) × UI 키트 × 목록 모양 × 폴더 구조
//   0) 화면 분석(analyzeScreen) 기대값 — 화면 종류 · 페이지 넘김 · 행 key · 이어지는 상세 · 열 역할 · 보임
//   1) 1단계 생성 코드와 함께 실제 라이브러리 · sharedUI 타입으로 tsc — FSD 는 키트 · 모양 전부, 나머지 구조는 레벨마다 하나씩
//      FSD 는 생성 코드의 계층 규칙도 (widgets 가 features · app 을 가져오지 않음, 다른 슬라이스는 공개 API 로만, 화면 슬라이스 index.ts)
//   2) L4 뷰모델 실행 — 빈 값 · 0 · 모르는 코드 (실제 함수를 불러 결과 확인)
//   node scripts/verify-component.mjs [--print]   (npm run verify 가 함께 실행)
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out', 'component');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const print = process.argv.includes('--print');

await build({
  stdin: {
    contents: [
      "export { generateComponent } from './features/component-codegen/lib/generate';",
      "export { validateComponent } from './features/component-codegen/lib/validate';",
      "export { COMPONENT_SAMPLES, COMPONENT_SAMPLE_APIS } from './features/component-codegen/model/samples';",
      "export { componentFromApi, defaultComponentInput, defaultComponentSettings } from './features/component-codegen/model/defaults';",
      "export { analyzeScreen } from './entities/api';",
      "export { API_SAMPLES } from './features/api-codegen/model/samples';",
      "export { generateApiStack } from './features/api-codegen/lib/generate';",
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
const m = await import(pathToFileURL(join(out, 'gen.mjs')).href);
const { generateComponent, validateComponent, COMPONENT_SAMPLES, COMPONENT_SAMPLE_APIS, componentFromApi, defaultComponentInput, defaultComponentSettings, analyzeScreen, API_SAMPLES, generateApiStack, readOpenApi, toApiInput, uniqueFnNames, resolveSpec, relativeSpec, STRUCTURES } = m;

const apiSettings = {
  apiClientImport: "import apiClient from '@/shared/api';",
  apiClientCall: 'apiClient()',
  typesImportPath: '../model/{domain}.types',
  apiImportPath: '../api',
  stripPrefix: '/api/v1',
};
const settings = defaultComponentSettings();
const write = (p, c) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, c);
};
/** 케이스 안 파일을 가리키는 '@/…' 별칭은 상대경로로 (verify-form 과 같음 — '@/shared/api' · sharedUI 는 tsconfig paths) */
const localize = (file, files) => {
  const has = (p) => files.some((f) => f.path === p);
  return file.code.replace(/from '(@\/[^']+)'/g, (mm, spec) => {
    const t = resolveSpec(file.path, spec, has);
    return t ? `from '${relativeSpec(file.path, t)}'` : mm;
  });
};
const fails = [];

/* ───────── 입력: 3단계 예시 + 1단계 예시의 조회 API + Swagger 예시 문서 ───────── */
const inputs = COMPONENT_SAMPLES.map((s) => ({ name: s.name, input: s.input(), stack: null }));
{
  const all = API_SAMPLES.map((s) => s.input());
  for (const s of API_SAMPLES) {
    const api = s.input();
    if (api.purpose !== 'query' || analyzeScreen(api).kind === 'none') continue;
    inputs.push({ name: `1단계 │ ${s.name}`, input: { ...defaultComponentInput(), ...componentFromApi(api, all) }, stack: all.filter((a) => a.purpose === 'query') });
  }
  const doc = readOpenApi(JSON.parse(readFileSync(join(root, 'scripts/fixtures/openapi-sample.json'), 'utf8')));
  const conv = doc.ops.map((op) => toApiInput(doc, op, undefined, { unwrapKey: 'data' }));
  uniqueFnNames(conv.map((c) => c.input));
  const apis = conv.map((c) => ({ ...c.input, url: c.input.url.replace(doc.commonPrefix, '/api/v1') }));
  const list = apis.find((i) => i.method === 'GET' && /\/products(\?|$)/.test(i.url));
  const detail = apis.find((i) => i.method === 'GET' && /\/products\/\{productId\}$/.test(i.url));
  if (!list || !detail) throw new Error('예시 문서에서 상품 목록 · 상세를 찾지 못했습니다.');
  const st = [list, detail];
  inputs.push({ name: 'Swagger │ 상품 목록', input: { ...defaultComponentInput(), ...componentFromApi(list, st) }, stack: st });
  inputs.push({ name: 'Swagger │ 상품 상세', input: { ...defaultComponentInput(), ...componentFromApi(detail, st) }, stack: st });
}
for (const it of inputs) {
  const errs = validateComponent(it.input);
  if (errs.length) fails.push(`${it.name}: 입력 검증 실패 — ${errs.join(' / ')}`);
}

/* ───────── 0) 화면 분석 기대값 ───────── */
{
  const A = COMPONENT_SAMPLE_APIS;
  const col = (a, key) => a.columns.find((c) => c.key === key);
  const expect = (name, ok, got) => ok || fails.push(`분석 │ ${name} — ${got}`);
  const o = analyzeScreen(A.getOrders, [A.getOrders]);
  expect('주문 목록: 목록 · 페이지 번호(totalPages)', o.kind === 'list' && o.paging === 'pages' && o.totalPagesKey === 'totalPages' && o.pageParam?.name === 'page', `${o.kind} / ${o.paging}`);
  expect('주문 목록: status = 상태 · 선택지 4 · 색', col(o, 'status')?.role === 'status' && col(o, 'status').options.map((x) => x.tone).join() === 'amber,blue,blue,red', JSON.stringify(col(o, 'status')));
  expect('주문 목록: orderId 는 글자 식별자라 보임', col(o, 'orderId')?.role === 'id' && col(o, 'orderId').show, JSON.stringify(col(o, 'orderId')));
  expect('주문 목록: orderedAt 날짜 · ordererEmail 메일 · memo 긴 글(숨김)', col(o, 'orderedAt')?.role === 'date' && col(o, 'ordererEmail')?.role === 'email' && col(o, 'memo')?.role === 'longText' && !col(o, 'memo').show, o.columns.map((c) => `${c.key}:${c.role}`).join(' '));
  expect('주문 목록: 검색 후보 keyword → search', o.search.some((s) => s.name === 'keyword' && s.control === 'search') && !o.search.some((s) => s.name === 'page' || s.name === 'size'), JSON.stringify(o.search));
  const p = analyzeScreen(A.getProducts, [A.getProducts, A.getProduct]);
  expect('상품 목록: 개수 ÷ 크기 페이지', p.paging === 'pages' && p.sizeParam?.name === 'size' && p.totalKey === 'totalCount', `${p.paging} ${p.sizeParam?.name}`);
  expect('상품 목록: 숫자 id 숨김 · 썸네일 이미지 · category.name 보임 · category 묶음 숨김', !col(p, 'id').show && col(p, 'thumbnailUrl')?.role === 'image' && col(p, 'category.name')?.show && !col(p, 'category')?.show, p.columns.map((c) => `${c.show ? '' : '-'}${c.key}:${c.role}`).join(' '));
  expect('상품 목록: 상세 getProduct 로 id', p.detail?.fnName === 'getProduct' && p.detail.field === 'id', JSON.stringify(p.detail));
  expect('상품 목록: 열 순서 이미지 → 제목', p.columns.filter((c) => c.show).map((c) => c.key).slice(0, 2).join() === 'thumbnailUrl,name', p.columns.map((c) => c.key).join());
  const d = analyzeScreen(A.getProduct, [A.getProducts, A.getProduct]);
  expect('상품 상세: 상세 · 응답 순서 · 묶음 · 하위 목록', d.kind === 'detail' && d.columns[0].key === 'id' && col(d, 'category')?.role === 'object' && col(d, 'options')?.role === 'list' && col(d, 'homepage')?.role === 'link', d.columns.map((c) => `${c.key}:${c.role}`).join(' '));
  const all = API_SAMPLES.map((s) => s.input());
  const byName = (re) => all.find((a) => re.test(a.fnName));
  const dep = analyzeScreen(all.find((a, i) => /종속 조회/.test(API_SAMPLES[i].name)), all);
  expect('종속 조회: 다른 도메인의 상세와 잇지 않음', !dep.detail || dep.detail.field !== 'productId', JSON.stringify(dep.detail));
  const mut = analyzeScreen(byName(/^create|^update|^delete|^login/));
  expect('변경 API: 그리지 않음 (3-B 안내)', mut.kind === 'none' && /3-B/.test(mut.why[0]), mut.why.join());
}

/* ───────── 1) 생성 → tsc ───────── */
write(join(out, 'cases/shared/api/index.ts'), "import ky, { type KyInstance } from 'ky';\nexport default function apiClient(): KyInstance {\n  return ky.create({ prefixUrl: '/' });\n}\n");
const KITS = ['sharedui', 'tailwind'];
const SHAPES = ['table', 'cards'];
/** FSD: widgets/{화면} 은 features · app · 다른 widgets 를 가져오지 않고, entities 는 공개 API 로만, index.ts 가 있음 */
const fsdFails = (files, name) => {
  const o = [];
  for (const f of files) {
    const mm = /^src\/widgets\/([^/]+)\//.exec(f.path);
    if (!mm) continue;
    for (const [, spec] of f.code.matchAll(/from '([^']+)'/g)) {
      if (/^@\/(app|features|pages)/.test(spec)) o.push(`${name} · ${f.path}: widgets 가 위 · 같은 계층을 가져옴 (${spec})`);
      if (/^@\/(entities|widgets)\/[^/]+\//.test(spec)) o.push(`${name} · ${f.path}: 공개 API 를 거치지 않고 가져옴 (${spec})`);
    }
    if (!files.some((x) => x.path === `src/widgets/${mm[1]}/index.ts`)) o.push(`${name}: 화면 슬라이스 공개 API src/widgets/${mm[1]}/index.ts 가 없음`);
  }
  return o;
};
const cases = [];
let n = 0;
for (const rule of STRUCTURES) {
  const st = { ...apiSettings, structure: rule.id };
  for (const it of inputs) {
    const detail = analyzeScreen(it.input.api).kind === 'detail';
    // 1단계: 이 API (+ 이어지는 상세 API — 행 누르기 타입 확인용)
    const apis = [it.input.api, ...((it.stack ?? []).filter((a) => it.input.detail && a.fnName === it.input.detail.fnName && a !== it.input.api))];
    for (const level of [1, 2, 3, 4, 5]) {
      const api = generateApiStack(apis, st, level);
      const combos = rule.id === 'fsd' ? KITS.flatMap((kit) => (detail ? ['table'] : SHAPES).map((shape) => ({ kit, shape }))) : [{ kit: KITS[level % 2], shape: detail ? 'table' : SHAPES[(level >> 1) % 2] }];
      for (const v of combos) {
        const dir = join(out, 'cases', `k${String(n++).padStart(4, '0')}`);
        const res = generateComponent(it.input, settings, level, v, rule.id);
        const name = `${rule.id} │ ${it.name} / L${level} / ${v.kit}${detail ? '' : ` / ${v.shape}`}`;
        if (!res.files.length) fails.push(`${name}: 파일이 없음 — ${res.warnings.join(' / ')}`);
        if (res.warnings.length) fails.push(`${name}: 경고 — ${res.warnings.join(' / ')}`);
        const paths = new Set(api.files.map((f) => f.path));
        for (const f of res.files) if (paths.has(f.path)) fails.push(`${name}: 1단계 파일과 경로가 겹침 — ${f.path}`);
        if (rule.id === 'fsd') fails.push(...fsdFails(res.files, name));
        const all = [...api.files, ...res.files];
        for (const f of all) write(join(dir, f.path), localize(f, all));
        if (print) for (const f of res.files) console.log(`\n===== ${name} / ${f.path} =====\n${f.code}`);
        cases.push({ name, dir, level, kit: v.kit, structure: rule.id, input: it, files: res.files });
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
        paths: {
          '@/shared/api': ['cases/shared/api/index.ts'],
          '@/shared/ui/sharedUI/*': [join(root, 'src/shared/ui/sharedUI/*')],
          'next/link': [join(root, 'src/shared/lib/next-link.tsx')],
        },
      },
      include: ['cases/**/*'],
    },
    null,
    2,
  ),
);
console.log(`   · UI 컴포넌트: 입력 ${inputs.length}개 × 레벨 · UI 키트 · 목록 모양 × 폴더 구조 ${STRUCTURES.length}가지 → ${cases.length}개 조합`);
try {
  execSync(`node "${join(root, 'node_modules/typescript/bin/tsc')}" -p "${join(out, 'tsconfig.json')}"`, { stdio: 'inherit' });
  console.log('   ✔ UI 컴포넌트 생성 코드가 모두 타입 검사를 통과했습니다 (1단계 코드 · React Query · sharedUI 타입).');
} catch {
  console.error(`   ✘ UI 컴포넌트 생성 코드에 타입 오류가 있습니다. 케이스 목록: ${join(out, 'index.txt')}`);
  process.exit(1);
}

/* ───────── 2) L4 뷰모델 실행 ───────── */
let checks = 0;
{
  const pick = (re, kit = 'sharedui') => cases.find((c) => c.structure === 'fsd' && c.level === 4 && c.kit === kit && re.test(c.name));
  const load = async (c) => {
    const f = c.files.find((x) => x.path.endsWith('.view.ts'));
    const outfile = join(out, 'run', `${c.dir.split(/[\\/]/).pop()}.mjs`);
    await build({ entryPoints: [join(c.dir, f.path)], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error' });
    return import(pathToFileURL(outfile).href);
  };
  const eq = (name, got, want) => {
    checks++;
    if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(`뷰모델 │ ${name}: ${JSON.stringify(got)} (기대 ${JSON.stringify(want)})`);
  };
  const oc = pick(/주문 목록 \(Swagger/);
  const om = await load(oc);
  const row = { orderId: 'O-1', status: 'PAID', ordererName: '홍길동', ordererEmail: null, totalPrice: 0, itemCount: 1234, orderedAt: '2026-12-14T10:05:00', memo: null };
  const v1 = om.toOrderListRowView(row);
  eq('금액 0 → "0" (빈 값으로 보지 않음)', v1.totalPrice, '0');
  eq('숫자 천 단위 쉼표', v1.itemCount, '1,234');
  eq('날짜 + 시각', v1.orderedAt, '2026-12-14 10:05');
  eq('알려진 코드 → 라벨 · 색', v1.status, { label: 'PAID', tone: 'blue' });
  eq('null 메일 → null (화면은 -)', v1.ordererEmail, null);
  eq('모르는 코드 → 값 그대로 · 회색', om.toOrderListRowView({ ...row, status: 'REFUNDED' }).status, { label: 'REFUNDED', tone: 'gray' });
  eq('날짜가 아닌 글자 → 그대로', om.toOrderListRowView({ ...row, orderedAt: '미정' }).orderedAt, '미정');
  eq('빈 날짜 → -', om.toOrderListRowView({ ...row, orderedAt: '' }).orderedAt, '-');
  const pc = pick(/상품 목록 \(예시/);
  const pm = await load(pc);
  const pv = pm.toProductListRowView({ id: 1, name: 'A', thumbnailUrl: null, price: 1000, soldOut: true, category: { id: 3, name: '주변기기' }, tags: [] });
  eq('품절 → 예', pv.soldOut, '예');
  eq('중첩 이름', pv.categoryName, '주변기기');
  eq('빈 썸네일 → null', pv.thumbnailUrl, null);
}

if (fails.length) {
  console.error(`   ✘ UI 컴포넌트 검사 ${fails.length}개 실패:`);
  for (const f of fails.slice(0, 40)) console.error(`     - ${f}`);
  process.exit(1);
}
console.log(`   ✔ UI 컴포넌트 화면 분석 · 계층 규칙 · 뷰모델 실행 검사 ${checks}개 통과 (빈 값 · 0 · 모르는 코드 · 날짜 표기).`);
