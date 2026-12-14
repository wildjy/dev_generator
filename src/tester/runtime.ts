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
import { transform } from 'sucrase';
import { gateFetch, hasGate } from '../framework/gate';
import type { OutputFile } from '../framework/types';
import type { Shape } from '../generators/apiQuery/inferType';
import type { ApiInput, ApiSettings } from '../generators/apiQuery/model';
import { argsFor, positionalArgs, type Spec } from '../generators/apiQuery/spec';

/* ───────────────────────────── 시나리오 ───────────────────────────── */

export type Scenario = 'ok' | 'slow' | 'shape' | 'empty' | 'html' | '400' | '401' | '404' | '500' | 'network' | 'timeout';

export const SCENARIOS: { id: Scenario; label: string; desc: string }[] = [
  { id: 'ok', label: '정상', desc: '응답 예시를 그대로 돌려줍니다' },
  { id: 'slow', label: '느린 응답', desc: '1.5초 뒤 정상 응답' },
  { id: 'shape', label: '구조 다름', desc: '필드 하나를 빼고, 숫자 필드를 문자열로 바꿔 돌려줍니다' },
  { id: 'empty', label: '빈 응답', desc: '204 No Content (본문 없음)' },
  { id: 'html', label: 'HTML 응답', desc: '200 이지만 JSON 대신 HTML (로그인 페이지 · 프록시 오류 페이지 등)' },
  { id: '400', label: '400', desc: '잘못된 요청' },
  { id: '401', label: '401', desc: '인증 필요 (로그인 만료 · 토큰 없음)' },
  { id: '404', label: '404', desc: '경로 또는 데이터 없음' },
  { id: '500', label: '500', desc: '서버 내부 오류' },
  { id: 'network', label: '네트워크 오류', desc: '서버에 연결하지 못함 (서버 꺼짐 · 주소 틀림 · CORS 차단)' },
  { id: 'timeout', label: '시간 초과', desc: `응답이 오지 않음 (테스트용 ky 시간 제한 ${3}초)` },
];

const STATUS_TEXT: Record<number, string> = { 200: 'OK', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 404: 'Not Found', 500: 'Internal Server Error' };
const KY_TIMEOUT = 3000;
const RUNNER_TIMEOUT = 6000;

/* ───────────────────────────── 결과 타입 ───────────────────────────── */

export interface Exchange {
  method: string;
  url: string;
  reqHeaders: [string, string][];
  reqBody: string | null;
  status?: number;
  statusText?: string;
  resHeaders?: [string, string][];
  resBody?: string;
  /** 연결 자체가 실패한 경우 */
  failed?: string;
  ms: number;
}

export type ErrorCategory = 'http' | 'network' | 'timeout' | 'parse' | 'code' | 'runner' | 'unknown';

export interface ErrorInfo {
  /** 실제로 던져진 오류 타입 (HTTPError, TimeoutError, TypeError …) */
  name: string;
  message: string;
  category: ErrorCategory;
  title: string;
  causes: string[];
  status?: number;
  serverBody?: string;
  /** 화면에서 처리하는 예시 코드 */
  handling: string;
}

export interface TypeRow {
  path: string;
  expected: string;
  actual: string;
  status: 'ok' | 'missing' | 'type' | 'extra';
}

export interface InvalidateRow {
  fn: string;
  key: unknown;
  invalidated: boolean;
}

export interface RunResult {
  at: number;
  api: string;
  level: number;
  scenario: Scenario | 'real';
  kind: 'query' | 'mutation';
  ok: boolean;
  ms: number;
  exchanges: Exchange[];
  hasData: boolean;
  data?: unknown;
  error?: ErrorInfo;
  /** React Query 쪽 정보 */
  queryKey?: unknown;
  mutationKey?: unknown;
  rqStatus?: string;
  failureCount?: number;
  invalidated?: InvalidateRow[];
  /** L5 응답 구조 경고 (warnShape) */
  warns: string[];
  /** 응답 타입 검사 (기대 타입이 있을 때) */
  expectedType?: string;
  typeRows?: TypeRow[];
  /** 실행 순서 기록 */
  steps: string[];
}

export interface RunOptions {
  files: OutputFile[];
  settings: ApiSettings;
  level: number;
  spec: Spec;
  input: ApiInput;
  /** 함께 쌓인 API (무효화 대상 확인 · 목 응답 라우팅) */
  all: { input: ApiInput; spec: Spec }[];
  /** 이름 → 값 (path · query · body 행 · enabledBy), body = 본문 JSON 값 */
  values: Record<string, unknown>;
  mode: 'mock' | 'real';
  scenario: Scenario;
  baseUrl: string;
  headers: Record<string, string>;
}

/* ───────────────────────────── 코드 실행 ───────────────────────────── */

const norm = (p: string) => {
  const out: string[] = [];
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') out.pop();
    else out.push(seg);
  }
  return out.join('/');
};
const dirOf = (p: string) => p.split('/').slice(0, -1).join('/');
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const moduleOf = (importLine: string) => importLine.match(/from\s+['"]([^'"]+)['"]/)?.[1] ?? '';

/** 생성 파일을 모듈처럼 불러온다 */
function makeLoader(files: OutputFile[], settings: ApiSettings, externals: Record<string, unknown>, sandbox: { fetch: typeof fetch; console: Console; alert: (m?: unknown) => void }) {
  const sources = new Map(files.map((f) => [f.path, f.code]));
  const cache = new Map<string, { exports: Record<string, unknown> }>();
  const typesRe = new RegExp(`^${escapeRe(settings.typesImportPath).replace(escapeRe('{domain}'), '([\\w-]+)')}$`);

  const resolve = (from: string, spec: string): string | null => {
    if (spec === settings.apiImportPath) return 'api/index.ts';
    const t = spec.match(typesRe);
    if (t && !spec.startsWith('.')) return `model/${t[1]}.types.ts`;
    if (!spec.startsWith('.')) return null;
    const base = norm(`${dirOf(from)}/${spec}`);
    for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`]) if (sources.has(c)) return c;
    return null;
  };

  const load = (path: string): Record<string, unknown> => {
    const hit = cache.get(path);
    if (hit) return hit.exports;
    const mod = { exports: {} as Record<string, unknown> };
    cache.set(path, mod);
    const { code } = transform(sources.get(path)!, {
      transforms: ['typescript', 'imports', 'jsx'],
      jsxRuntime: 'automatic',
      production: true,
      filePath: path,
    });
    const req = (spec: string) => {
      if (spec in externals) return externals[spec];
      const r = resolve(path, spec);
      if (!r) throw new Error(`${path}: 불러올 수 없는 모듈 "${spec}"`);
      return load(r);
    };
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const fn = new Function('require', 'exports', 'module', 'process', 'fetch', 'console', 'alert', code);
    fn(req, mod.exports, mod, { env: {} }, sandbox.fetch, sandbox.console, sandbox.alert);
    return mod.exports;
  };
  return { load, has: (p: string) => sources.has(p) };
}

/* ───────────────────────────── 목 서버 ───────────────────────────── */

const MOCK_ORIGIN = 'http://mock.server';
const delay = (ms: number, signal?: AbortSignal | null) =>
  new Promise<void>((res, rej) => {
    const t = setTimeout(res, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      rej(new DOMException('요청이 취소되었습니다', 'AbortError'));
    });
  });

/** 응답 구조를 일부러 망가뜨린다: 첫 필드 삭제 + 첫 숫자 필드를 문자열로 */
function breakShape(v: unknown): unknown {
  if (Array.isArray(v)) return v.length ? [breakShape(v[0]), ...v.slice(1)] : [{ unexpected: true }];
  if (v && typeof v === 'object') {
    const o = { ...(v as Record<string, unknown>) };
    const keys = Object.keys(o);
    if (keys.length) delete o[keys[0]];
    const num = keys.slice(1).find((k) => typeof o[k] === 'number');
    if (num) o[num] = String(o[num]);
    else if (keys.length < 2) o.unexpected = true;
    return o;
  }
  return { unexpected: true };
}

function mockBody(input: ApiInput, spec: Spec, scenario: Scenario): string {
  const ex = input.responseExample.trim() || (spec.respKind === 'json' ? '{"ok":true}' : '');
  if (scenario !== 'shape') return ex;
  try {
    const parsed = JSON.parse(ex);
    if (spec.wrapper && parsed && typeof parsed === 'object') {
      const key = spec.wrapper.key;
      return JSON.stringify({ ...parsed, [key]: breakShape((parsed as Record<string, unknown>)[key]) });
    }
    return JSON.stringify(breakShape(parsed));
  } catch {
    return JSON.stringify({ unexpected: true });
  }
}

const jsonHeaders = { 'content-type': 'application/json; charset=utf-8' };

async function mockRespond(req: Request, scenario: Scenario, routes: { method: string; re: RegExp; body: (s: Scenario) => string }[]): Promise<Response> {
  const path = new URL(req.url).pathname;
  const route = routes.find((r) => r.method === req.method && r.re.test(path));
  const make = (status: number, body: string | null, headers: Record<string, string> = jsonHeaders) =>
    new Response(body, { status, statusText: STATUS_TEXT[status] ?? '', headers });

  switch (scenario) {
    case 'network':
      await delay(150, req.signal);
      throw new TypeError('Failed to fetch');
    case 'timeout':
      await delay(60_000, req.signal);
      return make(200, '{}');
    case 'slow':
      await delay(1500, req.signal);
      break;
    case 'empty':
      return make(204, null, {});
    case 'html':
      return make(200, '<!DOCTYPE html>\n<html><head><title>로그인</title></head><body><h1>로그인이 필요합니다</h1></body></html>', { 'content-type': 'text/html; charset=utf-8' });
    case '400':
    case '401':
    case '404':
    case '500': {
      const status = Number(scenario);
      const msg = { 400: '요청 값이 올바르지 않습니다.', 401: '로그인이 필요합니다.', 404: '요청한 데이터를 찾을 수 없습니다.', 500: '서버에서 오류가 발생했습니다.' }[status];
      return make(status, JSON.stringify({ code: status, message: msg }));
    }
  }
  if (!route) return make(404, JSON.stringify({ code: 404, message: `목 서버에 ${req.method} ${path} 경로가 없습니다.` }));
  const body = route.body(scenario);
  if (!body) return make(204, null, {});
  let isJson = true;
  try {
    JSON.parse(body);
  } catch {
    isJson = false;
  }
  return make(200, body, isJson ? jsonHeaders : { 'content-type': 'text/plain; charset=utf-8' });
}

/* ───────────────────────────── 오류 분류 ───────────────────────────── */

const STATUS_CAUSE: Record<number, string> = {
  400: '보낸 값이 서버 규칙에 맞지 않습니다. 필수값 · 형식 · 범위를 확인하세요.',
  401: '로그인이 필요하거나 토큰이 만료되었습니다. Authorization 헤더를 확인하세요.',
  403: '권한이 없는 사용자입니다.',
  404: '주소(경로)가 틀렸거나 해당 데이터가 없습니다. prefix 제거 설정과 path 파라미터 값을 확인하세요.',
  409: '데이터가 이미 있거나 상태가 충돌합니다.',
  500: '서버 내부 오류입니다. 서버 로그를 확인하세요.',
};

async function classify(e: unknown, level: number): Promise<ErrorInfo> {
  const err = e as Error & { response?: Response };
  const name = err?.name ?? typeof e;
  const message = err?.message ?? String(e);

  if (name === 'HTTPError' && err.response) {
    const status = err.response.status;
    let serverBody = '';
    try {
      serverBody = await err.response.clone().text();
    } catch {
      /* 이미 읽힘 */
    }
    return {
      name,
      message,
      category: 'http',
      status,
      serverBody,
      title: `HTTP ${status} 오류 — ky 가 HTTPError 를 던졌습니다`,
      causes: [STATUS_CAUSE[status] ?? (status >= 500 ? '서버 오류입니다.' : '요청이 거절되었습니다.'), 'ky 는 2xx 가 아닌 응답을 모두 HTTPError 로 던집니다. 훅에서는 isError = true, error 에 이 오류가 들어갑니다.'],
      handling: `import { HTTPError } from 'ky';

const { data, error, isError } = useXxx(...);
if (isError) {
  if (error instanceof HTTPError && error.response.status === ${status}) {
    const body = await error.response.json(); // 서버가 보낸 오류 본문
    // 예: 로그인 페이지로 이동 / 안내 메시지
  }
}`,
    };
  }
  const l1 = message.match(/^요청 실패: (\d{3})/);
  if (l1) {
    const status = Number(l1[1]);
    return {
      name,
      message,
      category: 'http',
      status,
      title: `HTTP ${status} 오류 — 생성 코드(L1 fetch)가 Error 를 던졌습니다`,
      causes: [STATUS_CAUSE[status] ?? '요청이 거절되었습니다.', 'L1 은 fetch 를 직접 쓰기 때문에 res.ok 가 아니면 "요청 실패: 상태코드" 메시지로 Error 를 던집니다. 서버 오류 본문은 버려집니다.'],
      handling: `const { error, isError } = useQuery(...);
if (isError) console.log(error.message); // "요청 실패: ${status}"`,
    };
  }
  if (name === 'TimeoutError')
    return {
      name,
      message,
      category: 'timeout',
      title: '시간 초과 — ky 가 TimeoutError 를 던졌습니다',
      causes: [`정해진 시간(테스트에서는 ${KY_TIMEOUT / 1000}초, ky 기본 10초) 안에 응답이 오지 않았습니다.`, '서버가 느리거나 멈춘 경우입니다. apiClient 의 timeout 설정을 확인하세요.'],
      handling: `import { TimeoutError } from 'ky';

if (error instanceof TimeoutError) {
  // 예: "잠시 후 다시 시도해 주세요" 안내 + refetch 버튼
}`,
    };
  if (name === 'RunnerTimeout')
    return {
      name: '시간 제한 없음',
      message,
      category: 'runner',
      title: `응답이 ${RUNNER_TIMEOUT / 1000}초 넘게 오지 않아 테스트를 중단했습니다`,
      causes: [level === 1 ? 'L1 은 fetch 를 직접 써서 시간 제한이 없습니다. 실제 화면에서는 로딩 상태가 계속 유지됩니다.' : '요청이 끝나지 않았습니다.', '시간 제한이 필요하면 AbortSignal.timeout(ms) 를 fetch 에 넘기거나 ky(L2 이상)를 쓰세요.'],
      handling: `fetch(url, { signal: AbortSignal.timeout(10_000) });`,
    };
  if (name === 'AbortError')
    return { name, message, category: 'network', title: '요청이 취소되었습니다 (AbortError)', causes: ['컴포넌트가 사라지거나 queryKey 가 바뀌면 React Query 가 이전 요청을 취소합니다.'], handling: '// 보통 따로 처리할 필요 없음' };
  if (name === 'TypeError' && /fetch|network|load failed|게이트/i.test(message))
    return {
      name,
      message,
      category: 'network',
      title: '네트워크 오류 — 서버에 연결하지 못했습니다 (TypeError)',
      causes: ['서버가 꺼져 있거나 주소(포트)가 틀렸습니다.', '브라우저가 CORS 로 막은 경우에도 똑같이 "Failed to fetch" 로만 보입니다. 개발자도구 콘솔에서 CORS 메시지를 확인하세요.', 'HTTPError 와 달리 error.response 가 없습니다.'],
      handling: `if (error instanceof TypeError) {
  // 예: "네트워크 연결을 확인해 주세요"
}`,
    };
  if (name === 'SyntaxError')
    return {
      name,
      message,
      category: 'parse',
      title: '응답을 JSON 으로 읽지 못했습니다 (SyntaxError)',
      causes: ['서버가 JSON 이 아닌 HTML(로그인 페이지 · 프록시 오류 페이지)이나 빈 본문을 보냈습니다.', '상태코드가 200 이라 HTTPError 가 아니라 JSON 파싱 단계에서 실패합니다.'],
      handling: `if (error instanceof SyntaxError) {
  // 응답 형식 오류 — 로그인 만료로 HTML 이 온 경우가 많음
}`,
    };
  if (/Query data cannot be undefined/.test(message))
    return { name, message, category: 'code', title: '조회 결과가 undefined 입니다', causes: ['React Query 는 queryFn 이 undefined 를 돌려주면 오류로 처리합니다. 응답이 비어 있는 API 인지 확인하세요.'], handling: '' };
  return {
    name,
    message,
    category: name === 'TypeError' ? 'code' : 'unknown',
    title: name === 'TypeError' ? `응답을 처리하는 코드에서 오류가 났습니다 (${name})` : `오류 (${name})`,
    causes: name === 'TypeError' ? ['응답 구조가 예상과 달라 생성 코드가 없는 값을 읽으려 했을 수 있습니다. (예: 공통 래퍼가 없는데 result.data 를 읽음)'] : [],
    handling: '',
  };
}

/* ───────────────────────────── 타입 검사 ───────────────────────────── */

const describeShape = (s: Shape): string => {
  switch (s.kind) {
    case 'prim':
      return s.t;
    case 'null':
      return 'null';
    case 'unknown':
      return 'unknown';
    case 'array':
      return `${s.item.kind === 'union' ? `(${describeShape(s.item)})` : describeShape(s.item)}[]`;
    case 'object':
      return 'object';
    case 'union':
      return s.options.map(describeShape).join(' | ');
  }
};
const describeValue = (v: unknown): string => {
  if (v === null) return 'null';
  if (Array.isArray(v)) return `array(${v.length})`;
  if (typeof v === 'string') return `string "${v.length > 24 ? `${v.slice(0, 24)}…` : v}"`;
  if (typeof v === 'object') return 'object';
  if (typeof v === 'undefined') return '없음';
  return `${typeof v} ${String(v)}`;
};

function matches(s: Shape, v: unknown): boolean {
  const rows: TypeRow[] = [];
  walk(s, v, '', rows, false);
  return !rows.some((r) => r.status === 'missing' || r.status === 'type');
}

function walk(s: Shape, v: unknown, path: string, rows: TypeRow[], record = true) {
  const add = (status: TypeRow['status'], expected = describeShape(s)) => rows.push({ path: path || '(응답 전체)', expected, actual: describeValue(v), status });
  switch (s.kind) {
    case 'unknown':
      if (record) add('ok');
      return;
    case 'null':
      add(v === null ? 'ok' : 'type');
      return;
    case 'prim':
      add(typeof v === s.t ? 'ok' : 'type');
      return;
    case 'union': {
      const hit = s.options.find((o) => matches(o, v));
      if (!hit) add('type');
      else if (hit.kind === 'object' || hit.kind === 'array') walk(hit, v, path, rows, record);
      else add('ok');
      return;
    }
    case 'array':
      if (!Array.isArray(v)) {
        add('type');
        return;
      }
      if (record) add('ok');
      v.forEach((item, i) => {
        const sub: TypeRow[] = [];
        walk(s.item, item, `${path}[${i}]`, sub, i === 0);
        rows.push(...(i === 0 ? sub : sub.filter((r) => r.status !== 'ok')));
      });
      return;
    case 'object': {
      if (!v || typeof v !== 'object' || Array.isArray(v)) {
        add('type');
        return;
      }
      if (record && path) add('ok');
      const o = v as Record<string, unknown>;
      for (const f of s.fields) {
        const p = path ? `${path}.${f.key}` : f.key;
        if (!(f.key in o) || o[f.key] === undefined) {
          if (!f.optional) rows.push({ path: p, expected: describeShape(f.shape), actual: '없음', status: 'missing' });
          else if (record) rows.push({ path: p, expected: `${describeShape(f.shape)} (선택)`, actual: '없음', status: 'ok' });
          continue;
        }
        walk(f.shape, o[f.key], p, rows, record);
      }
      for (const k of Object.keys(o))
        if (!s.fields.some((f) => f.key === k)) rows.push({ path: path ? `${path}.${k}` : k, expected: '(타입에 없음)', actual: describeValue(o[k]), status: 'extra' });
      return;
    }
  }
}

export function checkType(s: Shape, v: unknown): TypeRow[] {
  const rows: TypeRow[] = [];
  walk(s, v, '', rows);
  return rows;
}

/* ───────────────────────────── 인자 만들기 ───────────────────────────── */

function paramsObj(s: Spec, v: Record<string, unknown>) {
  if (!s.paramsArgType) return undefined;
  const pq = [...s.pathParams, ...s.queryParams];
  const pick = (names: string[]) => Object.fromEntries(names.filter((n) => v[n] !== undefined).map((n) => [n, v[n]]));
  if (!pq.length) {
    if (s.bodyMode === 'exampleWhole') return { body: v.body };
    if (s.bodyMode === 'rows') return pick(s.bodyRows.map((r) => r.name));
    return v.body;
  }
  const o: Record<string, unknown> = pick(pq.map((r) => r.name));
  if (s.bodyMode === 'rows') Object.assign(o, pick(s.bodyRows.map((r) => r.name)));
  else if (s.bodyMode === 'exampleFields') Object.assign(o, v.body as object);
  else if (s.bodyMode === 'exampleWhole') o.body = v.body;
  return o;
}

const enabledExtra = (s: Spec) => (s.enabledBy ? [{ name: s.enabledBy, type: 'string', optional: false }] : []);

function queryHookArgs(s: Spec, level: number, v: Record<string, unknown>): unknown[] {
  if (level === 1) return [Object.fromEntries(positionalArgs(s, enabledExtra(s)).map((a) => [a.name, v[a.name]]))];
  const list = level >= 4 ? argsFor(s, enabledExtra(s)) : positionalArgs(s, enabledExtra(s));
  return list.map((a) => (a.name === 'params' ? paramsObj(s, v) : v[a.name]));
}

function mutationVars(s: Spec, level: number, v: Record<string, unknown>): unknown {
  if (level >= 4) return paramsObj(s, v);
  const args = positionalArgs(s);
  if (!args.length) return undefined;
  if (args.length === 1) return v[args[0].name];
  return Object.fromEntries(args.map((a) => [a.name, v[a.name]]));
}

const entryName = (s: Spec, level: number) =>
  level === 1 ? `${s.hookName.replace(/^use/, '').replace(/Mutation$/, '')}Example` : s.hookName;

/** 다른 API 의 값 이름이 겹치면 그 값을, 없으면 기본 예시값 */
export function defaultValue(type: string): unknown {
  if (type === 'number[]') return [1, 2];
  if (type === 'string[]') return ['a', 'b'];
  if (type === 'number') return 1;
  if (type === 'boolean') return true;
  return 'test';
}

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
    re: new RegExp(`^${spec.rawPath.replace(/\{[^}]+\}/g, '[^/]+')}$`),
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
    useQuery: hookResult('query'),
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
