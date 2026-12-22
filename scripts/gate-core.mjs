/**
 * 게이트 중계 — 토큰 · 쿠키 보관 · /__gate/* 처리.
 * 두 곳에서 같이 쓴다:
 *   - scripts/gate.mjs     (npm run gate — 빌드한 dist/index.html 을 띄우는 실사용 게이트)
 *   - vite.config.ts       (npm run dev — 개발 서버에 같은 중계를 붙여, 바로 반영되는 화면에서도 실제 서버 호출)
 *
 * 보안
 *   - 실행할 때마다 새 토큰을 만들어 페이지에만 넣어 준다. 토큰 없는 요청(다른 사이트 등)은 거부
 *   - 출처(Origin)는 이 서버 자신(127.0.0.1 · localhost 의 같은 포트)만 허용
 *   - 쿠키는 메모리에만 있고 서버를 끄면 사라진다
 */
import { randomBytes } from 'node:crypto';

const TIMEOUT_MS = 30_000;
const MAX_BODY = 20 * 1024 * 1024;
const HOP = new Set(['host', 'connection', 'content-length', 'transfer-encoding', 'origin', 'referer', 'cookie', 'accept-encoding', 'keep-alive', 'upgrade', 'te', 'trailer', 'proxy-connection']);

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'cache-control': 'no-store', ...headers });
  res.end(body);
};
const json = (res, status, obj) => send(res, status, JSON.stringify(obj), { 'content-type': 'application/json; charset=utf-8' });

const readBody = (req) =>
  new Promise((ok, fail) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        fail(new Error('본문이 너무 큽니다.'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => ok(Buffer.concat(chunks)));
    req.on('error', fail);
  });

/**
 * 게이트 하나 (토큰 · 쿠키 보관함).
 * @param {{ port?: () => number }} [opts] port: 페이지에 알려 줄 포트 (출처 검사에도 씀)
 */
export function createGate(opts = {}) {
  const token = randomBytes(16).toString('hex');

  /** 호스트 → (쿠키 이름 → 값) */
  const jar = new Map();
  const jarOf = (host) => {
    if (!jar.has(host)) jar.set(host, new Map());
    return jar.get(host);
  };
  const cookieHeader = (host) => [...(jar.get(host) ?? new Map())].map(([k, v]) => `${k}=${v}`).join('; ');
  /** Set-Cookie 한 줄 → 보관 (Max-Age=0 / 지난 Expires 는 삭제) */
  const storeSetCookie = (host, line) => {
    const [pair, ...attrs] = line.split(';');
    const eq = pair.indexOf('=');
    if (eq <= 0) return null;
    const name = pair.slice(0, eq).trim();
    const value = pair.slice(eq + 1).trim();
    const expired = attrs.some((a) => {
      const [k, v = ''] = a.split('=').map((x) => x.trim());
      if (/^max-age$/i.test(k)) return Number(v) <= 0;
      if (/^expires$/i.test(k)) return Date.parse(v) < Date.now();
      return false;
    });
    if (expired || value === '') jarOf(host).delete(name);
    else jarOf(host).set(name, value);
    return name;
  };
  /** "a=1; b=2" 를 통째로 넣기 (브라우저 개발자도구에서 복사한 쿠키) */
  const setCookieString = (host, text) => {
    const m = jarOf(host);
    m.clear();
    for (const part of text.split(';')) {
      const eq = part.indexOf('=');
      if (eq > 0) m.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
    }
  };

  /** 실제 서버 호출 중계 */
  const proxy = async (req, res) => {
    const target = req.headers['x-gate-url'];
    let url;
    try {
      url = new URL(String(target));
      if (!/^https?:$/.test(url.protocol)) throw new Error();
    } catch {
      return json(res, 400, { gateError: 'x-gate-url 에 http(s) 주소가 필요합니다.' });
    }
    const headers = {};
    for (const [k, v] of Object.entries(req.headers)) if (!HOP.has(k) && !k.startsWith('x-gate-') && !k.startsWith('sec-')) headers[k] = v;
    // 쿠키: 게이트 보관분 + 요청에 직접 넣은 x-gate-cookie
    const cookies = [cookieHeader(url.host), req.headers['x-gate-cookie']].filter(Boolean).join('; ');
    if (cookies) headers.cookie = cookies;
    const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await readBody(req);
    const t0 = Date.now();
    try {
      const r = await fetch(url, { method: req.method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
      const stored = r.headers.getSetCookie().map((l) => storeSetCookie(url.host, l)).filter(Boolean);
      const buf = Buffer.from(await r.arrayBuffer());
      const out = {};
      r.headers.forEach((v, k) => {
        if (!['content-encoding', 'content-length', 'transfer-encoding', 'set-cookie', 'connection'].includes(k)) out[k] = v;
      });
      // 중계 주소(/__gate/proxy)는 하나라, 원래 서버의 캐시 허용(max-age 등)을 넘기면 브라우저가 다른 주소의 응답을 돌려쓴다
      delete out.expires;
      out['cache-control'] = 'no-store';
      out['x-gate-ms'] = String(Date.now() - t0);
      if (stored.length) out['x-gate-stored-cookies'] = stored.join(',');
      console.log(`  [게이트] ${req.method} ${url.href} → ${r.status} (${Date.now() - t0}ms)${stored.length ? ` · 쿠키 보관: ${stored.join(', ')}` : ''}`);
      send(res, r.status, buf, out);
    } catch (e) {
      const timeout = e?.name === 'TimeoutError';
      console.log(`  [게이트] ${req.method} ${url.href} → 연결 실패 (${e?.cause?.code ?? e?.name})`);
      json(res, 502, {
        gateError: timeout ? `서버가 ${TIMEOUT_MS / 1000}초 동안 응답하지 않았습니다.` : `서버에 연결하지 못했습니다: ${e?.cause?.code ?? e?.message}`,
        code: e?.cause?.code ?? e?.name,
      });
    }
  };

  const port = () => (opts.port ? opts.port() : 0);
  /** 출처 허용 — 이 서버 자신만 (127.0.0.1 · localhost, 같은 포트). Origin 이 없으면(같은 출처 GET 등) 허용 */
  const originOk = (req) => {
    const origin = req.headers.origin;
    return !origin || origin === `http://127.0.0.1:${port()}` || origin === `http://localhost:${port()}`;
  };
  const script = () => `<script>window.__GATE__=${JSON.stringify({ token, port: port(), version: 1 })}</script>`;

  return {
    token,
    /** 페이지에 넣을 스크립트 — window.__GATE__ (토큰) */
    script,
    /** HTML 의 <head> 바로 뒤에 게이트 정보 넣기 */
    inject: (html) => html.replace(/<head>/i, (m) => m + script()),
    /**
     * /__gate/* 요청 처리. 게이트 경로가 아니면 false 를 돌려준다 (다음 처리기로).
     * @returns {Promise<boolean>}
     */
    handle: async (req, res) => {
      const u = new URL(req.url ?? '/', 'http://gate.local');
      if (!u.pathname.startsWith('/__gate/')) return false;
      try {
        // 게이트 API: 페이지가 받은 토큰이 있어야 한다
        if (req.headers['x-gate-token'] !== token) return json(res, 403, { gateError: '게이트 토큰이 맞지 않습니다. 페이지를 새로고침하세요.' }), true;
        if (!originOk(req)) return json(res, 403, { gateError: '허용되지 않은 출처입니다.' }), true;

        if (u.pathname === '/__gate/status') {
          json(res, 200, { ok: true, version: 1, cookies: [...jar].map(([host, m]) => ({ host, names: [...m.keys()] })) });
          return true;
        }
        if (u.pathname === '/__gate/cookie' && req.method === 'POST') {
          const { url, cookie } = JSON.parse((await readBody(req)).toString('utf8') || '{}');
          const host = new URL(url).host;
          if (cookie == null || cookie === '') jar.delete(host);
          else setCookieString(host, String(cookie));
          json(res, 200, { ok: true, host, names: [...(jar.get(host) ?? new Map()).keys()] });
          return true;
        }
        if (u.pathname === '/__gate/proxy') {
          await proxy(req, res);
          return true;
        }
        json(res, 404, { gateError: `알 수 없는 게이트 경로: ${u.pathname}` });
      } catch (e) {
        json(res, 500, { gateError: e?.message ?? String(e) });
      }
      return true;
    },
  };
}

export { send, json };
