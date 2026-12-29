// 생성 코드 실행 검사: 생성된 api / 훅 코드를 실제로 실행해 목(mock) 서버로 요청을 보내 본다.
//   - api 함수  : 메서드 · 경로(path 파라미터 치환) · 쿼리스트링 · 요청 본문 · 반환값(래퍼 해제)
//   - 조회 훅   : queryKey 가 파라미터마다 구분되는지, queryFn 결과가 맞는지 (L5: prefetch · 응답 구조 검증)
//   - 변경 훅   : 요청 · 반환값, 성공 후 무효화 대상 조회 캐시가 실제로 무효화되는지
//   - 무한 스크롤: 첫 페이지 요청(페이지 파라미터 = 시작값 / 커서 없음) · 다음 페이지 요청 · 키가 일반 훅과 다른지
//   - 캐시 직접 갱신: setData 는 응답이 대상 캐시에 들어가는지, 낙관적 업데이트는 요청 값이 합쳐지고 실패하면 되돌아가는지
// 훅은 React 렌더 없이 검사한다: useQuery / useMutation 이 받은 옵션을 가로채 진짜 QueryClient 로 실행.
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual, inspect } from 'node:util';

const SHIM = `
import { QueryClient, MutationObserver } from '@tanstack/query-core';
export * from '@tanstack/query-core';
export const queryOptions = (o) => o;
export const mutationOptions = (o) => o;
export const infiniteQueryOptions = (o) => o;
const g = globalThis.__rt;
const hookResult = (kind, o) => { g.captured.push({ kind, options: o }); return { data: undefined, isLoading: false, isPending: false, isError: false, mutate: () => {}, mutateAsync: async () => {} }; };
export const useQuery = (o) => hookResult('query', o);
export const useSuspenseQuery = (o) => hookResult('suspense', o);
export const useMutation = (o) => hookResult('mutation', o);
export const useInfiniteQuery = (o) => hookResult('infinite', o);
export const useQueryClient = () => g.client;
`;
const CLIENT_STUB = `
import ky from 'ky';
export default function apiClient() { return ky.create({ prefixUrl: globalThis.__rt.prefixUrl, retry: 0 }); }
export class ApiError extends Error { status = 0; }
`;

/** 파라미터 타입별 예시 값 (두 벌: 키가 파라미터마다 달라지는지 보려고) */
const sampleValue = (type, name, alt) => {
  if (type === 'File') return new File([`${name} 내용`], `${name}.png`, { type: 'image/png' });
  if (type === 'File[]') return ['a', 'b'].map((x) => new File([`${name} ${x}`], `${name}-${x}.png`, { type: 'image/png' }));
  if (type === 'number[]') return alt ? [3, 4, 5] : [1, 2];
  if (type === 'string[]') return alt ? [`${name}-c`] : [`${name}-a`, `${name}-b`];
  if (type === 'number') return alt ? 202 : 101;
  if (type === 'boolean') return !alt;
  return alt ? `${name}-b` : `${name}-a`;
};

const parseJson = (t) => {
  try {
    return { ok: true, value: JSON.parse(t) };
  } catch {
    return { ok: false };
  }
};
/** 서버가 돌려줄 응답: 응답 예시 그대로 (예시가 비었는데 json 이면 임의 JSON) */
/** 파일 · 이미지 응답(Blob)의 목 — SVG 글자 (서버는 image/svg+xml 로 보낸다) */
const MOCK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"/>';
const mockResponse = (input, s) => (s.respKind === 'blob' ? MOCK_SVG : input.responseExample.trim() || (s.respKind === 'json' ? '{"ok":true}' : ''));
/** 반환값 비교용 — Blob 은 형식 · 글자로 (Blob 객체끼리는 깊은 비교가 안 된다) */
const norm = async (v) => (v instanceof Blob ? { blob: v.type, text: await v.text() } : v);
/** FormData 한 칸 비교용 — 파일은 이름 · 형식 · 내용 */
const formEntry = async ([k, v]) => (typeof v === 'string' ? [k, v] : [k, { name: v.name, type: v.type, text: await v.text() }]);
const getPath = (obj, key) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
const show = (v) => inspect(v, { depth: 4, breakLength: Infinity });

export async function runRuntime({ root, out, cases, settings, helpers }) {
  const { buildSpec, positionalArgs, argsFor, cachePlan } = helpers;
  const rt = (globalThis.__rt = { captured: [], client: null, prefixUrl: '' });

  // ── 목 서버: 요청을 기록하고, 경로가 맞는 API 의 응답 예시를 돌려준다
  let routes = [];
  let requests = [];
  let override = null;
  /** 다음 요청을 이 상태 코드로 실패시킨다 (낙관적 업데이트 되돌리기 검사) */
  let failStatus = 0;
  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      const buf = Buffer.concat(chunks);
      const raw = buf.toString('utf8');
      const type = req.headers['content-type'] ?? '';
      const form = /^multipart\/form-data; *boundary=/.test(type) ? await Promise.all([...(await new Response(buf, { headers: { 'content-type': type } }).formData()).entries()].map(formEntry)) : null;
      const url = new URL(req.url, 'http://x');
      requests.push({ method: req.method, path: url.pathname, query: url.searchParams, body: raw, form });
      if (failStatus) {
        res.writeHead(failStatus).end();
        return;
      }
      const r = routes.find((x) => x.method === req.method && x.re.test(url.pathname));
      const body = override ?? (r ? r.response : '');
      if (!r && override === null) {
        res.writeHead(404).end();
        return;
      }
      if (body === '') {
        res.writeHead(204).end();
        return;
      }
      res.writeHead(200, { 'content-type': body === MOCK_SVG ? 'image/svg+xml' : parseJson(body).ok ? 'application/json' : 'text/plain' }).end(body);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  rt.prefixUrl = `${origin}${settings.stripPrefix}/`.replace(/\/+$/, '/');
  // L1 은 fetch('/api/v1/...') 상대경로 또는 https://host/... 절대경로 → 목 서버로
  const realFetch = globalThis.fetch;
  globalThis.fetch = (u, init) =>
    realFetch(typeof u === 'string' ? (u.startsWith('/') ? origin + u : u.replace(/^https?:\/\/[^/]+/, origin)) : u, init);
  globalThis.alert = () => {};
  const realWarn = console.warn;
  let warns = [];
  console.warn = (...a) => warns.push(a.join(' '));

  const shimPath = join(out, 'rt-shim.mjs');
  const stubPath = join(out, 'rt-client.mjs');
  writeFileSync(shimPath, SHIM);
  writeFileSync(stubPath, CLIENT_STUB);

  const { QueryClient, QueryObserver, focusManager } = await import(pathToFileURL(join(root, 'node_modules/@tanstack/query-core/build/modern/index.js')).href);

  const failures = [];
  let checks = 0;
  const clients = [];

  for (const c of cases) {
    clients.splice(0).forEach((x) => x.clear());
    // 케이스의 생성 파일을 한 번들로
    const entry = join(c.dir, 'rt-entry.ts');
    writeFileSync(entry, c.files.map((f, i) => `export * as m${i} from './${f.replace(/\.tsx?$/, '')}';`).join('\n'));
    const bundle = join(c.dir, 'rt-bundle.mjs');
    try {
      await build({
        entryPoints: [entry],
        bundle: true,
        format: 'esm',
        platform: 'node',
        outfile: bundle,
        logLevel: 'silent',
        jsx: 'automatic',
        alias: { '@/shared/api': stubPath, '@tanstack/react-query': shimPath },
        external: ['ky', '@tanstack/query-core', 'react', 'react/jsx-runtime'],
        nodePaths: [join(root, 'node_modules')],
      });
    } catch (e) {
      failures.push(`${c.name}: 번들 실패 — ${e.message.split('\n')[0]}`);
      continue;
    }
    const mod = await import(pathToFileURL(bundle).href);
    const exportsAll = Object.assign({}, ...Object.values(mod));

    const specs = c.inputs.map((input) => ({ input, s: buildSpec(input, settings, c.level) }));
    // 고정 경로를 먼저 (실제 서버처럼 /user/login 이 /user/{username} 보다 앞) — 경로 파라미터가 적은 순, 같으면 원래 순서
    routes = specs
      .map(({ input, s }, i) => ({
        method: s.method,
        re: new RegExp(`^${s.rawPath.replace(/\{[^}]+\}/g, '[^/]+')}$`),
        response: mockResponse(input, s),
        vars: (s.rawPath.match(/\{[^}]+\}/g) ?? []).length,
        i,
      }))
      .sort((a, b) => a.vars - b.vars || a.i - b.i);

    const fail = (what, msg) => failures.push(`${c.name} / ${what}: ${msg}`);
    const check = (what, cond, msg) => {
      checks++;
      if (!cond) fail(what, msg);
      return cond;
    };

    // 예시 인자 만들기
    const bodyValue = (input, s) => {
      if (s.bodyMode === 'rows') return Object.fromEntries(s.bodyRows.map((r) => [r.name, sampleValue(r.type, r.name)]));
      if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole') return JSON.parse(input.bodyExample);
      return undefined;
    };
    /** 모든 인자 값 (이름 → 값). alt = 두 번째 벌 */
    const values = (input, s, alt = false) => {
      const v = {};
      for (const r of [...s.pathParams, ...s.queryParams]) v[r.name] = sampleValue(r.type, r.name, alt);
      if (s.bodyMode === 'rows') Object.assign(v, bodyValue(input, s));
      else if (s.bodyMode !== 'none') v.body = bodyValue(input, s);
      if (s.enabledBy) v[s.enabledBy] = s.enabledByType === 'boolean' ? true : 'user-1';
      return v;
    };
    /** L4+ params 객체 */
    const paramsObj = (s, v) => {
      if (!s.paramsArgType) return undefined;
      const pq = [...s.pathParams, ...s.queryParams];
      if (!pq.length) return s.bodyMode === 'exampleWhole' ? { body: v.body } : s.bodyMode === 'rows' ? Object.fromEntries(s.bodyRows.map((r) => [r.name, v[r.name]])) : v.body;
      const o = Object.fromEntries(pq.map((r) => [r.name, v[r.name]]));
      if (s.bodyMode === 'rows') s.bodyRows.forEach((r) => (o[r.name] = v[r.name]));
      else if (s.bodyMode === 'exampleFields') Object.assign(o, v.body);
      else if (s.bodyMode === 'exampleWhole') o.body = v.body;
      return o;
    };
    /** 서버가 받아야 할 것 */
    const expectRequest = (input, s, v) => ({
      method: s.method,
      path: s.rawPath.replace(/\{([^}]+)\}/g, (_, n) => encodeURIComponent(String(v[n]))),
      // 키 → 보내야 할 값 목록 (배열은 값마다 같은 키로 반복)
      query: Object.fromEntries(s.queryParams.map((q) => [q.name, [v[q.name]].flat().map(String)])),
      // 파일 업로드 — 배열은 값마다 같은 이름으로, 나머지는 글자로
      form: s.multipart ? s.bodyRows.flatMap((r) => [v[r.name]].flat().map((x) => [r.name, x instanceof File ? x : String(x)])) : undefined,
      body: s.bodyMode === 'none' ? undefined : s.bodyMode === 'rows' ? Object.fromEntries(s.bodyRows.map((r) => [r.name, v[r.name]])) : v.body,
    });
    const expectReturn = (input, s) => {
      const raw = mockResponse(input, s);
      if (s.respKind === 'void') return s.isMutation ? undefined : null;
      if (s.respKind === 'text') return raw;
      if (s.respKind === 'blob') return { blob: 'image/svg+xml', text: raw };
      const p = JSON.parse(raw);
      return s.wrapper ? getPath(p, s.wrapper.key) : p;
    };
    const checkRequest = async (what, req, exp) => {
      if (!check(what, !!req, '요청이 서버에 도착하지 않음')) return;
      check(what, req.method === exp.method, `메서드 ${req.method} (기대 ${exp.method})`);
      check(what, req.path === exp.path, `경로 ${req.path} (기대 ${exp.path})`);
      for (const [k, val] of Object.entries(exp.query)) {
        const got = req.query.getAll(k);
        check(what, isDeepStrictEqual(got, val), `쿼리 ${k}=${got.join('|')} (기대 ${val.join('|')})`);
      }
      const extra = [...req.query.keys()].filter((k) => !(k in exp.query));
      check(what, !extra.length, `정의되지 않은 쿼리 ${extra.join(', ')}`);
      if (exp.form) {
        const want = await Promise.all(exp.form.map(formEntry));
        check(what, isDeepStrictEqual(req.form, want), `FormData ${show(req.form)} (기대 ${show(want)})`);
      } else if (exp.body === undefined) check(what, req.body === '', `본문이 없어야 하는데 ${req.body}`);
      else {
        const b = parseJson(req.body);
        check(what, b.ok && isDeepStrictEqual(b.value, exp.body), `본문 ${req.body} (기대 ${JSON.stringify(exp.body)})`);
      }
    };

    // 만든 클라이언트는 케이스가 끝나면 비운다 — 긴 gcTime(24시간 …) 타이머가 남으면 검사가 끝나지 않는다
    const newClient = () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
      clients.push(qc);
      return qc;
    };
    /** 훅/컴포넌트를 호출해 넘긴 옵션을 가로챈다 */
    const capture = (fn, args) => {
      rt.captured = [];
      fn(...args);
      return rt.captured[0];
    };
    const queryEntry = (s) => (c.level === 1 ? exportsAll[`${s.hookName.replace(/^use/, '')}Example`] : exportsAll[s.hookName]);
    const mutationEntry = (s) =>
      c.level === 1 ? exportsAll[`${s.hookName.replace(/^use/, '').replace(/Mutation$/, '')}Example`] : exportsAll[s.hookName];
    const queryHookArgs = (s, v) => {
      if (c.level === 1) {
        const names = positionalArgs(s, s.enabledBy ? [{ name: s.enabledBy }] : []).map((a) => a.name);
        return [Object.fromEntries(names.map((n) => [n, v[n]]))];
      }
      const extra = s.enabledBy ? [{ name: s.enabledBy, type: s.enabledByType, optional: false }] : [];
      const list = c.level >= 4 ? argsFor(s, extra) : positionalArgs(s, extra);
      return list.map((a) => (a.name === 'params' ? paramsObj(s, v) : v[a.name]));
    };
    const mutationVars = (s, v) => {
      if (c.level >= 4) return paramsObj(s, v);
      const args = positionalArgs(s);
      if (!args.length) return undefined;
      if (args.length === 1) return v[args[0].name];
      return Object.fromEntries(args.map((a) => [a.name, v[a.name]]));
    };

    /** 고른 조회 옵션이 훅에 그대로 들어갔는지 (값으로 비교), 고르지 않은 것은 없는지 */
    const checkOptions = (t, o, s, hasArgs, auto) => {
      const val = (x) => (x ? Function(`return ${x}`)() : undefined);
      const want = { staleTime: val(s.staleTime), gcTime: val(s.gcTime), refetchInterval: val(s.refetchInterval), retry: val(s.retry), refetchOnWindowFocus: s.refetchOnWindowFocus === 'default' ? undefined : s.refetchOnWindowFocus === 'true' };
      for (const [k, w] of Object.entries(want)) check(t, o[k] === w, `옵션 ${k} = ${show(o[k])} (기대 ${show(w)})`);
      const keep = c.level >= 2 && hasArgs && (s.keepPrevious === 'on' || (auto && s.keepPrevious !== 'off'));
      check(t, (typeof o.placeholderData === 'function') === keep, `이전 데이터 유지 ${typeof o.placeholderData} (기대 ${keep})`);
    };
    /** 한 번만 조회(staleTime Infinity · retry false): 화면을 나갔다 와도 · 탭으로 돌아와도 요청 1번, 실패해도 1번 */
    const checkOnce = async (t, options) => {
      const visit = async (qc) => {
        const ob = new QueryObserver(qc, options);
        await new Promise((r) => {
          const off = ob.subscribe((x) => !x.isFetching && r(off));
          if (!ob.getCurrentResult().isFetching) r(off);
        }).then((off) => off());
      };
      const qc = newClient();
      qc.mount();
      requests = [];
      await visit(qc);
      await visit(qc);
      const off = new QueryObserver(qc, options).subscribe(() => {});
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      await new Promise((r) => setTimeout(r, 20));
      off();
      check(t, requests.length === 1, `한 번만 조회인데 요청 ${requests.length}번`);
      requests = [];
      failStatus = 500;
      const qc2 = new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } });
      await visit(qc2);
      failStatus = 0;
      check(t, requests.length === 1, `실패했을 때 요청 ${requests.length}번 (기대 1번)`);
      qc.unmount();
      focusManager.setFocused(undefined);
      qc2.clear();
    };

    /** 무한 스크롤 훅: 첫 페이지 · 다음 페이지 요청, 키 구분, L5 prefetch */
    const checkInfinite = async (input, s, v, tag, normalKey) => {
      const inf = s.infinite;
      const t = `${tag} (무한 스크롤)`;
      const name = inf.param.name;
      const hook = exportsAll[`${s.hookName}Infinite`];
      if (!check(t, typeof hook === 'function', `${s.hookName}Infinite 없음`)) return;
      const vRest = { ...v };
      delete vRest[name];
      let args;
      if (c.level >= 4) {
        const p = paramsObj(s, vRest);
        if (p) delete p[name];
        const rest = s.pathParams.length + s.queryParams.length > 1;
        args = [...(rest ? [p] : []), ...(s.enabledBy ? [v[s.enabledBy]] : [])];
      } else {
        const names = positionalArgs(s, s.enabledBy ? [{ name: s.enabledBy }] : []).map((a) => a.name).filter((n) => n !== name);
        args = names.map((n) => vRest[n]);
      }
      const cap = capture(hook, args);
      if (!check(t, cap?.kind === 'infinite' && typeof cap.options.queryFn === 'function', 'useInfiniteQuery 옵션 없음')) return;
      checkOptions(t, cap.options, s, c.level >= 4 ? s.pathParams.length + s.queryParams.length > 1 : args.length > (s.enabledBy ? 1 : 0), false);
      check(t, !isDeepStrictEqual(cap.options.queryKey, normalKey), `일반 훅과 키가 같음 ${show(normalKey)}`);
      check(t, cap.options.queryKey.includes('infinite'), `키에 infinite 가 없음 ${show(cap.options.queryKey)}`);
      const expRet = expectReturn(input, s);
      const client = newClient();
      requests = [];
      let data;
      try {
        data = await client.fetchInfiniteQuery(cap.options);
      } catch (e) {
        fail(t, `첫 페이지 실패 — ${e.message}`);
        return;
      }
      const first = inf.mode === 'page' ? Number(inf.initial) : undefined;
      const exp1 = expectRequest(input, s, { ...vRest, [name]: first });
      if (first === undefined) delete exp1.query[name];
      for (const q of s.queryParams) if (!q.required && vRest[q.name] === undefined && q.name !== name) delete exp1.query[q.name];
      await checkRequest(`${t} 첫 페이지`, requests[0], exp1);
      check(t, isDeepStrictEqual(data.pages[0], expRet), `첫 페이지 ${show(data.pages[0])}`);
      const next = cap.options.getNextPageParam(expRet, [expRet], data.pageParams[0], data.pageParams);
      if (next !== undefined && next !== null) {
        requests = [];
        try {
          const two = await newClient().fetchInfiniteQuery({ ...cap.options, pages: 2 });
          check(t, two.pages.length === 2, `두 페이지를 받지 못함 (${two.pages.length})`);
          const exp2 = expectRequest(input, s, { ...vRest, [name]: next });
          for (const q of s.queryParams) if (!q.required && vRest[q.name] === undefined && q.name !== name) delete exp2.query[q.name];
          await checkRequest(`${t} 다음 페이지`, requests[1], exp2);
        } catch (e) {
          fail(t, `다음 페이지 실패 — ${e.message}`);
        }
      }
      if (c.level >= 5) {
        const base = s.hookName.replace(/^use/, '');
        const prefetch = exportsAll[`prefetch${base}Infinite`];
        if (check(t, typeof prefetch === 'function', `prefetch${base}Infinite 없음`)) {
          const qc = newClient();
          await prefetch(qc, ...args.slice(0, s.pathParams.length + s.queryParams.length > 1 ? 1 : 0));
          check(t, isDeepStrictEqual(qc.getQueryData(cap.options.queryKey)?.pages?.[0], expRet), 'prefetch 결과가 무한 스크롤 키 캐시에 없음');
        }
      }
    };

    // 조회 훅 옵션 (무효화 확인용으로 재사용)
    const queryOpts = new Map();

    for (const { input, s } of specs) {
      const v = values(input, s);
      const expReq = expectRequest(input, s, v);
      const expRet = expectReturn(input, s);
      const tag = `${s.method} ${s.fnName}`;

      if (!s.isMutation) {
        const hook = queryEntry(s);
        if (!check(tag, typeof hook === 'function', '조회 훅/컴포넌트를 찾지 못함')) continue;
        const cap = capture(hook, queryHookArgs(s, v));
        if (!check(tag, cap && Array.isArray(cap.options.queryKey) && typeof cap.options.queryFn === 'function', 'useQuery 옵션(queryKey/queryFn) 없음')) continue;
        queryOpts.set(s.fnName, cap.options);
        checkOptions(tag, cap.options, s, c.level >= 4 ? !!s.paramsArgType : positionalArgs(s).length > 0, c.level >= 5);
        // 참/거짓 조건: true 면 요청, false 면 요청하지 않음 (L1 은 조건을 넣지 않는다)
        if (s.enabledByType === 'boolean' && s.enabledBy && c.level >= 2) {
          check(tag, cap.options.enabled === true, `조건이 true 인데 enabled = ${cap.options.enabled}`);
          const closed = capture(hook, queryHookArgs(s, { ...v, [s.enabledBy]: false })).options.enabled;
          check(tag, closed === false, `조건이 false 인데 enabled = ${closed}`);
        }
        if (s.staleTime === 'Infinity' && s.retry === 'false' && s.respKind === 'json') await checkOnce(tag, cap.options);
        // 같은 인자 → 같은 키, 다른 인자 → 다른 키 (static 제외)
        const again = capture(hook, queryHookArgs(s, v)).options.queryKey;
        check(tag, isDeepStrictEqual(again, cap.options.queryKey), 'queryKey 가 호출마다 달라짐');
        const hasArgs = s.pathParams.length + s.queryParams.length > 0;
        if (hasArgs && s.keyStyle !== 'static') {
          const other = capture(hook, queryHookArgs(s, values(input, s, true))).options.queryKey;
          check(tag, !isDeepStrictEqual(other, cap.options.queryKey), `파라미터가 달라도 queryKey 가 같음 ${show(other)}`);
        }
        // 실제 실행
        rt.client = newClient();
        requests = [];
        warns = [];
        let got;
        try {
          got = await norm(await rt.client.fetchQuery(cap.options));
        } catch (e) {
          fail(tag, `queryFn 실패 — ${e.message}`);
          continue;
        }
        await checkRequest(tag, requests[0], expReq);
        check(tag, isDeepStrictEqual(got, expRet), `반환값 ${show(got)}\n      (기대 ${show(expRet)})`);
        check(tag, !warns.length, `응답 구조 경고가 잘못 뜸: ${warns[0]}`);
        // 선택 쿼리를 비우면 쿼리스트링에서 빠져야 한다 (page= 처럼 빈 값으로 나가면 안 됨)
        const optional = s.queryParams.filter((q) => !q.required).map((q) => q.name);
        if (optional.length) {
          const vOmit = { ...v };
          optional.forEach((n) => (vOmit[n] = undefined));
          const capOmit = capture(hook, queryHookArgs(s, vOmit));
          requests = [];
          try {
            await newClient().fetchQuery(capOmit.options);
            const exp = expectRequest(input, s, vOmit);
            optional.forEach((n) => delete exp.query[n]);
            await checkRequest(`${tag} (선택 쿼리 생략)`, requests[0], exp);
          } catch (e) {
            fail(tag, `선택 쿼리 생략 호출 실패 — ${e.message}`);
          }
        }
        // L5: prefetch 가 훅과 같은 키에 넣는지, 구조가 다르면 경고가 뜨는지
        if (c.level >= 5) {
          const base = s.hookName.replace(/^use/, '');
          const prefetch = exportsAll[`prefetch${base}`];
          if (check(tag, typeof prefetch === 'function', `prefetch${base} 없음`)) {
            const qc = newClient();
            await prefetch(qc, ...(s.paramsArgType ? [paramsObj(s, v)] : []));
            check(tag, isDeepStrictEqual(await norm(qc.getQueryData(cap.options.queryKey)), expRet), 'prefetch 결과가 훅의 queryKey 캐시에 없음');
          }
          // 필수 필드가 하나도 없으면(전부 optional · unknown) 어떤 객체든 맞는 구조라 경고 대상이 아니다
          const strict = (sh) => sh.kind === 'array' || sh.kind === 'prim' || (sh.kind === 'object' && sh.fields.some((f) => !f.optional && f.shape.kind !== 'unknown' && !(f.shape.kind === 'union' && f.shape.options.some((o) => o.kind === 'unknown'))));
          if (s.respKind === 'json' && s.respModel && s.respExpr !== 'unknown' && strict(s.respModel.root)) {
            warns = [];
            override = JSON.stringify(s.wrapper ? { [s.wrapper.key]: { unexpected: true } } : { unexpected: true });
            await newClient().fetchQuery(cap.options).catch(() => {});
            override = null;
            check(tag, warns.length > 0, '응답 구조가 달라도 경고가 뜨지 않음');
          }
        }
        if (s.infinite) await checkInfinite(input, s, v, tag, cap.options.queryKey);
      }
    }

    for (const { input, s } of specs) {
      if (!s.isMutation) continue;
      const v = values(input, s);
      const tag = `${s.method} ${s.fnName}`;
      const hook = mutationEntry(s);
      if (!check(tag, typeof hook === 'function', '변경 훅/컴포넌트를 찾지 못함')) continue;
      const vars = mutationVars(s, v);
      const client = (rt.client = newClient());
      const cap = capture(hook, c.level === 1 ? [{ variables: vars }] : []);
      if (!check(tag, cap && typeof cap.options.mutationFn === 'function', 'useMutation 옵션(mutationFn) 없음')) continue;

      // 무효화 대상 조회를 먼저 캐시에 올려 둔다
      const plan = s.level >= 4 && s.cacheMode ? cachePlan(s, specs.map((x) => x.s).filter((x) => !x.isMutation)) : undefined;
      const cacheOk = plan && typeof plan !== 'string' && queryOpts.has(s.cacheTarget);
      const targets = s.level >= 3 ? [...new Set([...s.invalidate, ...(cacheOk ? [s.cacheTarget] : [])])].filter((k) => queryOpts.has(k)) : [];
      for (const k of targets) await client.fetchQuery(queryOpts.get(k)).catch(() => {});
      const invalidated = [];
      const realInv = client.invalidateQueries.bind(client);
      client.invalidateQueries = (f, o) => (invalidated.push(f?.queryKey), realInv(f, o));

      requests = [];
      let got;
      try {
        got = await norm(await client.getMutationCache().build(client, cap.options).execute(vars));
      } catch (e) {
        fail(tag, `mutationFn 실패 — ${e.message}`);
        continue;
      }
      await checkRequest(tag, requests[0], expectRequest(input, s, v));
      check(tag, isDeepStrictEqual(got, expectReturn(input, s)), `반환값 ${show(got)}`);

      if (cacheOk) {
        const key = queryOpts.get(s.cacheTarget).queryKey;
        const targetSpec = specs.find((x) => x.s.fnName === s.cacheTarget);
        const before = expectReturn(targetSpec.input, targetSpec.s);
        const t2 = `${tag} (${s.cacheMode} → ${s.cacheTarget})`;
        // 응답의 필드로 채우는 경우(plan.field — 예: 로그인 응답의 member → 내 정보)는 그 필드 값
        if (s.cacheMode === 'setData') check(t2, isDeepStrictEqual(client.getQueryData(key), plan.field ? got[plan.field] : got), `대상 캐시가 응답${plan.field ? `의 ${plan.field}` : ''}으로 바뀌지 않음 ${show(client.getQueryData(key))}`);
        else {
          const merged = { ...before, ...vars };
          check(t2, isDeepStrictEqual(client.getQueryData(key), merged), `요청 값이 대상 캐시에 합쳐지지 않음 ${show(client.getQueryData(key))}`);
          check(t2, !!client.getQueryState(key)?.isInvalidated, '끝난 뒤 대상 캐시를 다시 맞추지(무효화) 않음');
          // 실패하면 되돌아가는지
          const c2 = (rt.client = newClient());
          await c2.fetchQuery(queryOpts.get(s.cacheTarget));
          const cap2 = capture(hook, []);
          failStatus = 500;
          let failed = false;
          try {
            await c2.getMutationCache().build(c2, cap2.options).execute(vars);
          } catch {
            failed = true;
          }
          failStatus = 0;
          check(t2, failed, '실패 응답인데 오류가 나지 않음');
          check(t2, isDeepStrictEqual(c2.getQueryData(key), before), `실패 후 이전 값으로 되돌아가지 않음 ${show(c2.getQueryData(key))}`);
        }
      }

      if (s.level >= 3) {
        for (const k of s.invalidate) {
          if (queryOpts.has(k)) {
            const st = client.getQueryState(queryOpts.get(k).queryKey);
            check(tag, !!st?.isInvalidated, `저장 후 ${k} 캐시가 무효화되지 않음 (보낸 키 ${show(invalidated)}, 대상 키 ${show(queryOpts.get(k).queryKey)})`);
          } else check(tag, invalidated.some((key) => Array.isArray(key) && (key.includes(k) || (s.keyStyle === 'factory' && isDeepStrictEqual(key, [s.domain])))), `${k} 무효화 호출이 없음`);
        }
      }
    }
  }

  console.warn = realWarn;
  globalThis.fetch = realFetch;
  server.close();
  return { checks, failures };
}
