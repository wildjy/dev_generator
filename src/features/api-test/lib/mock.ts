/** 목 서버 — fetch 를 가로채 시나리오대로 응답 */
import type { ApiInput, Spec } from '@/entities/api';
import { jsonHeaders, STATUS_TEXT } from '../model/constants';
import type { Scenario } from '../model/types';

export const delay = (ms: number, signal?: AbortSignal | null) =>
  new Promise<void>((res, rej) => {
    const t = setTimeout(res, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      rej(new DOMException('요청이 취소되었습니다', 'AbortError'));
    });
  });

/** 응답 구조를 일부러 망가뜨린다: 첫 필드 삭제 + 첫 숫자 필드를 문자열로 */
export function breakShape(v: unknown): unknown {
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

/** 경로 틀 → 정규식 조각 ({x} 는 한 칸, 나머지 글자는 그대로) */
const pathPattern = (path: string) =>
  path
    .split(/(\{[^}]+\})/)
    .map((seg) => (seg.startsWith('{') ? '[^/]+' : seg.replace(/[.*+?^$()|[\]\\]/g, '\\$&')))
    .join('');

/**
 * 목 서버가 받아 줄 경로.
 * 생성 코드는 prefixUrl(= origin + stripPrefix) 뒤에 상대경로를 붙여 요청하므로 그 모양(stripPrefix + / + 상대경로)으로 맞춘다.
 * 입력 주소에 prefix 가 없으면 실제 요청 경로가 입력 주소와 달라지기 때문 (예: prefix /shop + 주소 /api/v1/x → /shop/api/v1/x).
 * 입력 주소 그대로(rawPath)도 함께 받는다.
 */
export function routeRegExp(spec: Spec, stripPrefix: string): RegExp {
  const prefix = stripPrefix.trim().replace(/\/+$/, '');
  const base = prefix && !prefix.startsWith('/') ? `/${prefix}` : prefix;
  const requested = `${base}/${spec.relPath}`.replace(/\/+$/, '') || '/';
  return new RegExp(`^(?:${pathPattern(requested)}|${pathPattern(spec.rawPath)})$`);
}

export function mockBody(input: ApiInput, spec: Spec, scenario: Scenario): string {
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

/** 목 서버 경로 하나 — check 는 요청 값이 틀렸을 때 400 본문을 돌려준다 (맞으면 null) */
export interface MockRoute {
  method: string;
  re: RegExp;
  /** 경로 파라미터 개수 — 여러 경로가 맞으면 고정 조각이 많은(파라미터가 적은) 쪽 (/user/login 이 /user/{username} 보다 먼저) */
  params?: number;
  body: (s: Scenario, url: URL, reqBody: string | null) => string;
  /** 파일 · 이미지 응답 (Blob) — 정상 응답으로 자리 표시 이미지(SVG)를 돌려준다 */
  file?: boolean;
  check?: (url: URL, body: string | null) => string | null;
}

/** 요청에 맞는 경로 — 쌓인 순서와 상관없이 가장 구체적인 것 */
export function findRoute<R extends MockRoute>(routes: R[], method: string, path: string): R | undefined {
  let best: R | undefined;
  for (const r of routes) if (r.method === method && r.re.test(path) && (!best || (r.params ?? 0) < (best.params ?? 0))) best = r;
  return best;
}

/** 파일 · 이미지 응답의 목 — 요청 경로를 적은 자리 표시 이미지 (SVG, 외부 파일 없이) */
export function mockImage(path: string): string {
  const label = decodeURIComponent(path).replace(/[<>&"]/g, '').slice(-40);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><rect width="320" height="180" fill="#e8eef7"/><path d="M110 120l30-36 24 28 16-18 30 26z" fill="#9db4d6"/><circle cx="205" cy="62" r="12" fill="#9db4d6"/><text x="160" y="160" font-family="sans-serif" font-size="12" fill="#4a5b78" text-anchor="middle">${label}</text></svg>`;
}

export async function mockRespond(req: Request, scenario: Scenario, routes: MockRoute[]): Promise<Response> {
  const path = new URL(req.url).pathname;
  const route = findRoute(routes, req.method, path);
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
  const url = new URL(req.url);
  // 정상 응답 시나리오에서만 — 요청 값을 API 정보로 검사해 틀리면 실제 서버처럼 400 (오류 시나리오는 위에서 이미 돌려줌)
  const reqBody = ['GET', 'HEAD'].includes(req.method) ? null : await req.clone().text();
  if (route.check && scenario !== 'shape') {
    const bad = route.check(url, reqBody);
    if (bad) return make(400, bad);
  }
  if (route.file) return make(200, mockImage(path), { 'content-type': 'image/svg+xml' });
  const body = route.body(scenario, url, reqBody);
  if (!body) return make(204, null, {});
  let isJson = true;
  try {
    JSON.parse(body);
  } catch {
    isJson = false;
  }
  return make(200, body, isJson ? jsonHeaders : { 'content-type': 'text/plain; charset=utf-8' });
}
