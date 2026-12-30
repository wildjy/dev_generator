/** 목 데이터 · 요청 처리 · 테스트 코드 생성 */
import { apiItemKey } from '@/entities/api';
import { DEFAULT_STRUCTURE, pathOf, type StructureId, structureOf, testPathOf } from '@/shared/config/structure';
import type { GenerateResult, Level, OutputFile, Variants } from '@/shared/lib/generator';
import { directSpec, importSpec } from '@/shared/lib/modulePath';
import type { MockInput, MockSettings, MockWay, Runner } from '../model/types';
import { BROWSER_FILE, checkFile, configFiles, RECEIVE, REQUEST_FILE, ROUTE_FILE, SCENARIO_FILE, serverFile, setupFile, wrapperFile } from './common';
import { inOrder, orderDomains, type Plan, planApi } from './plan';
import { oneLine, printArgs, printValue, quote } from './print';

interface Ctx {
  level: Level;
  way: MockWay;
  runner: Runner;
  rule: ReturnType<typeof structureOf>;
  warnings: string[];
}

const file = (path: string, code: string): OutputFile => ({ label: path.split('/').pop()!, path, code: `${code.trimEnd()}\n` });
const pathLit = (p: Plan['path'], star = false) => (typeof p === 'string' ? quote(`${star ? '*' : ''}${p}`) : String(p));

/** 파일 자리 */
const mocks = (c: Ctx, name: string) => `${c.rule.mocks}/${name}`;
const dataPath = (c: Ctx, d: string) => (c.level === 1 ? mocks(c, `${d}.mock.ts`) : mocks(c, `${d}/${d}.data.ts`));
const handlersPath = (c: Ctx, d: string) => (c.level === 1 ? dataPath(c, d) : mocks(c, `${d}/${d}.handlers.ts`));
const apiPath = (c: Ctx, d: string) => pathOf(c.rule, 'api', { d })!;

/** 이름마다 가져올 곳을 모아 import 줄로 */
class Imports {
  private map = new Map<string, Set<string>>();
  add(from: string, ...names: string[]) {
    if (!this.map.has(from)) this.map.set(from, new Set());
    names.forEach((n) => this.map.get(from)!.add(n));
  }
  lines(typeOnly = false) {
    return [...this.map].map(([from, names]) => `import ${typeOnly ? 'type ' : ''}{ ${[...names].sort().join(', ')} } from ${quote(from)};`);
  }
}

/* ───────────── 목 데이터 ───────────── */

/** 응답 타입은 요청 함수에서 얻는다 — 1단계가 타입 이름을 바꿔도 따라간다 */
const typeOf = (p: Plan) => `Awaited<ReturnType<typeof ${p.call}>>`;
const usesFactory = (c: Ctx, p: Plan) => c.level >= 3 && p.isObject;

function dataBlocks(c: Ctx, plans: Plan[], path: string): { imports: string[]; body: string[] } {
  const types = new Imports();
  const body = plans.flatMap((p) => {
    if (p.data === undefined) return [];
    const typed = p.spec.respKind === 'json' && p.spec.respExpr !== 'unknown';
    if (typed) types.add(importSpec(c.rule, path, apiPath(c, p.spec.domain)), p.call.split('.')[0]);
    const decl = `/** ${oneLine(p.title)} 응답${p.wrap ? ` — 래퍼의 ${p.wrap.key}` : ''} */\nexport const ${p.dataName}${typed ? `: ${typeOf(p)}` : ''} = ${printValue(p.data)};`;
    if (!usesFactory(c, p)) return [decl];
    return [`${decl}\n/** 일부 값만 바꾼 응답 — ${p.makeName}({ … }) */\nexport const ${p.makeName} = (overrides: Partial<typeof ${p.dataName}> = {}): typeof ${p.dataName} => ({ ...${p.dataName}, ...overrides });`];
  });
  return { imports: types.lines(true), body };
}

/* ───────────── 요청 처리 ───────────── */

function replyExpr(c: Ctx, p: Plan): string {
  const Res = c.way === 'msw' ? 'HttpResponse' : 'Response';
  if (p.spec.respKind === 'void') return `new ${Res}(null, { status: 204 })`;
  if (p.spec.respKind === 'text') return `new ${Res}(${p.dataName}, { headers: { 'Content-Type': 'text/plain' } })`;
  if (p.spec.respKind === 'blob') return `new ${Res}(${p.dataName}, { headers: { 'Content-Type': 'application/octet-stream' } })`;
  return `${Res}.json(${p.wrap ? printWrap(p) : p.dataName})`;
}
const printWrap = (p: Plan) => {
  const rest = Object.keys(p.wrap!.rest).length ? `${printValue(p.wrap!.rest).replace(/^\{\s*/, '').replace(/,?\s*\}$/, '')}, ` : '';
  const key = printValue({ [p.wrap!.key]: 0 }).replace(/^\{ (.*): 0 \}$/, '$1');
  return `{ ${rest}${key}: ${p.dataName} }`;
};

function handlerLines(c: Ctx, p: Plan): string[] {
  const { query, body } = p.required;
  const check = c.level >= 4 && query.length + body.length > 0;
  const reply = replyExpr(c, p);
  const need = printValue({ ...(query.length ? { query } : {}), ...(body.length ? { body } : {}) });
  const checked = `(await checkRequired(request, ${need})) ?? ${reply}`;
  const run = c.level >= 5 ? `play(${quote(p.spec.fnName)}, ${check ? 'async ' : ''}() => ${check ? checked : reply})` : check ? checked : reply;
  // 파일은 다 받은 뒤 답한다 — MSW 는 진짜 연결처럼 움직여, 먼저 답하면 Node 24+ 의 fetch 가 남은 본문을 끊는다 (AbortError)
  // L4 의 필수 값 검사는 본문을 먼저 읽는다. L5 는 오류 스위치가 검사보다 먼저 답할 수 있어 늘 받는다
  const receive = c.way === 'msw' && p.hasFile && (!check || c.level >= 5);
  const fn = receive ? `async ({ request }) => {\n    ${RECEIVE}\n    return ${run};\n  }` : `${check && c.level < 5 ? 'async ' : ''}(${check ? '{ request }' : ''}) => ${run}`;
  return [
    `  // ${oneLine(p.title)}${receive ? ' — 파일을 다 받은 뒤 답한다' : ''}`,
    c.way === 'msw' ? `  http.${p.spec.method.toLowerCase()}(${pathLit(p.path, true)}, ${fn}),` : `  { method: ${quote(p.spec.method)}, path: ${pathLit(p.path)}, reply: ${fn} },`,
  ];
}

const handlersName = (d: string) => `${d}Handlers`;

function domainFiles(c: Ctx, d: string, plans: Plan[]): OutputFile[] {
  const dPath = dataPath(c, d);
  const hPath = handlersPath(c, d);
  const data = dataBlocks(c, plans, dPath);
  const list = [`export const ${handlersName(d)}${c.way === 'fetch' ? ': MockRoute[]' : ''} = [`, ...inOrder(plans).flatMap((p) => handlerLines(c, p)), '];'].join('\n');
  const imports = [
    ...(c.way === 'msw' ? ["import { http, HttpResponse } from 'msw';"] : []),
    ...(list.includes('checkRequired(') ? [`import { checkRequired } from ${quote(directSpec(hPath, mocks(c, 'check.ts')))};`] : []),
    ...(c.way === 'fetch' ? [`import type { MockRoute } from ${quote(directSpec(hPath, mocks(c, 'route.ts')))};`] : []),
    ...(c.level >= 5 ? [`import { play } from ${quote(directSpec(hPath, mocks(c, 'scenario.ts')))};`] : []),
  ];
  // HttpResponse 를 쓰지 않는 일은 없다 (모든 요청 처리가 응답을 만든다)
  if (c.level === 1) return [file(dPath, [[...imports, ...data.imports].join('\n'), ...data.body, list].filter(Boolean).join('\n\n'))];
  const names = plans.filter((p) => p.data !== undefined).map((p) => p.dataName);
  if (names.length) imports.push(`import { ${names.sort().join(', ')} } from ${quote(directSpec(hPath, dPath))};`);
  return [...(names.length ? [file(dPath, [data.imports.join('\n'), ...data.body].filter(Boolean).join('\n\n'))] : []), file(hPath, `${imports.join('\n')}\n\n${list}`)];
}

/* ───────────── 테스트 ───────────── */

const vitestImport = (c: Ctx) => (c.runner === 'vitest' ? ["import { describe, expect, it } from 'vitest';"] : []);
const errorLine = (p: Plan) => `    mockError(${quote(p.spec.method.toLowerCase())}, ${pathLit(p.path)});`;

/** 보낸 요청 비교 */
function sentLines(p: Plan): string[] {
  const out = ['    const sent = await lastRequest();', `    expect(sent?.method).toBe(${quote(p.spec.method)});`, `    expect(sent?.path).toContain(${quote(p.sentPath)});`];
  if (Object.keys(p.sentQuery).length) out.push(`    expect(sent?.query).toEqual(${printValue(p.sentQuery, '    ')});`);
  if (p.sentBody !== undefined) out.push(`    expect(sent?.body).toEqual(${printValue(p.sentBody, '    ')});`);
  return out;
}

/** 돌려받은 값 비교 */
function resultLines(p: Plan, expr: string, inHook = false): string[] {
  if (p.spec.respKind === 'void') return p.spec.isMutation ? [] : [`    expect(${expr}).toBeNull();`];
  if (p.spec.respKind === 'blob') return inHook ? [`    expect(${expr}?.size).toBeGreaterThan(0);`] : [`    expect(await ${expr}.text()).toBe(${p.dataName});`];
  return [`    expect(${expr}).toEqual(${p.dataName});`];
}

function apiTest(c: Ctx, d: string, plans: Plan[]): OutputFile {
  const path = testPathOf(c.rule, 'api', d);
  const api = new Imports();
  plans.forEach((p) => api.add(importSpec(c.rule, path, apiPath(c, d)), p.call.split('.')[0]));
  const data = plans.filter((p) => p.data !== undefined).map((p) => p.dataName).sort();
  const blocks = plans.map((p) => {
    const call = `${p.call}(${printArgs(p.callArgs, '    ')})`;
    const quiet = p.spec.respKind === 'void' && p.spec.isMutation;
    return [
      `describe(${quote(p.title)}, () => {`,
      `  it('${quiet ? '정해진 요청을 보낸다' : '정해진 요청을 보내고 응답을 돌려준다'}', async () => {`,
      quiet ? `    await ${call};` : `    const result = await ${call};`,
      ...(quiet ? [] : resultLines(p, 'result')),
      ...sentLines(p),
      '  });',
      '',
      "  it('서버가 오류로 답하면 실패한다', async () => {",
      errorLine(p),
      `    await expect(${call}).rejects.toThrow();`,
      '  });',
      '});',
    ].join('\n');
  });
  // 파일 전송까지 그대로 보내도록 Node 환경에서 (jsdom 의 File 은 도구에 따라 보내지 못한다)
  const imports = [...vitestImport(c), ...api.lines(), ...(data.length ? [`import { ${data.join(', ')} } from ${quote(directSpec(path, dataPath(c, d)))};`] : []), `import { lastRequest, mockError } from ${quote(directSpec(path, mocks(c, 'server.ts')))};`];
  return file(path, [`/** @${c.runner}-environment node */`, imports.join('\n'), '', blocks.join('\n\n')].join('\n'));
}

function hookTest(c: Ctx, d: string, plans: Plan[]): OutputFile | null {
  const path = testPathOf(c.rule, 'hooks', d);
  const hooks = new Imports();
  const used = new Set<string>();
  const from = (p: Plan) => importSpec(c.rule, path, pathOf(c.rule, p.spec.isMutation ? 'mutations' : 'queries', { d })!);
  const render = (name: string, args: unknown[], res = 'result') => `    const { ${res} } = renderHook(() => ${name}(${printArgs(args, '    ')}), { wrapper: createWrapper() });`;
  const wait = (state: string) => `    await waitFor(() => expect(result.current.${state}).toBe(true));`;
  const blocks = plans.flatMap((p) => {
    // Vitest 의 jsdom 환경은 파일이 든 FormData 를 보내지 못한다 — 요청 함수 테스트가 확인한다
    if (c.runner === 'vitest' && p.hasFile) {
      c.warnings.push(`[${p.spec.fnName}] 파일을 보내는 훅은 Vitest 의 jsdom 환경에서 시험할 수 없어 뺐습니다 — 보낸 파일은 API 함수 테스트가 확인합니다.`);
      return [];
    }
    const h = p.hook!;
    hooks.add(from(p), h.name);
    const its: string[][] = [];
    const run = p.spec.isMutation ? [`    act(() => result.current.mutate(${printArgs(p.vars, '    ')}));`] : [];
    if (run.length) used.add('act');
    const compare = resultLines(p, 'result.current.data', true);
    if (compare.some((l) => l.includes(p.dataName))) used.add(p.dataName);
    its.push([p.spec.isMutation ? 'mutate 하면 정해진 요청을 보낸다' : '조회한 값을 돌려준다', render(h.name, h.args), ...run, wait('isSuccess'), ...compare, ...(p.spec.isMutation ? sentLines(p) : [])]);
    const closed = (name: string, args: unknown[] | null, label: string) => {
      if (args) its.push([label, render(name, args), "    expect(result.current.fetchStatus).toBe('idle');", '    expect(await lastRequest()).toBeUndefined();']);
    };
    closed(h.name, h.closed, '필요한 값이 없으면 요청하지 않는다 (enabled)');
    if (c.level >= 3) its.push(['서버가 오류로 답하면 isError 가 된다', errorLine(p), render(h.name, h.args), ...run, wait('isError')]);
    if (h.infinite) {
      hooks.add(from(p), h.infinite.name);
      its.push(['무한 스크롤 — 첫 페이지를 조회한다', render(h.infinite.name, h.infinite.args), wait('isSuccess'), ...(p.data === undefined ? [] : [`    expect(result.current.data?.pages[0]).toEqual(${p.dataName});`])]);
      if (p.data !== undefined) used.add(p.dataName);
      closed(h.infinite.name, h.infinite.closed, '무한 스크롤 — 필요한 값이 없으면 요청하지 않는다');
    }
    return [[`describe(${quote(`${h.name} — ${p.title}`)}, () => {`, its.map(([label, ...body]) => [`  it(${quote(label)}, async () => {`, ...body, '  });'].join('\n')).join('\n\n'), '});'].join('\n')];
  });
  if (!blocks.length) return null;
  const all = blocks.join('\n\n');
  const data = plans.map((p) => p.dataName).filter((n) => used.has(n)).sort();
  const server = ['lastRequest', 'mockError'].filter((n) => all.includes(`${n}(`));
  const imports = [
    `import { ${used.has('act') ? 'act, ' : ''}renderHook, waitFor } from '@testing-library/react';`,
    ...vitestImport(c),
    ...hooks.lines(),
    ...(data.length ? [`import { ${data.join(', ')} } from ${quote(directSpec(path, dataPath(c, d)))};`] : []),
    `import { createWrapper } from ${quote(directSpec(path, mocks(c, 'createWrapper.tsx')))};`,
    ...(server.length ? [`import { ${server.join(', ')} } from ${quote(directSpec(path, mocks(c, 'server.ts')))};`] : []),
  ];
  return file(path, [`/** @${c.runner}-environment ${c.runner === 'vitest' ? 'jsdom' : './jest.environment.cjs'} */`, imports.join('\n'), '', all].join('\n'));
}

/* ───────────── 조립 ───────────── */

export function generateMock(input: MockInput, settings: MockSettings, level: Level, variants: Variants = {}, structure: StructureId = DEFAULT_STRUCTURE): GenerateResult {
  const c: Ctx = { level, way: variants.mock === 'fetch' ? 'fetch' : 'msw', runner: variants.runner === 'jest' ? 'jest' : 'vitest', rule: structureOf(structure), warnings: [] };
  if (!input.apis.length) return { files: [], warnings: ['① 에서 시험할 API 를 고르세요.'] };

  // 메서드 · 주소가 같은 API 는 목이 하나만 답할 수 있다
  const plans: Plan[] = [];
  for (const api of input.apis) {
    const p = planApi(api, level);
    const twin = plans.find((x) => x.spec.method === p.spec.method && x.spec.rawPath.replace(/\{[^{}]+\}/g, '{}') === p.spec.rawPath.replace(/\{[^{}]+\}/g, '{}'));
    if (twin) c.warnings.push(`[${p.spec.fnName}] ${twin.spec.fnName} 와 메서드 · 주소가 같아 뺐습니다 — 목은 같은 주소에 한 가지로만 답합니다.`);
    else plans.push(p);
  }
  const byDomain = new Map<string, Plan[]>();
  for (const p of plans) byDomain.set(p.spec.domain, [...(byDomain.get(p.spec.domain) ?? []), p]);
  const { groups, clash } = orderDomains([...byDomain.values()].map(inOrder));
  for (const [a, b] of clash) c.warnings.push(`[${b.spec.fnName}] ${a.spec.fnName} 의 주소가 이 주소까지 받습니다 — ${c.rule.mocks}/handlers.ts 의 순서를 확인하세요.`);

  const out: OutputFile[] = [];
  const tests: OutputFile[] = [];
  for (const [d, list] of byDomain) {
    out.push(...domainFiles(c, d, list));
    tests.push(apiTest(c, d, list));
    const hook = level >= 2 ? hookTest(c, d, list) : null;
    if (hook) tests.push(hook);
  }

  const hPath = mocks(c, 'handlers.ts');
  const names = groups.map((g) => g[0].spec.domain);
  const handlers = [
    ...[...names].sort().map((d) => `import { ${handlersName(d)} } from ${quote(directSpec(hPath, handlersPath(c, d)))};`),
    '',
    `/** 모든 도메인의 요청 처리 — 위에서부터 맞춰 본다 */`,
    `export const handlers = [${names.map((d) => `...${handlersName(d)}`).join(', ')}];`,
  ].join('\n');

  const hasHooks = tests.some((f) => f.path.endsWith('.tsx'));
  const common = [
    file(hPath, handlers),
    file(mocks(c, 'server.ts'), serverFile(c.way, level)),
    file(mocks(c, 'request.ts'), REQUEST_FILE),
    ...(c.way === 'fetch' ? [file(mocks(c, 'route.ts'), ROUTE_FILE)] : [file(mocks(c, 'browser.ts'), BROWSER_FILE.replace('@/mocks/browser', c.rule.id === 'flat' ? './mocks/browser' : '@/mocks/browser'))]),
    ...(out.some((f) => f.code.includes('checkRequired(')) ? [file(mocks(c, 'check.ts'), checkFile(c.way))] : []),
    ...(level >= 5 ? [file(mocks(c, 'scenario.ts'), SCENARIO_FILE)] : []),
    file(mocks(c, 'setupTests.ts'), setupFile(c.way, c.runner)),
    ...(hasHooks ? [file(mocks(c, 'createWrapper.tsx'), wrapperFile(c.runner))] : []),
  ];
  const config = settings.withConfig ? configFiles(c.way, c.runner, hasHooks, mocks(c, 'setupTests.ts'), c.rule.id === 'flat' ? '' : 'src').map((f) => file(f.path, f.code)) : [];
  if (!settings.withConfig) c.warnings.push(`테스트 도구 설정에 준비 파일(${mocks(c, 'setupTests.ts')})을 직접 넣어야 합니다 — Vitest 는 setupFiles, Jest 는 setupFilesAfterEnv.`);
  return { files: [...tests, ...out, ...common, ...config], warnings: c.warnings };
}

export const mockKey = (input: MockInput) => (input.apis[0] ? apiItemKey(input.apis[0]) : null);
