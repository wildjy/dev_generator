import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath, URL } from 'node:url';

// 빌드 결과: JS/CSS 가 모두 인라인된 단일 index.html + fonts/ · icons/ 폴더
// → 폐쇄망 PC 에 dist 폴더만 복사해서 index.html 더블클릭(file://)으로 실행.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
  resolve: {
    alias: [
      // sharedUI 의 next/link → 일반 <a> (Next.js 없이 동작)
      { find: /^next\/link$/, replacement: fileURLToPath(new URL('./src/shared/lib/next-link.tsx', import.meta.url)) },
      { find: /^@\//, replacement: fileURLToPath(new URL('./src/', import.meta.url)) },
    ],
  },
  build: { outDir: 'dist', assetsInlineLimit: 100_000_000 },
});
