// 목 데이터 · 테스트(5단계) 생성기 검증
//   1) 예시 + 경우의 수 × 레벨(1~5) × 목 방식 × 테스트 도구 × 폴더 구조 → 1단계 코드와 함께 tsc
//   2) 생성된 설정 파일 그대로 Vitest · Jest 를 실제로 실행 (폴더 구조는 레벨 · 방식마다 돌아가며 하나)
//   3) 1단계 코드를 일부러 망가뜨리면 생성된 테스트가 실패하는지
//   4) 목 경로 · 순서 · 필수 값 검사 · 상황 스위치(지연 · 오류) · 입력 검증
//   node scripts/verify-mock.mjs [--print]   (npm run verify 가 함께 실행)
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '.verify-out', 'mock');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const print = process.argv.includes('--print');

await build({
  stdin: {
    contents: [
      "export { generateMock } from './features/mock-codegen/lib/generate';",
      "export { mockPath, planApi } from './features/mock-codegen/lib/plan';",
      "export { validateMock } from './features/mock-codegen/lib/validate';",
      "export { addDomainOf, freshenApis } from './features/mock-codegen/model/defaults';",
      "export { MOCK_SAMPLES } from './features/mock-codegen/model/samples';",
      "export { MOCK_LEVELS, MOCK_VARIANTS } from './features/mock-codegen/model/constants';",
      "export { generateApiStack } from './features/api-codegen/lib/generate';",
      "export { API_SAMPLES } from './features/api-codegen/model/samples';",
      "export { apiItemKey, defaultApiInput, defaultApiSettings, emptyParam } from './entities/api';",
      "export { STRUCTURES } from './shared/config/structure';",
      "export { relativeSpec, resolveSpec } from './shared/lib/modulePath';",
    ].join('\n'),
    resolveDir: join(root, 'src'),
    loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: join(out, 'gen.mjs'), jsx: 'automatic', logLevel: 'error', tsconfig: join(root, 'tsconfig.json'),
  external: ['react', 'react-dom'], loader: { '.css': 'empty', '.svg': 'dataurl' },
});
const m = await import(pathToFileURL(join(out, 'gen.mjs')).href);

const fails = [];
const has = (name, ok, detail = '') => ok || fails.push(`${name}${detail ? ` — ${detail}` : ''}`);
const write = (p, c) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, c);
};

/* ───────── 경우의 수 ───────── */
const P = (name, type, where, o = {}) => m.emptyParam({ name, type, in: where, required: true, ...o });
const api = (method, path, fnName, o = {}) => ({ ...m.defaultApiInput(), url: `${method} https://api.example.com/api/v1${path}`, method, purpose: method === 'GET' ? 'query' : 'mutation', domain: 'case', fnName, description: `${fnName} 설명`, ...o });
const json = (v) => ({ responseKind: 'json', responseExample: JSON.stringify(v) });
const VOID = { responseKind: 'void' };
const one = json({ id: 1, name: '키보드' });
const EDGE = [
  // 주소: 좁은 경로가 넓은 경로보다 먼저 · 다른 도메인 · 한 칸이 통째로 값이 아닌 경로 · 한글 경로
  api('GET', '/goods/{goodsId}', 'getGoods', { params: [P('goodsId', 'number', 'path')], ...one }),
  api('GET', '/goods/best', 'getBestGoods', json([{ id: 9 }])),
  api('GET', '/codes', 'getPlainCodes', { domain: 'code', ...json([{ code: 'A' }]) }),
  api('GET', '/admin/codes', 'getAdminCodes', { domain: 'admin', ...json([{ code: 'B', admin: true }]) }),
  api('GET', '/goods/{goodsId}.json', 'getGoodsFile', { params: [P('goodsId', 'number', 'path')], ...one }),
  api('GET', '/분류/{categoryName}', 'getByCategory', { params: [P('categoryName', 'string', 'path', { example: '무선 키보드' })], ...one }),
  // 응답 종류
  api('GET', '/text', 'getText', { responseKind: 'text', responseExample: "it's 글자" }),
  api('GET', '/file/{fileId}', 'getFile', { params: [P('fileId', 'number', 'path')], responseKind: 'blob' }),
  api('GET', '/ping', 'getPing', VOID),
  api('GET', '/count', 'getCount', json(3)),
  api('GET', '/exists', 'getExists', json(false)),
  api('GET', '/unknown', 'getUnknown', { responseKind: 'json', responseExample: '' }),
  api('GET', '/empty-list', 'getEmptyList', json([])),
  api('GET', '/odd-keys', 'getOddKeys', json({ 'content-type': "a'b", '2nd': null, nested: { list: [{ a: 1 }, { a: 2 }] }, line: 'a\nb' })),
  // 공통 래퍼
  api('GET', '/wrapped-list', 'getWrappedList', { unwrapKey: 'data', ...json({ data: [{ id: 1 }], message: '성공' }) }),
  api('DELETE', '/wrapped/{id}', 'deleteWrapped', { params: [P('id', 'string', 'path')], unwrapKey: 'data', ...json({ code: 0, data: true }) }),
  // 요청 값: 선택 · 배열 · 불리언 · enabled 조건 · 재시도
  api('GET', '/filter', 'getFiltered', { params: [P('keyword', 'string', 'query', { example: "a & b's" }), P('ids', 'number[]', 'query', { example: '3' }), P('tags', 'string[]', 'query', { required: false }), P('useYn', 'boolean', 'query'), P('page', 'number', 'query', { required: false })], ...json([]) }),
  api('GET', '/only-array', 'getOnlyArray', { params: [P('ids', 'number[]', 'query')], ...json([1, 2]) }),
  api('GET', '/gate', 'getGate', { enabledBy: 'isOpen', enabledByType: 'boolean', retry: '3', refetchInterval: '1000 * 30', gcTime: '1000 * 60', ...one }),
  api('GET', '/gate/{id}', 'getGateText', { params: [P('id', 'number', 'path')], enabledBy: 'token', keepPrevious: 'on', ...one }),
  api('GET', '/more', 'getMore', { params: [P('page', 'number', 'query', { required: false }), P('kind', 'string', 'query', { enum: ['NEW', 'OLD'] })], infinite: 'page', ...json({ totalCount: 1, items: [{ id: 1 }] }) }),
  api('GET', '/more-cursor', 'getMoreCursor', { params: [P('cursor', 'string', 'query', { required: false })], infinite: 'cursor', ...json({ items: [{ id: 1 }], nextCursor: null }) }),
  // 본문
  api('POST', '/search', 'searchGoods', { purpose: 'query', bodyExample: '{ "keyword": "키보드", "page": 1 }', ...json([]) }),
  api('POST', '/bulk', 'saveBulk', { bodyExample: '[{ "id": 1, "ok": true }]', ...VOID }),
  api('PUT', '/clash/{id}', 'putClash', { params: [P('id', 'number', 'path'), P('dryRun', 'boolean', 'query')], bodyExample: '{ "id": 2, "dryRun": false, "memo": null }', ...one }),
  api('PATCH', '/rows/{id}', 'patchRows', { params: [P('id', 'number', 'path'), P('stock', 'number', 'body'), P('memo', 'string', 'body', { required: false }), P('tags', 'string[]', 'body')], ...VOID }),
  api('POST', '/files', 'uploadFiles', { params: [P('main', 'File', 'body'), P('extra', 'File[]', 'body', { required: false }), P('order', 'number', 'body')], ...one }),
  // 필수 값이 없는 업로드 — L4+ 에서도 필수 값 검사가 본문을 읽지 않는다
  api('PUT', '/files/optional', 'replaceFiles', { params: [P('files', 'File[]', 'body', { required: false })], ...VOID }),
  api('POST', '/fire', 'fireNow', VOID),
  api('DELETE', '/goods/{goodsId}', 'deleteGoods', { params: [P('goodsId', 'number', 'path')], ...VOID }),
];
/** 이름 · 주소가 겹치지 않는 것만 */
const uniq = (list) => {
  const seen = new Set();
  return list.filter((a) => {
    const keys = [a.fnName, `${a.method} ${a.url.replace(/^[A-Z]+\s+/, '').replace(/^https?:\/\/[^/]+/, '').split('?')[0].replace(/\{[^}]+\}|:\w+/g, '{}')}`];
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  });
};
/** 래퍼 키가 data 가 아닌 API — 다른 예시와 함께 쌓고(키마다 공통 래퍼 타입이 따로), 혼자 쌓은 것도 본다 */
const OTHER_WRAP = [api('GET', '/wrapped', 'getWrapped', { unwrapKey: 'result', ...json({ 'result-code': 'OK', result: { id: 1 } }) })];
const samples = m.MOCK_SAMPLES.flatMap((s) => s.input().apis);
/** 도메인 수만 줄인다 (테스트 파일마다 jsdom 을 띄우는 시간) — API 는 그대로, 여러 도메인은 product · etc · case · code · admin 으로 본다 */
const KEEP = ['product', 'case', 'code', 'admin'];
const everything = uniq([...samples, ...m.API_SAMPLES.map((s) => s.input()), ...EDGE, ...OTHER_WRAP]).map((a) => (KEEP.includes(a.domain) ? a : { ...a, domain: 'etc' }));

/* ───────── 생성 ───────── */
const LEVELS = [1, 2, 3, 4, 5];
const WAYS = m.MOCK_VARIANTS.find((v) => v.key === 'mock').options.map((o) => o.value);
const RUNNERS = m.MOCK_VARIANTS.find((v) => v.key === 'runner').options.map((o) => o.value);
const CLIENT = (prefix) => `import ky from 'ky';\nconst client = ky.create({ prefixUrl: '${prefix}' });\nexport default function apiClient() {\n  return client;\n}\n`;

function make(apis, level, way, runner, structure, prefix = '/') {
  const settings = { ...m.defaultApiSettings(), structure, stripPrefix: prefix === '/' ? '' : prefix };
  const stack = m.generateApiStack(apis, settings, level);
  const mock = m.generateMock({ apis }, { withConfig: true }, level, { mock: way, runner }, structure);
  // 평면 구조의 '@' 는 루트를 가리킨다
  const client = { path: structure === 'flat' ? 'shared/api/index.ts' : 'src/shared/api/index.ts', code: CLIENT(prefix) };
  return { level, way, runner, structure, stack, mock, files: [...stack.files, ...mock.files, client] };
}
const put = (dir, files) => files.forEach((f) => write(join(dir, f.path), f.code));
const localize = (file, files) => {
  const exists = (p) => files.some((f) => f.path === p);
  return file.code.replace(/(from |import\()'(@\/[^']+)'/g, (mm, head, spec) => {
    const t = m.resolveSpec(file.path, spec, exists) ?? m.resolveSpec(file.path, spec.replace(/^@\//, './'), exists);
    const flat = exists(`${spec.slice(2)}/index.ts`) ? `${spec.slice(2)}/index.ts` : null;
    const to = t ?? flat;
    return to ? `${head}'${m.relativeSpec(file.path, to)}'` : mm;
  });
};

const all = [];
for (const level of LEVELS) for (const way of WAYS) for (const runner of RUNNERS) for (const s of m.STRUCTURES) all.push(make(everything, level, way, runner, s.id));
const solo = LEVELS.map((level) => ({ ...make(OTHER_WRAP, level, WAYS[level % 2], RUNNERS[level % 2], 'fsd'), tag: 'wrap-' }));
all.push(...solo);
const nameOf = (c) => `${c.tag ?? ''}L${c.level}-${c.way}-${c.runner}-${c.structure}`;
for (const c of all) {
  const dup = c.files.map((f) => f.path).find((p, i, l) => l.indexOf(p) !== i);
  has(`${nameOf(c)}: 파일 경로가 겹치지 않는다`, !dup, dup);
  put(join(out, 'types', nameOf(c)), c.files.filter((f) => /\.tsx?$/.test(f.path)).map((f) => ({ ...f, code: localize(f, c.files) })));
}
if (print) for (const f of make(samples.slice(0, 5), 4, 'msw', 'vitest', 'fsd').mock.files) console.log(`\n===== ${f.path}\n${f.code}`);

/* ───────── 4) 규칙 ───────── */
{
  has('경로: 값 한 칸', m.mockPath('/a/{id}/b') === '/a/:id/b');
  has('경로: 칸의 일부가 값이면 정규식', m.mockPath('/a/{id}:cancel') instanceof RegExp && m.mockPath('/a/{id}:cancel').test('/x/a/3:cancel') && !m.mockPath('/a/{id}:cancel').test('/a/3'));
  has('입력 검증: 고른 API 없음', m.validateMock({ apis: [] }).length === 1);
  has('입력 검증: 예시 · 경우의 수 통과', m.validateMock({ apis: everything }).length === 0, m.validateMock({ apis: everything }).join(' / '));
  has('입력 검증: 깨진 응답 예시', m.validateMock({ apis: [{ ...EDGE[0], responseExample: '{ a' }] }).length === 1);
  const twin = m.generateMock({ apis: [EDGE[0], { ...EDGE[0], fnName: 'getGoodsAgain' }] }, { withConfig: true }, 3, {});
  const need = m.planApi({ ...EDGE[0], method: 'PUT', url: 'PUT /x', purpose: 'mutation', params: [], bodyExample: '{ "a": 1 }' }, 4).required.body;
  has('예시만 있는 본문은 필수로 보지 않는다', need.length === 0, need.join());
  has('메서드 · 주소가 같은 API 는 하나만, 이유를 알린다', twin.warnings.some((w) => w.includes('getGoodsAgain')) && !twin.files.some((f) => f.code.includes('getGoodsAgain')));
  const off = m.generateMock({ apis: [EDGE[0]] }, { withConfig: false }, 3, {});
  has('설정 파일을 끄면 준비 파일 안내', !off.files.some((f) => /config/.test(f.path)) && off.warnings.some((w) => w.includes('setupTests')));
  const stack = [EDGE[0], EDGE[1], EDGE[2]];
  const picked = m.addDomainOf({ apis: [] }, m.apiItemKey(EDGE[1]), stack).apis.map((a) => a.fnName);
  has('다른 단계에서 온 API 는 같은 도메인을 함께 고른다', picked.join() === 'getGoods,getBestGoods', picked.join());
  has('1단계에서 고친 API 를 따라간다', m.freshenApis({ apis: [EDGE[0]] }, [{ ...EDGE[0], description: '새 설명' }]).apis[0].description === '새 설명');
  for (const c of all.filter((x) => !x.tag && x.structure === 'fsd' && x.runner === 'vitest')) {
    const code = c.mock.files.map((f) => f.code).join('\n');
    // 파일을 다 받기 전에 답하면 Node 24+ 에서만 AbortError — Node 22 로 돌리면 실행 검사가 잡지 못해 모양으로도 본다
    if (c.way === 'msw')
      for (const path of ['/files', '/files/optional', '/products/:productId/images']) {
        const at = code.indexOf(`'*/api/v1${path}', `);
        has(`${nameOf(c)}: ${path} 는 파일을 다 받은 뒤 답한다`, at > 0 && /arrayBuffer|checkRequired/.test(code.slice(at, code.indexOf('\n  // ', at) + 1 || undefined)));
      }
    has(`${nameOf(c)}: 훅 테스트는 L2 부터`, c.mock.files.some((f) => f.path.includes('.hooks.test')) === c.level >= 2);
    has(`${nameOf(c)}: fetch 대역은 msw 를 쓰지 않는다`, c.way === 'msw' || !/from 'msw|npm i[^\n]*msw/.test(code));
    has(`${nameOf(c)}: 순서 경고 없음`, !c.mock.warnings.some((w) => w.includes('순서')), c.mock.warnings.join(' / '));
  }
}

/* ───────── 실행할 묶음 ───────── */
const run = join(out, 'run');
/** 네 구조를 돌아가며 — 레벨마다 한 칸씩 밀어 구조가 한 도구에만 묶이지 않게 */
const picks = LEVELS.flatMap((level) => WAYS.flatMap((way) => RUNNERS.map((runner) => ({ level, way, runner })))).map((k, i) => all.find((x) => !x.tag && x.level === k.level && x.way === k.way && x.runner === k.runner && x.structure === m.STRUCTURES[(i + k.level) % m.STRUCTURES.length].id));
const good = [...picks, ...solo].map((c) => ({ name: nameOf(c), ...c }));
// apiClient 의 prefixUrl 에 들어 있는 앞부분을 뺀 프로젝트 (stripPrefix)
for (const runner of RUNNERS) good.push({ name: `prefix-${runner}`, ...make(samples, 3, 'msw', runner, 'fsd', '/api/v1') });

/** L4 필수 값 검사 · L5 상황 스위치 — 생성된 목 파일을 직접 부르는 점검 */
const EXTRA = (c) => `${c.runner === 'vitest' ? "import { expect, it } from 'vitest';\n" : ''}import { handlers } from './handlers';
import { lastRequest, mockError } from './server';
${c.level >= 5 ? "import { scenario } from './scenario';\n" : ''}
const URL_ = 'http://localhost/api/v1/filter';
it('목록이 비어 있지 않다', () => expect(handlers.length).toBeGreaterThan(20));
it('필수 값이 빠지면 400', async () => {
  const bad = await fetch(URL_ + '?keyword=a');
  expect(bad.status).toBe(400);
  expect((await bad.json()).message).toContain('ids, useYn');
  expect((await fetch(URL_ + '?keyword=a&ids=1&useYn=true')).status).toBe(200);
  expect((await fetch('http://localhost/api/v1/rows/1', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"stock":0}' })).status).toBe(400);
});
const sendFile = () => { const form = new FormData(); form.append('main', new File(['a'.repeat(300000)], 'big.png')); form.append('order', '1'); return fetch('http://localhost/api/v1/files', { method: 'POST', body: form }); };
it('오류로 답해도 보낸 파일을 확인할 수 있다', async () => { mockError('post', '/api/v1/files', 418); expect((await sendFile()).status).toBe(418); expect((await lastRequest())?.body).toEqual({ main: 'big.png', order: '1' }); });
it('목에 없는 주소는 실패한다', async () => { await expect(fetch('http://localhost/api/v1/nowhere')).rejects.toThrow(); });
it('바꾼 응답은 그 테스트에만', async () => { mockError('get', '/api/v1/count', 418); expect((await fetch('http://localhost/api/v1/count')).status).toBe(418); });
it('다음 테스트는 처음 상태', async () => { expect(await lastRequest()).toBeUndefined(); expect((await fetch('http://localhost/api/v1/count')).status).toBe(200); });
${c.level >= 5 ? `it('지연 · 오류 스위치', async () => {
  scenario.fail.getCount = 503;
  expect((await fetch('http://localhost/api/v1/count')).status).toBe(503);
  scenario.fail = { uploadFiles: 503 };
  expect((await sendFile()).status).toBe(503);
  expect((await lastRequest())?.body).toEqual({ main: 'big.png', order: '1' });
  scenario.fail = {}; scenario.delayMs = 120;
  const at = Date.now(); await fetch('http://localhost/api/v1/count');
  expect(Date.now() - at).toBeGreaterThanOrEqual(110);
});
it('스위치도 되돌아온다', () => expect(scenario).toEqual({ delayMs: 0, fail: {} }));
` : ''}`;
const hasExtra = (c) => c.level >= 4 && !c.tag && !c.name.startsWith('prefix');
for (const c of good) {
  put(join(run, c.name), c.files);
  if (hasExtra(c)) write(join(run, c.name, c.structure === 'flat' ? 'mocks' : 'src/mocks', 'extra.test.ts'), EXTRA(c));
}

/* 1단계 코드를 망가뜨린 묶음 — 테스트가 실패해야 한다 */
const BREAK = [
  ['메서드가 다름', 'api', (s) => s.replace(/\.put\(/, '.post(')],
  ['경로가 다름', 'api', (s) => s.replace(/products\/\$\{productId\}/, 'products/${productId + 1}')],
  ['쿼리가 빠짐', 'api', (s) => s.replace(/searchParams: \{[^}]*\}/, 'searchParams: {}')],
  ['본문이 빠짐', 'api', (s) => s.replace(/json: body/, 'json: {}')],
  ['래퍼를 벗기지 않음', 'api', (s) => s.replace(/return result\.data;/, 'return result as never;')],
  ['오류를 삼킴', 'api', (s) => s.replace(/= await apiClient\(\)\.get\(/, "= await apiClient().extend({ throwHttpErrors: false }).get(")],
  ['enabled 를 무시', 'queries', (s) => s.replace(/enabled: [^,]+,/g, 'enabled: true,')],
];
const broken = BREAK.map(([why, kind, change], i) => {
  const c = make(samples.slice(0, 5), 3, 'msw', 'vitest', 'fsd', '/');
  const f = c.files.find((x) => x.path.endsWith(`.${kind}.ts`));
  const code = change(f.code);
  has(`망가뜨리기: ${why} — 바꿀 자리가 있다`, code !== f.code);
  const name = `broken-${i}`;
  put(join(out, 'broken', name), c.files.map((x) => (x === f ? { ...x, code } : x)));
  return { name, why };
});

/* ───────── 1) tsc · 2) 실행 · 3) 망가뜨린 묶음 — 함께 돌린다 ───────── */
const node = (args, cwd, log) =>
  new Promise((done) => {
    let text = '';
    const p = spawn(process.execPath, args, { cwd, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', CI: '1' } });
    p.stdout.on('data', (d) => (text += d));
    p.stderr.on('data', (d) => (text += d));
    p.on('error', (e) => done({ code: 1, text: String(e) }));
    p.on('close', (code) => {
      if (log) writeFileSync(join(out, log), text);
      done({ code: code ?? 1, text });
    });
  });
const bin = (p) => join(root, 'node_modules', p);
const vitest = (dir, projects, json) => {
  write(join(dir, 'vitest.config.mjs'), `export default { test: { projects: ${JSON.stringify(projects.map((p) => `./${p}/vitest.config.ts`))}, pool: 'threads', maxWorkers: 10 } };\n`);
  return node([bin('vitest/vitest.mjs'), 'run', '--config', 'vitest.config.mjs', '--reporter=json', `--outputFile=${json}`], dir, `${json}.log`);
};
const PARTS = 4;
const dirs = all.map((c) => `types/${nameOf(c)}`);
for (let k = 0; k < PARTS; k++)
  write(
    join(out, `tsconfig.${k}.json`),
    JSON.stringify({
      compilerOptions: { target: 'ES2022', lib: ['ES2022', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true, noUnusedLocals: true, noUnusedParameters: true, noEmit: true, skipLibCheck: true, types: ['node', 'react', 'jest'], typeRoots: [join(root, 'node_modules/@types')] },
      include: dirs.filter((_, i) => i % PARTS === k).map((d) => `${d}/**/*`),
    }),
  );
const vNames = good.filter((c) => c.runner === 'vitest').map((c) => c.name);
const jNames = good.filter((c) => c.runner === 'jest').map((c) => c.name);
write(join(run, 'jest.config.cjs'), `module.exports = { projects: ${JSON.stringify(jNames.map((n) => `<rootDir>/${n}`))}, maxWorkers: 6 };\n`);
const [tsc, v, j, b] = await Promise.all([
  Promise.all(Array.from({ length: PARTS }, (_, k) => node([bin('typescript/bin/tsc'), '-p', `tsconfig.${k}.json`], out))),
  vitest(run, vNames, 'vitest.json'),
  node([bin('jest/bin/jest.js'), '--config', 'jest.config.cjs', '--json', '--outputFile=jest.json'], run, 'jest.json.log'),
  vitest(join(out, 'broken'), broken.map((x) => x.name), 'vitest.json'),
]);

const typeErrors = tsc.flatMap((r) => (r.code ? r.text.split('\n').filter((l) => l.includes('error TS')) : []));
has('생성 코드 타입 검사', tsc.every((r) => r.code === 0), `${typeErrors.length}건\n     ${typeErrors.slice(0, 12).join('\n     ')}`);

const read = (p, name, r) => {
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    has(`${name} 실행`, false, r.text.slice(-1500));
    return { testResults: [], numPassedTests: 0, numFailedTests: 0 };
  }
};
const unix = (p) => p.replace(/\\/g, '/');
/** 결과 → 묶음별 통과 · 실패. 테스트를 하나도 못 돌린 파일도 실패 */
const tally = (report, base) => {
  const by = {};
  for (const t of report.testResults) {
    const name = unix(relative(base, t.name)).split('/')[0];
    const g = (by[name] ??= { pass: 0, files: 0, bad: [] });
    g.files++;
    for (const a of t.assertionResults) a.status === 'passed' ? g.pass++ : g.bad.push(`${unix(relative(base, t.name))} › ${a.fullName}: ${(a.failureMessages?.[0] ?? '').split('\n')[0]}`);
    if (t.status !== 'passed' && !t.assertionResults.some((a) => a.status !== 'passed')) g.bad.push(`${unix(relative(base, t.name))}: ${(t.message ?? '').slice(0, 300)}`);
  }
  return by;
};
let passed = 0;
for (const [name, names, rep, r] of [['Vitest', vNames, 'vitest.json', v], ['Jest', jNames, 'jest.json', j]]) {
  const by = tally(read(join(run, rep), name, r), run);
  for (const n of names) {
    const c = good.find((x) => x.name === n);
    const want = c.mock.files.filter((f) => /\.test\.tsx?$/.test(f.path)).length + (hasExtra(c) ? 1 : 0);
    has(`${name} ${n}: 테스트 파일을 모두 실행`, by[n]?.files === want, `${by[n]?.files ?? 0} / ${want}`);
    has(`${name} ${n}: 테스트 통과`, !!by[n]?.pass && !by[n].bad.length, `실패 ${by[n]?.bad.length ?? 0}건\n     ${(by[n]?.bad ?? []).slice(0, 6).join('\n     ')}`);
    passed += by[n]?.pass ?? 0;
  }
  has(`${name}: 종료 코드`, r.code === 0);
}
const bb = tally(read(join(out, 'broken', 'vitest.json'), '망가뜨린 묶음', b), join(out, 'broken'));
for (const x of broken) has(`망가뜨리기: ${x.why} → 생성된 테스트가 잡아낸다`, !!bb[x.name]?.bad.length && !!bb[x.name].pass, `실패 ${bb[x.name]?.bad.length ?? 0} · 통과 ${bb[x.name]?.pass ?? 0}`);

console.log(`   · 목 데이터 · 테스트 (Node ${process.version}): API ${everything.length}개 × 레벨 × 목 방식 × 테스트 도구 × 폴더 구조 → ${all.length}개 조합 타입 검사, ${good.length}개 묶음 실제 실행 (테스트 ${passed}건 통과), 망가뜨린 코드 ${broken.length}가지`);
if (fails.length) {
  console.error(`   ✘ 목 데이터 · 테스트 검사 실패 ${fails.length}건\n   - ${fails.join('\n   - ')}`);
  process.exit(1);
}
console.log('   ✔ 목 데이터 · 테스트 생성 검사 통과');
