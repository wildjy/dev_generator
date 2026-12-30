/** 모든 도메인이 같이 쓰는 파일 — 요청 읽기 · 목 서버 · 테스트 준비 · 도구 설정 */
import type { Level } from '@/shared/lib/generator';
import type { MockWay, Runner } from '../model/types';

/** 보낸 요청을 비교하기 쉬운 모양으로 */
export const REQUEST_FILE = `/** 보낸 요청 — 테스트가 비교하기 쉬운 모양 */
export interface SentRequest {
  method: string;
  path: string;
  /** 같은 이름이 여럿이면 배열 */
  query: Record<string, string | string[]>;
  /** JSON 은 그대로, FormData 는 이름 → 글자 (파일은 파일 이름), 없으면 undefined */
  body: unknown;
}

const add = (out: SentRequest['query'], key: string, value: string) => {
  const old = out[key];
  out[key] = old === undefined ? value : [old, value].flat();
};

export async function readRequest(request: Request): Promise<SentRequest> {
  const url = new URL(request.url);
  const query: SentRequest['query'] = {};
  url.searchParams.forEach((value, key) => add(query, key, value));

  const type = request.headers.get('content-type') ?? '';
  let body: unknown;
  if (type.includes('multipart/form-data')) {
    const fields: SentRequest['query'] = {};
    (await request.clone().formData()).forEach((value, key) => add(fields, key, typeof value === 'string' ? value : value.name));
    body = fields;
  } else {
    const text = await request.clone().text();
    body = text && type.includes('json') ? JSON.parse(text) : text || undefined;
  }
  return { method: request.method, path: url.pathname, query, body };
}
`;

/** 보낸 본문을 끝까지 받는다 (MSW) — 요청은 뒤에서 다시 읽을 수 있게 복사본으로 */
export const RECEIVE = 'await request.clone().arrayBuffer();';

/** L4+ — 필수 값 검사 */
export const checkFile = (way: MockWay) => `${way === 'msw' ? "import { HttpResponse } from 'msw';\n" : ''}import { readRequest } from './request';

const isEmpty = (value: unknown) => value === undefined || value === null || value === '';

/** 필수 값이 빠졌으면 400 응답, 다 있으면 null */
export async function checkRequired(request: Request, required: { query?: string[]; body?: string[] }): Promise<Response | null> {
  const { query, body } = await readRequest(request);
  const fields = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const missing = [...(required.query ?? []).filter((name) => isEmpty(query[name])), ...(required.body ?? []).filter((name) => isEmpty(fields[name]))];
  return missing.length ? ${way === 'msw' ? 'HttpResponse' : 'Response'}.json({ message: \`필수 값이 없습니다: \${missing.join(', ')}\` }, { status: 400 }) : null;
}
`;

/** L5 — 상황 스위치 */
export const SCENARIO_FILE = `/**
 * 개발 화면에서 상황 만들기 — 값을 바꾸면 다음 요청부터 적용된다.
 *   scenario.delayMs = 2000;             모든 응답을 2초 늦게 (불러오는 중 화면)
 *   scenario.fail.fetchProducts = 500;     그 API 만 오류로 (함수 이름 → HTTP 상태)
 */
export const scenario: { delayMs: number; fail: Record<string, number> } = { delayMs: 0, fail: {} };

export const resetScenario = () => {
  scenario.delayMs = 0;
  scenario.fail = {};
};

/** 요청 처리마다 감싼다 — 지연 · 오류를 먼저 적용하고 원래 응답을 돌려준다 */
export async function play(name: string, reply: () => Response | Promise<Response>): Promise<Response> {
  if (scenario.delayMs) await new Promise((done) => setTimeout(done, scenario.delayMs));
  const status = scenario.fail[name];
  if (status) return new Response(JSON.stringify({ message: \`\${name} 목 오류\` }), { status, headers: { 'Content-Type': 'application/json' } });
  return reply();
}
`;

/** fetch 대역 — 요청 처리 한 개의 모양 */
export const ROUTE_FILE = `/** 요청 처리 한 개 — path 의 :이름 은 아무 값이나 받는다 */
export interface MockRoute {
  method: string;
  path: string | RegExp;
  reply: (info: { request: Request }) => Response | Promise<Response>;
}

const escape = (text: string) => text.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
const toRegExp = (path: string) => new RegExp(\`\${path.split('/').map((part) => (part.startsWith(':') ? '[^/]+' : escape(part))).join('/')}$\`);

/** 메서드 · 주소가 맞는 첫 요청 처리 (서버 주소와 앞에 붙는 경로는 보지 않는다) */
export const findRoute = (routes: MockRoute[], request: Request): MockRoute | undefined => {
  const { pathname } = new URL(request.url);
  return routes.find((route) => route.method === request.method && (typeof route.path === 'string' ? toRegExp(route.path) : route.path).test(pathname));
};
`;

const TEST_API = (reset: string) => `/** 마지막으로 보낸 요청 (없으면 undefined) */
export const lastRequest = async (): Promise<SentRequest | undefined> => {
  const last = sent.at(-1);
  return last && readRequest(last);
};

/** 테스트마다 처음 상태로 — 바꾼 응답 · 보낸 요청 기록을 지운다 */
export const resetMock = () => {
  sent.length = 0;
${reset}};`;

/** 테스트용 목 서버 — 두 방식이 같은 함수(startMock · resetMock · stopMock · lastRequest · mockError)를 내보내 테스트 코드가 같다 */
export function serverFile(way: MockWay, level: Level): string {
  const scenario = level >= 5;
  const imp = scenario ? "import { resetScenario } from './scenario';\n" : '';
  const resetLine = scenario ? '  resetScenario();\n' : '';
  if (way === 'msw')
    return `import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { handlers } from './handlers';
import { readRequest, type SentRequest } from './request';
${imp}
const server = setupServer(...handlers);
const sent: Request[] = [];
server.events.on('request:start', ({ request }) => {
  sent.push(request.clone());
});

/** 목에 없는 주소로 보내면 테스트가 실패한다 */
export const startMock = () => server.listen({ onUnhandledFrame: 'error' });
export const stopMock = () => server.close();

${TEST_API(`  server.resetHandlers();\n${resetLine}`)}

/** 이 테스트 동안만 오류로 답한다 (보낸 본문을 다 받은 뒤). 5xx 는 ky 가 다시 시도하므로 400 을 기본으로 쓴다 */
export const mockError = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string | RegExp, status = 400) =>
  server.use(
    http[method](typeof path === 'string' ? \`*\${path}\` : path, async ({ request }) => {
      ${RECEIVE}
      return HttpResponse.json({ message: '목 오류' }, { status });
    }),
  );
`;
  return `import { handlers } from './handlers';
import { readRequest, type SentRequest } from './request';
import { findRoute, type MockRoute } from './route';
${imp}
const realFetch = globalThis.fetch;
const sent: Request[] = [];
/** 테스트가 잠시 바꾼 응답 — handlers 보다 먼저 본다 */
const overrides: MockRoute[] = [];

/**
 * 전역 fetch 를 목으로 바꾼다 (ky · fetch 모두). axios 처럼 XMLHttpRequest 를 쓰는 도구는 가로채지 못한다.
 * 목에 없는 주소: 'error' = 실패 (테스트), 'bypass' = 실제 서버로 (개발 화면)
 *   개발 화면에서 쓰기: 앱을 그리기 전에 startMock('bypass') — 배포 코드에 섞이지 않게 개발 환경에서만 import 한다
 */
export const startMock = (unhandled: 'error' | 'bypass' = 'error') => {
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const route = findRoute([...overrides, ...handlers], request);
    if (!route && unhandled === 'bypass') return realFetch(input, init);
    sent.push(request.clone());
    if (!route) throw new Error(\`목에 없는 요청입니다: \${request.method} \${request.url}\`);
    return route.reply({ request });
  };
};
export const stopMock = () => {
  globalThis.fetch = realFetch;
};

${TEST_API(`  overrides.length = 0;\n${resetLine}`)}

/** 이 테스트 동안만 오류로 답한다. 5xx 는 ky 가 다시 시도하므로 400 을 기본으로 쓴다 */
export const mockError = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string | RegExp, status = 400) =>
  overrides.unshift({ method: method.toUpperCase(), path, reply: () => Response.json({ message: '목 오류' }, { status }) });
`;
}

export const BROWSER_FILE = `import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

/**
 * 개발 화면에서 목 쓰기 (테스트에는 필요 없다)
 *   1) npx msw init public/ — public 폴더에 mockServiceWorker.js 를 만든다 (한 번만)
 *   2) 앱을 그리기 전에, 개발 환경에서만:
 *        const { worker } = await import('@/mocks/browser');
 *        await worker.start({ onUnhandledFrame: 'bypass' });
 */
export const worker = setupWorker(...handlers);
`;

export function setupFile(way: MockWay, runner: Runner): string {
  return `${runner === 'vitest' ? "import { afterAll, afterEach, beforeAll } from 'vitest';\n" : ''}import { resetMock, startMock, stopMock } from './server';

// Node 의 fetch · Request 는 '/api/…' 같은 상대 주소를 받지 못한다 — 브라우저처럼 기준 주소를 붙인다
const BASE_URL = 'http://localhost';
const absolute = (input: RequestInfo | URL) => (typeof input === 'string' ? new URL(input, BASE_URL) : input);
const NodeRequest = globalThis.Request;
globalThis.Request = class extends NodeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(absolute(input), init);
  }
};

beforeAll(() => {
  startMock();
${way === 'msw' ? `  const mockedFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => mockedFetch(absolute(input), init);
` : ''}});
afterEach(() => resetMock());
afterAll(() => stopMock());
`;
}

export const wrapperFile = (runner: Runner) => `import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
${runner === 'vitest' ? "import { cleanup } from '@testing-library/react';\n" : ''}import type { ReactNode } from 'react';
${runner === 'vitest' ? "import { afterEach } from 'vitest';\n\nafterEach(() => cleanup());\n" : ''}
/** 훅 테스트용 Provider — 테스트마다 새로 만들어 캐시가 섞이지 않게 한다. 재시도는 끄거나(기본) 기다리지 않는다 */
export function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 }, mutations: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
`;

const install = (way: MockWay, runner: Runner, hooks: boolean) =>
  [
    ...(runner === 'vitest' ? ['vitest', ...(hooks ? ['jsdom'] : [])] : ['jest', '@types/jest', '@swc/core', '@swc/jest', ...(hooks ? ['jest-environment-jsdom'] : [])]),
    ...(hooks ? ['@testing-library/react', '@testing-library/dom'] : []),
    ...(way === 'msw' ? ['msw@3'] : []),
  ].join(' ');

/** src = '@' 별칭이 가리키는 폴더 (평면 구조는 루트) */
export function configFiles(way: MockWay, runner: Runner, hooks: boolean, setupPath: string, src: string): { path: string; code: string }[] {
  const head = `설치: npm i -D ${install(way, runner, hooks)}`;
  if (runner === 'vitest')
    return [
      {
        path: 'vitest.config.ts',
        code: `import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// ${head}
// 이미 vite.config.ts 가 있으면 그 파일에 test 항목만 옮겨도 된다
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./${src}', import.meta.url)) } },
  test: { setupFiles: ['./${setupPath}'] },
});
`,
      },
    ];
  return [
    {
      path: 'jest.config.cjs',
      code: `// ${head}
/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/${setupPath}'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/${src ? `${src}/` : ''}$1' },
  transform: {
    '^.+\\\\.(mjs|[jt]sx?)$': ['@swc/jest', { jsc: { target: 'es2022', parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } } }, module: { type: 'commonjs' } }],
  },
  // Jest 는 node_modules 를 바꾸지 않아 ESM 으로만 나오는 패키지를 읽지 못한다 — 아래 패키지는 바꾼다
  transformIgnorePatterns: ['/node_modules/(?!(${way === 'msw' ? 'ky|msw|@msw|@mswjs|@open-draft|rettime|until-async|cookie' : 'ky'})/)'],
};
`,
    },
    ...(hooks
      ? [
          {
            path: 'jest.environment.cjs',
            code: `const { TestEnvironment } = require('jest-environment-jsdom');

/** 훅 테스트 환경 — jsdom 에 없는 Node 의 통신 기능(fetch · Request · Response …)을 넣는다 */
const NODE_GLOBALS = [
  'fetch', 'Request', 'Response', 'Headers', 'FormData', 'Blob', 'File', 'URL', 'URLSearchParams', 'AbortController', 'AbortSignal',
  'ReadableStream', 'WritableStream', 'TransformStream', 'TextEncoder', 'TextDecoder', 'BroadcastChannel', 'structuredClone',
  'Event', 'EventTarget', 'MessageEvent', 'CloseEvent', 'setImmediate', 'clearImmediate',
];

module.exports = class extends TestEnvironment {
  constructor(...args) {
    super(...args);
    for (const name of NODE_GLOBALS) if (globalThis[name]) this.global[name] = globalThis[name];
  }

  // 패키지의 브라우저용이 아니라 Node 용 파일을 읽는다 (msw/node)
  exportConditions() {
    return ['node', 'node-addons'];
  }
};
`,
          },
        ]
      : []),
  ];
}
