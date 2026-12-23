import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath, URL } from 'node:url';
import { createGate } from './scripts/gate-core.mjs';

/**
 * 개발 서버(npm run dev)에 게이트 중계를 붙인다 — scripts/gate.mjs 와 같은 중계(gate-core.mjs).
 * 저장하면 바로 반영되는 화면에서도 Swagger 연결 · API 테스트 "실제 서버" 실행 · 로그인 유지가 된다.
 * 빌드(npm run build)에는 들어가지 않는다 (apply: 'serve').
 */
function devGate(): Plugin {
  let port = 0;
  const gate = createGate({ port: () => port });
  return {
    name: 'dev-generator-gate',
    apply: 'serve',
    configureServer(server) {
      server.httpServer?.once('listening', () => {
        const a = server.httpServer?.address();
        if (a && typeof a === 'object') port = a.port;
        server.config.logger.info('  게이트 중계 켜짐 — 이 주소에서 실제 서버 호출 · 로그인 유지가 됩니다 (/__gate/*)');
      });
      server.middlewares.use((req, res, next) => {
        gate.handle(req, res).then((done) => (done ? undefined : next()), next);
      });
    },
    transformIndexHtml: (html) => gate.inject(html),
  };
}

// 빌드 결과: JS/CSS 가 모두 인라인된 단일 index.html + fonts/ · icons/ 폴더
// → 폐쇄망 PC 에 dist 폴더만 복사해서 index.html 더블클릭(file://)으로 실행.
export default defineConfig({
  plugins: [react(), viteSingleFile(), devGate()],
  base: './',
  resolve: {
    alias: [
      // sharedUI 의 next/link → 일반 <a> (Next.js 없이 동작)
      { find: /^next\/link$/, replacement: fileURLToPath(new URL('./src/shared/lib/next-link.tsx', import.meta.url)) },
      { find: /^@\//, replacement: fileURLToPath(new URL('./src/', import.meta.url)) },
    ],
  },
  build: { outDir: 'dist', assetsInlineLimit: 100_000_000 },
  // 개발 서버는 이 PC 에서만, 5181 고정으로 연다 (게이트 중계가 붙어 있으므로).
  // 포트가 쓰이는 중이면 다른 포트로 옮기지 않고 멈춘다. npm run gate(5180) 와 동시에 띄울 수 있다.
  // .verify-out(npm run verify 결과, 파일 수만 개)은 감시하지 않는다 — Vite 8 은 이걸 감시하느라 첫 화면이 1분 넘게 안 떴다.
  server: { host: '127.0.0.1', port: 5181, strictPort: true, watch: { ignored: ['**/.verify-out/**'] } },
});
