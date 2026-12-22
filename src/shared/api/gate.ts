/**
 * 게이트(scripts/gate.mjs) 연결.
 * 페이지를 `npm run gate` 또는 `npm run dev`(vite.config.ts 의 devGate) 로 열면 window.__GATE__ 에 토큰이 들어 있고,
 * 그때만 실제 서버 호출을 게이트로 중계한다 (CORS · 쿠키 문제 없음).
 */
interface GateInfo {
  token: string;
  port: number;
  version: number;
}

declare global {
  interface Window {
    __GATE__?: GateInfo;
  }
}

export const gateInfo = (): GateInfo | undefined => (typeof window !== 'undefined' ? window.__GATE__ : undefined);
export const hasGate = () => !!gateInfo();

/** 게이트 자체 오류(연결 실패 등)는 응답 본문 gateError 로 온다 */
export class GateError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = 'GateError';
  }
}

const gateHeaders = (extra?: HeadersInit) => {
  const h = new Headers(extra);
  h.set('x-gate-token', gateInfo()?.token ?? '');
  return h;
};

/**
 * fetch 와 같은 모양으로 게이트를 거쳐 호출한다.
 * 게이트 자체 오류(연결 실패 502 · 토큰 만료 403 등 — 중계한 응답에 붙는 x-gate-ms 가 없음)면 브라우저 fetch 처럼 TypeError 를 던진다.
 */
export async function gateFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const req = new Request(input, init);
  const headers = gateHeaders(req.headers);
  headers.set('x-gate-url', req.url);
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await req.arrayBuffer();
  // 모든 요청이 같은 주소로 가므로 브라우저 캐시를 쓰지 않는다 (다른 서버의 응답이 돌아옴)
  const res = await fetch('/__gate/proxy', { method: req.method, headers, body, signal: req.signal, cache: 'no-store' });
  if (!res.ok && !res.headers.has('x-gate-ms')) {
    const data = await res
      .clone()
      .json()
      .catch(() => null);
    if (data?.gateError) throw new TypeError(`게이트: ${data.gateError}`);
  }
  // 응답 URL 을 원래 주소로 보이게 (ky 등은 response.url 을 크게 쓰지 않지만 기록용)
  Object.defineProperty(res, 'url', { value: req.url });
  return res;
}

export interface GateStatus {
  ok: boolean;
  cookies: { host: string; names: string[] }[];
}

export async function gateStatus(): Promise<GateStatus | null> {
  if (!hasGate()) return null;
  try {
    const r = await fetch('/__gate/status', { headers: gateHeaders() });
    return r.ok ? ((await r.json()) as GateStatus) : null;
  } catch {
    return null;
  }
}

/** 호스트의 쿠키를 통째로 지정 ("a=1; b=2"), 빈 문자열이면 비움 */
export async function gateSetCookie(url: string, cookie: string): Promise<string[]> {
  const r = await fetch('/__gate/cookie', {
    method: 'POST',
    headers: gateHeaders({ 'content-type': 'application/json' }),
    body: JSON.stringify({ url, cookie }),
  });
  const data = await r.json();
  if (!r.ok) throw new GateError(data.gateError ?? '쿠키 설정 실패');
  return data.names as string[];
}
