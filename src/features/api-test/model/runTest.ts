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
import * as keyFactory from '@lukemorales/query-key-factory';
import ky from 'ky';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { enabledSample, defaultValue, entryName, mutationVars, queryHookArgs } from '@/entities/api';
import { checkType } from '../lib/checkType';
import { classify } from '../lib/classify';
import { makeLoader, moduleOf } from '../lib/loader';
import { traceOrigin } from '../lib/origin';
import { timeoutsFor } from './constants';
import { createEnv } from './env';
import type { ErrorInfo, Exchange, RunOptions, RunResult } from './types';

/* ───────────────────────────── 실행 ───────────────────────────── */

export async function runTest(o: RunOptions): Promise<RunResult> {
  const { spec: s, level } = o;
  const steps: string[] = [];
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
    exchanges: [] as Exchange[],
    hasData: false,
    warns,
    steps,
  };

  const env = createEnv({ ...o, steps });
  const { tracedFetch, clientModule } = env;
  result.exchanges = env.exchanges;
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 50 }, mutations: { retryDelay: 50 } } });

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
      result.error = await classify(e, level, o.mode);
      if (result.error.category === 'parse') refineParse(result.error, result.exchanges[result.exchanges.length - 1]);
      result.error.source = traceOrigin(result.error, result.exchanges[result.exchanges.length - 1], o.input, s);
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
        '@lukemorales/query-key-factory': keyFactory,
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
        setTimeout(() => rej(Object.assign(new Error(`${timeoutsFor(o.mode).runner / 1000}초 안에 끝나지 않음`), { name: 'RunnerTimeout' })), timeoutsFor(o.mode).runner),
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
          if (t.spec.enabledBy) tv[t.spec.enabledBy] = o.values[t.spec.enabledBy] ?? enabledSample(t.spec);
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

/** JSON 파싱 오류를 실제로 받은 본문으로 구체화 — 빈 본문 · HTML · 그 밖의 글자 */
function refineParse(err: ErrorInfo, ex: Exchange | undefined) {
  if (!ex || ex.resBody === undefined) return;
  const body = ex.resBody.trim();
  const st = `상태 ${ex.status ?? '?'}`;
  if (!body) {
    err.title = `서버가 빈 본문을 보냈습니다 (${st}) — JSON 으로 읽지 못함`;
    err.causes = [
      `서버가 ${st} 로 응답하면서 본문을 비워 보냈습니다. response.json() 은 빈 본문에서 "Unexpected end of JSON input" 을 던집니다.`,
      '서버 핸들러가 null · undefined 를 돌려준 경우가 많습니다 (예: 조건에 맞는 데이터 없음 · 로그인 사용자 정보 · 성적 등 선행 데이터 없음). 같은 요청을 Swagger 에서 보내 봐도 본문이 비는지 확인하세요.',
      '정상적으로 "없음" 을 뜻한다면 서버가 null · [] 를 JSON 으로 보내거나 204 를 쓰는 것이 좋습니다. 화면 쪽에서 막으려면 아래처럼 빈 본문을 null 로 읽습니다.',
    ];
    err.handling = `const text = await response.text();\nreturn (text ? JSON.parse(text) : null) as 응답타입 | null;`;
  } else if (/^</.test(body)) {
    err.title = `서버가 JSON 대신 HTML 을 보냈습니다 (${st})`;
    err.causes = ['로그인 페이지 · 프록시 · 게이트웨이 오류 페이지인 경우가 많습니다. 아래 응답 본문을 확인하세요.', '상태코드가 2xx 라 HTTPError 가 아니라 JSON 파싱 단계에서 실패합니다.'];
  } else {
    err.title = `응답 본문이 올바른 JSON 이 아닙니다 (${st})`;
    err.causes = [`받은 본문 앞부분: ${body.slice(0, 80)}${body.length > 80 ? '…' : ''}`, '상태코드가 2xx 라 HTTPError 가 아니라 JSON 파싱 단계에서 실패합니다.'];
  }
}
