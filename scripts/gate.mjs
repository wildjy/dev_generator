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
 *   중계 · 토큰 · 쿠키는 gate-core.mjs — 개발 서버(npm run dev, vite.config.ts)도 같은 중계를 쓴다.
 *   페이지는 요청마다 dist/index.html 을 새로 읽는다 → 게이트를 켠 채 npm run build 후 새로고침하면 반영.
 *
 * 보안
 *   - 127.0.0.1 에만 열린다 (같은 PC 에서만 접속)
 *   - 실행할 때마다 새 토큰을 만들어 페이지에만 넣어 준다. 토큰 없는 요청(다른 사이트 등)은 거부
 *   - 쿠키는 메모리에만 있고 게이트를 끄면 사라진다
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
import { createGate, send } from './gate-core.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const PORT = Number(process.env.GATE_PORT) || 5180;
const HOST = '127.0.0.1';
const gate = createGate({ port: () => PORT });

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html 이 없습니다. 먼저 npm run build 를 실행하세요.');
  process.exit(1);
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

/** 프레임 페이지 (게이트 정보 주입) */
function servePage(res) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  send(res, 200, gate.inject(html), { 'content-type': MIME['.html'] });
}

function serveStatic(res, urlPath) {
  const rel = normalize(decodeURIComponent(urlPath)).replace(/^([/\\])+/, '');
  const file = join(dist, rel);
  if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) return send(res, 404, 'not found');
  send(res, 200, readFileSync(file), { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
}

const server = createServer(async (req, res) => {
  if (await gate.handle(req, res)) return;
  const u = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);
  try {
    if (req.method !== 'GET') return send(res, 405, 'method not allowed');
    if (u.pathname === '/' || u.pathname === '/index.html') return servePage(res);
    serveStatic(res, u.pathname);
  } catch (e) {
    send(res, 500, String(e?.message ?? e));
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
