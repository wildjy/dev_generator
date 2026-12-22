import { readFileSync } from 'node:fs';
import type { StorybookConfig } from '@storybook/react-vite';
import type { PluginOption } from 'vite';

/** 앱 전용 vite 플러그인 — 스토리북에서는 뺀다 (한 파일로 묶기 · 게이트 중계) */
const APP_ONLY = ['vite:singlefile', 'dev-generator-gate'];
const withoutAppOnly = (plugins: PluginOption[] = []): PluginOption[] =>
  plugins.map((p) => (Array.isArray(p) ? withoutAppOnly(p) : p && 'name' in p && APP_ONLY.includes(p.name) ? null : p));

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/shared/ui/**/storybook/*.stories.tsx'],
  addons: ['@storybook/addon-docs'],
  // icons 를 assets 아래에도 둔다 — 빌드하면 CSS 가 assets/ 로 옮겨져 url("icons/…") 의 기준이 바뀌므로
  staticDirs: ['../public', { from: '../public/icons', to: '/assets/icons' }],
  // 폐쇄망 — 사용 통계 · 새 소식 확인으로 밖에 접속하지 않는다
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
  // 글꼴(@font-face)은 앱 index.html 의 것을 그대로 쓴다
  previewHead: (head) => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    return `${head ?? ''}${html.match(/<style>[\s\S]*?<\/style>/)?.[0] ?? ''}`;
  },
  viteFinal: (vite) => ({
    ...vite,
    plugins: withoutAppOnly(vite.plugins),
    build: { ...vite.build, assetsInlineLimit: 4096 },
  }),
};

export default config;
