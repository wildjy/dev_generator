/**
 * 생성 코드 브라우저 실행기.
 * 생성기가 만든 파일(TypeScript)을 그 자리에서 JS 로 바꿔(sucrase) 실행하고,
 * 오가는 요청 · 응답 · 반환값 · 오류를 기록한다.
 *   - 목 서버 모드: fetch 를 가로채 시나리오(정상 / 4xx·5xx / 네트워크 오류 / 시간 초과 …)대로 응답
 *   - 실제 서버 모드: 입력한 서버 주소로 진짜 요청 (게이트로 열면 게이트가 중계, 아니면 서버의 CORS 허용 필요)
 * 훅은 React 렌더 없이 검사한다: useQuery / useMutation 이 받은 옵션을 가로채 진짜 QueryClient 로 실행.
 */
import * as queryCore from '@tanstack/query-core';
import { QueryClient } from '@tanstack/query-core';
import ky from 'ky';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { gateFetch, hasGate } from '@/shared/api/gate';
import { checkType } from '../lib/checkType';
import { classify } from '../lib/classify';
import { defaultValue, entryName, mutationVars, queryHookArgs } from '../lib/args';
import { makeLoader, moduleOf } from '../lib/loader';
import { mockBody, mockRespond, routeRegExp } from '../lib/mock';
import { KY_TIMEOUT, MOCK_ORIGIN, RUNNER_TIMEOUT } from './constants';
import type { Exchange, RunOptions, RunResult, Scenario } from './types';

/* ───────────────────────────── 실행 ───────────────────────────── */

export async function runTest(o: RunOptions): Promise<RunResult> {
  const { spec: s, level } = o;
  const steps: string[] = [];
  const exchanges: Exchange[] = [];
  const warns: string[] = [];
  const started = performance.now();
  const result: RunResult = {
    at: Date.now(),
    api: `${s.method} ${s.fnName}`,
    level,
    scenario: o.mode === 'mock' ? o.scenario : 'real',
    kind: s.isMutation ? 'mutation' : 'query',
    ok: false,
    ms: 0,
    exchanges,
    hasData: false,
    warns,
    steps,
  };

  const origin = o.mode === 'mock' ? MOCK_ORIGIN : o.baseUrl.replace(/\/+$/, '');
  const routes = o.all.map(({ input, spec }) => ({
    method: spec.method,
    re: routeRegExp(spec, o.settings.stripPrefix),
    body: (sc: Scenario) => mockBody(input, spec, sc),
  }));

  // 요청을 기록하는 fetch (ky · L1 fetch 모두 이것을 쓴다)
  const tracedFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let target: RequestInfo | URL = input;
    if (typeof input === 'string' && input.startsWith('/')) target = origin + input;
    const req = new Request(target, init);
    if (o.mode === 'real') for (const [k, v] of Object.entries(o.headers)) if (!req.headers.has(k)) req.headers.set(k, v);
    const ex: Exchange = {
      method: req.method,
      url: req.url,
      reqHeaders: [...req.headers.entries()],
      reqBody: ['GET', 'HEAD'].includes(req.method) ? null : await req.clone().text(),
      ms: 0,
    };
    exchanges.push(ex);
    steps.push(`요청 → ${req.method} ${req.url}`);
    const t0 = performance.now();
    try {
      const res = o.mode === 'mock' ? await mockRespond(req, o.scenario, routes) : hasGate() ? await gateFetch(req) : await fetch(req);
      ex.ms = Math.round(performance.now() - t0);
      ex.status = res.status;
      ex.statusText = res.statusText;
      ex.resHeaders = [...res.headers.entries()];
      ex.resBody = await res.clone().text();
      steps.push(`응답 ← ${res.status} ${res.statusText} (${ex.ms}ms)`);
      return res;
    } catch (e) {
      ex.ms = Math.round(performance.now() - t0);
      ex.failed = `${(e as Error).name}: ${(e as Error).message}`;
      steps.push(`연결 실패 ✕ ${ex.failed}`);
      throw e;
    }
  };

  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 50 }, mutations: { retryDelay: 50 } } });
  const kyInstance = ky.create({ prefixUrl: `${origin}${o.settings.stripPrefix}`, fetch: tracedFetch, timeout: KY_TIMEOUT, retry: 0 });
  const clientFn = Object.assign(
    (...a: unknown[]) => (a.length && (typeof a[0] === 'string' || a[0] instanceof URL || a[0] instanceof Request) ? (kyInstance as (...x: unknown[]) => unknown)(...a) : kyInstance),
    kyInstance,
  );
  const clientModule = new Proxy({} as Record<string, unknown>, { get: (_t, k) => (k === '__esModule' ? true : k === 'then' ? undefined : clientFn) });

  let captured: { kind: string; options: Record<string, unknown> }[] = [];
  const hookResult = (kind: string) => (opts: Record<string, unknown>) => {
    captured.push({ kind, options: opts });
    return { data: undefined, isLoading: false, isPending: false, isError: false, mutate: () => {}, mutateAsync: async () => {} };
  };
  const rqShim = {
    ...queryCore,
    __esModule: true,
    queryOptions: (x: unknown) => x,
    mutationOptions: (x: unknown) => x,
    infiniteQueryOptions: (x: unknown) => x,
    useQuery: hookResult('query'),
    useInfiniteQuery: hookResult('infinite'),
    useSuspenseQuery: hookResult('suspense'),
    useMutation: hookResult('mutation'),
    useQueryClient: () => client,
  };
  const sandboxConsole = Object.assign(Object.create(console), { warn: (...a: unknown[]) => warns.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')) });

  const finish = async (e?: unknown) => {
    result.ms = Math.round(performance.now() - started);
    if (e !== undefined) {
      result.error = await classify(e, level);
      steps.push(`오류 ✕ ${result.error.name}: ${result.error.message}`);
    }
    return result;
  };

  // 1) 생성 코드 불러오기
  let mods: Record<string, unknown>;
  try {
    const loader = makeLoader(
      o.files,
      o.settings,
      {
        ky: { __esModule: true, default: ky, ...ky },
        '@tanstack/react-query': rqShim,
        react: { __esModule: true, default: React, ...React },
        'react/jsx-runtime': jsxRuntime,
        [moduleOf(o.settings.apiClientImport)]: clientModule,
      },
      { fetch: tracedFetch as typeof fetch, console: sandboxConsole, alert: (m?: unknown) => steps.push(`alert("${String(m)}") — 생성 코드의 onSuccess`) },
    );
    mods = {};
    for (const f of o.files) Object.assign(mods, loader.load(f.path));
    steps.push(`생성 코드 ${o.files.length}개 파일을 불러왔습니다 (L${level})`);
  } catch (e) {
    return finish(e);
  }

  const entry = mods[entryName(s, level)] as ((...a: unknown[]) => unknown) | undefined;
  if (typeof entry !== 'function') return finish(new Error(`${entryName(s, level)} 을(를) 생성 코드에서 찾지 못했습니다.`));

  const withRunnerTimeout = <T,>(p: Promise<T>) =>
    Promise.race([
      p,
      new Promise<T>((_, rej) =>
        setTimeout(() => rej(Object.assign(new Error(`${RUNNER_TIMEOUT / 1000}초 안에 끝나지 않음`), { name: 'RunnerTimeout' })), RUNNER_TIMEOUT),
      ),
    ]);

  // 2) 실행
  try {
    if (!s.isMutation) {
      captured = [];
      entry(...queryHookArgs(s, level, o.values));
      const opts = captured[0]?.options;
      if (!opts) throw new Error('useQuery 가 호출되지 않았습니다.');
      result.queryKey = opts.queryKey;
      steps.push(`useQuery 옵션을 받았습니다 · queryKey = ${JSON.stringify(opts.queryKey)}`);
      if (opts.enabled === false) steps.push('참고: enabled 가 false 라 화면에서는 요청하지 않는 조건입니다 (테스트는 강제로 실행)');
      try {
        result.data = await withRunnerTimeout(client.fetchQuery(opts as never));
        result.hasData = true;
      } finally {
        const st = client.getQueryState(opts.queryKey as never);
        result.rqStatus = st?.status;
        result.failureCount = st?.fetchFailureCount;
      }
    } else {
      // 무효화 대상 조회를 미리 캐시에 올려 둔다 (같은 이름의 값은 이 요청 값으로)
      const targets: { fn: string; key: unknown }[] = [];
      if (level >= 3)
        for (const fn of s.invalidate) {
          const t = o.all.find((x) => !x.spec.isMutation && x.spec.fnName === fn);
          if (!t) continue;
          const tv: Record<string, unknown> = {};
          for (const r of [...t.spec.pathParams, ...t.spec.queryParams]) tv[r.name] = o.values[r.name] ?? defaultValue(r.type);
          if (t.spec.enabledBy) tv[t.spec.enabledBy] = o.values[t.spec.enabledBy] ?? 'test';
          if (t.spec.bodyMode !== 'none') tv.body = (() => { try { return JSON.parse(t.input.bodyExample); } catch { return {}; } })();
          const hook = mods[entryName(t.spec, level)] as ((...a: unknown[]) => unknown) | undefined;
          if (!hook) continue;
          captured = [];
          hook(...queryHookArgs(t.spec, level, tv));
          const key = captured[0]?.options.queryKey;
          if (key) {
            client.setQueryData(key as never, {} as never);
            targets.push({ fn, key });
          }
        }
      if (targets.length) steps.push(`무효화 확인용으로 조회 캐시 ${targets.length}개를 미리 채웠습니다`);

      captured = [];
      entry(...(level === 1 ? [{ variables: mutationVars(s, level, o.values) }] : []));
      const opts = captured[0]?.options;
      if (!opts) throw new Error('useMutation 이 호출되지 않았습니다.');
      result.mutationKey = opts.mutationKey;
      steps.push('useMutation 옵션을 받았습니다 → mutate 실행');
      const mutation = client.getMutationCache().build(client, opts as never);
      try {
        result.data = await withRunnerTimeout(mutation.execute(mutationVars(s, level, o.values) as never));
        result.hasData = true;
      } finally {
        result.rqStatus = mutation.state.status;
        result.failureCount = mutation.state.failureCount;
        result.invalidated = targets.map((t) => ({ ...t, invalidated: !!client.getQueryState(t.key as never)?.isInvalidated }));
        if (result.invalidated.length) steps.push(`무효화: ${result.invalidated.map((r) => `${r.fn} ${r.invalidated ? '✓' : '✕'}`).join(', ')}`);
      }
    }
  } catch (e) {
    return finish(e);
  }

  result.ok = true;
  steps.push(`완료 ✓ 반환값을 받았습니다`);
  if (warns.length) steps.push(`응답 구조 경고 ${warns.length}건 (L5 warnShape)`);
  // 3) 타입 검사
  if (s.respKind === 'json' && s.respModel && s.respExpr !== 'unknown') {
    result.expectedType = s.respExpr;
    result.typeRows = checkType(s.respModel.root, result.data);
  }
  return finish();
}
