#!/usr/bin/env node
/**
 * 게이트 — 프레임 페이지와 실제 서버(Swagger · API) 사이의 로컬 중계 서버.
 *
 *   npm run gate            → http://127.0.0.1:5180 에서 프레임 페이지 열기
 *   GATE_PORT=5190 npm run gate
 *
 * 하는 일
 *   - dist/index.html 을 localhost 로 열어 준다 (file:// 은 다른 서버를 부를 수 없음)
 *   - /__gate/proxy : 페이지 대신 서버를 호출한다 → CORS 제약 없음
 *   - 서버가 준 쿠키(Set-Cookie)를 호스트별로 보관해 다음 요청에 붙인다 → 로그인 유지
 *
 * 보안
 *   - 127.0.0.1 에만 열린다 (같은 PC 에서만 접속)
 *   - 실행할 때마다 새 토큰을 만들어 페이지에만 넣어 준다. 토큰 없는 요청(다른 사이트 등)은 거부
 *   - 쿠키는 메모리에만 있고 게이트를 끄면 사라진다
 */
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const PORT = Number(process.env.GATE_PORT) || 5180;
const HOST = '127.0.0.1';
const TOKEN = randomBytes(16).toString('hex');
const TIMEOUT_MS = 30_000;
const MAX_BODY = 20 * 1024 * 1024;

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html 이 없습니다. 먼저 npm run build 를 실행하세요.');
  process.exit(1);
}

/** 호스트 → (쿠키 이름 → 값) */
const jar = new Map();
const jarOf = (host) => {
  if (!jar.has(host)) jar.set(host, new Map());
  return jar.get(host);
};
const cookieHeader = (host) => [...(jar.get(host) ?? new Map())].map(([k, v]) => `${k}=${v}`).join('; ');
/** Set-Cookie 한 줄 → 보관 (Max-Age=0 / 지난 Expires 는 삭제) */
function storeSetCookie(host, line) {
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
}
/** "a=1; b=2" 를 통째로 넣기 (브라우저 개발자도구에서 복사한 쿠키) */
function setCookieString(host, text) {
  const m = jarOf(host);
  m.clear();
  for (const part of text.split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) m.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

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

/** 프레임 페이지 (게이트 정보 주입) */
function servePage(res) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const inject = `<script>window.__GATE__=${JSON.stringify({ token: TOKEN, port: PORT, version: 1 })}</script>`;
  send(res, 200, html.replace(/<head>/i, `<head>${inject}`), { 'content-type': MIME['.html'] });
}

function serveStatic(res, urlPath) {
  const rel = normalize(decodeURIComponent(urlPath)).replace(/^([/\\])+/, '');
  const file = join(dist, rel);
  if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) return send(res, 404, 'not found');
  send(res, 200, readFileSync(file), { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
}

const HOP = new Set(['host', 'connection', 'content-length', 'transfer-encoding', 'origin', 'referer', 'cookie', 'accept-encoding', 'keep-alive', 'upgrade', 'te', 'trailer', 'proxy-connection']);

/** 실제 서버 호출 중계 */
async function proxy(req, res) {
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
    out['x-gate-ms'] = String(Date.now() - t0);
    if (stored.length) out['x-gate-stored-cookies'] = stored.join(',');
    console.log(`  ${req.method} ${url.href} → ${r.status} (${Date.now() - t0}ms)${stored.length ? ` · 쿠키 보관: ${stored.join(', ')}` : ''}`);
    send(res, r.status, buf, out);
  } catch (e) {
    const timeout = e?.name === 'TimeoutError';
    console.log(`  ${req.method} ${url.href} → 연결 실패 (${e?.cause?.code ?? e?.name})`);
    json(res, 502, {
      gateError: timeout ? `서버가 ${TIMEOUT_MS / 1000}초 동안 응답하지 않았습니다.` : `서버에 연결하지 못했습니다: ${e?.cause?.code ?? e?.message}`,
      code: e?.cause?.code ?? e?.name,
    });
  }
}

const server = createServer(async (req, res) => {
  const u = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);
  try {
    if (!u.pathname.startsWith('/__gate/')) {
      if (req.method !== 'GET') return send(res, 405, 'method not allowed');
      if (u.pathname === '/' || u.pathname === '/index.html') return servePage(res);
      return serveStatic(res, u.pathname);
    }
    // 게이트 API: 페이지가 받은 토큰이 있어야 한다
    if (req.headers['x-gate-token'] !== TOKEN) return json(res, 403, { gateError: '게이트 토큰이 맞지 않습니다. 페이지를 새로고침하세요.' });
    const origin = req.headers.origin;
    if (origin && origin !== `http://${HOST}:${PORT}` && origin !== `http://localhost:${PORT}`) return json(res, 403, { gateError: '허용되지 않은 출처입니다.' });

    if (u.pathname === '/__gate/status') {
      return json(res, 200, { ok: true, version: 1, cookies: [...jar].map(([host, m]) => ({ host, names: [...m.keys()] })) });
    }
    if (u.pathname === '/__gate/cookie' && req.method === 'POST') {
      const { url, cookie } = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const host = new URL(url).host;
      if (cookie == null || cookie === '') jar.delete(host);
      else setCookieString(host, String(cookie));
      return json(res, 200, { ok: true, host, names: [...(jar.get(host) ?? new Map()).keys()] });
    }
    if (u.pathname === '/__gate/proxy') return await proxy(req, res);
    json(res, 404, { gateError: `알 수 없는 게이트 경로: ${u.pathname}` });
  } catch (e) {
    json(res, 500, { gateError: e?.message ?? String(e) });
  }
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`포트 ${PORT} 를 이미 쓰고 있습니다. 다른 포트로: GATE_PORT=5190 npm run gate`);
  else console.error(e);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}/`;
  console.log(`게이트 실행 중 → ${url}`);
  console.log('  이 주소로 프레임 페이지를 여세요. (Ctrl+C 로 종료, 보관한 쿠키는 함께 사라집니다)');
  if (process.argv.includes('--open')) {
    const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
    exec(cmd);
  }
});
