// 헤드리스 Chrome 조작 도구 — 빌드한 dist 를 잠깐 띄우고 화면을 실제로 움직여 본다 (playwright 없이 CDP 로).
// 끝나면 띄운 서버 · Chrome 을 모두 끈다.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };

export async function openBrowser() {
  const chrome = process.env.CHROME_PATH || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => existsSync(p));
  if (!chrome) throw new Error('Chrome(또는 Edge)을 찾지 못했습니다. CHROME_PATH=경로 로 알려 주세요.');
  const dist = join(ROOT, 'dist');
  if (!existsSync(join(dist, 'index.html'))) throw new Error('dist/index.html 이 없습니다. npm run build 먼저.');
  const srv = http.createServer((req, res) => {
    const path = join(dist, normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^([/\\]|\.\.)+/, '') || 'index.html');
    if (!existsSync(path) || !extname(path)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': MIME[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${srv.address().port}`;
  const profile = mkdtempSync(join(tmpdir(), 'dev-gen-'));
  const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', '--allow-file-access-from-files=false', 'about:blank'], { stdio: 'ignore' });
  const close = async () => {
    srv.close();
    srv.closeAllConnections?.();
    const gone = new Promise((r) => proc.once('exit', r));
    proc.kill();
    await Promise.race([gone, sleep(3000)]);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  try {
    const portFile = join(profile, 'DevToolsActivePort');
    let target;
    for (let i = 0; i < 75 && !target; i++) {
      if (existsSync(portFile)) {
        const port = readFileSync(portFile, 'utf8').split('\n')[0];
        target = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => undefined);
      }
      if (!target) await sleep(200);
    }
    if (!target) throw new Error('Chrome 디버깅 포트에 연결하지 못했습니다.');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r, no) => ((ws.onopen = r), (ws.onerror = no)));
    let seq = 0;
    const pending = new Map();
    /** 콘솔 오류 · 잡지 않은 예외 */
    const errors = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id) (pending.get(m.id)?.(m), pending.delete(m.id));
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 400));
    };
    const send = (method, params = {}) => new Promise((r) => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error(`${r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text}\n${expression.slice(0, 300)}`);
      return r.result?.result?.value;
    };
    const waitFor = async (expr, ms = 8000) => {
      for (let t = 0; t < ms; t += 60) { if (await ev(expr)) return true; await sleep(60); }
      throw new Error(`기다리다 시간 초과: ${expr}`);
    };
    const mouse = (type, x, y, o = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...o });
    /** 누른 채 끌기 — [x, y] 에서 [x, y] 로 */
    const drag = async (a, b, steps = 8) => {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: a[0], y: a[1] });
      await mouse('mousePressed', ...a);
      for (let i = 1; i <= steps; i++) await mouse('mouseMoved', a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps);
      await mouse('mouseReleased', ...b);
      await sleep(80);
    };
    const key = async (k, code = k, vk = 0) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk }); await sleep(60); };
    const size = (width, height = 900, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    const shot = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64');
    await send('Runtime.enable');
    await send('Page.enable');
    return { origin, send, ev, waitFor, drag, key, size, shot, errors, close };
  } catch (e) {
    await close();
    throw e;
  }
}
