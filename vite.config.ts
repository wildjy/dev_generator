import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath, URL } from 'node:url';

// 빌드 결과: JS/CSS 가 모두 인라인된 단일 index.html + fonts/ 폴더
// → 폐쇄망 PC 에 dist 폴더만 복사해서 index.html 더블클릭(file://)으로 실행.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
  resolve: {
    alias: [{ find: /^@\//, replacement: fileURLToPath(new URL('./src/', import.meta.url)) }],
  },
  build: { outDir: 'dist', assetsInlineLimit: 100_000_000 },
});
