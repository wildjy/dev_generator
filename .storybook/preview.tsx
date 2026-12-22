import { useSyncExternalStore, type ComponentProps } from 'react';
import type { Preview } from '@storybook/react-vite';
import { DocsContainer } from '@storybook/addon-docs/blocks';
import { GLOBALS_UPDATED, SET_GLOBALS } from 'storybook/internal/core-events';
import { addons } from 'storybook/preview-api';
import { themes } from 'storybook/theming';
import '../src/app/styles/globals.css';
import '../src/app/styles/index.css';
import './preview.css';

const root = document.documentElement;
const isDark = () => root.classList.contains('dark');
const onThemeChange = (fn: () => void) => {
  const mo = new MutationObserver(fn);
  mo.observe(root, { attributeFilter: ['class'] });
  return () => mo.disconnect();
};

// 툴바의 theme → html.dark. 스토리가 없는 순간(문서 화면)에도 맞도록 decorator 가 아니라 채널에서 받는다
const applyTheme = ({ globals }: { globals: { theme?: string } }) => root.classList.toggle('dark', globals.theme === 'dark');
const channel = addons.getChannel();
const outer = window.frameElement?.id.startsWith('iframe--') ? window.parent.document.documentElement : null;
if (outer) {
  // 문서 화면 안의 따로 떨어진 틀(framed) — 툴바 값이 오지 않으므로 바깥 문서를 따라간다
  const follow = () => root.classList.toggle('dark', outer.classList.contains('dark'));
  new MutationObserver(follow).observe(outer, { attributeFilter: ['class'] });
  follow();
  // 이 틀의 툴바 값(초깃값 라이트)이 바깥 문서로 새어 나가 되돌리지 않게
  const emit = channel.emit.bind(channel);
  channel.emit = (name, ...args) => (name === SET_GLOBALS || name === GLOBALS_UPDATED ? undefined : emit(name, ...args));
} else {
  channel.on(SET_GLOBALS, applyTheme);
  channel.on(GLOBALS_UPDATED, applyTheme);
}

/** 문서 화면도 툴바의 라이트 · 다크를 따른다 (앱과 같이 html.dark) */
function ThemedDocs(props: ComponentProps<typeof DocsContainer>) {
  const dark = useSyncExternalStore(onThemeChange, isDark);
  return <DocsContainer {...props} theme={dark ? themes.dark : themes.light} />;
}

const preview: Preview = {
  tags: ['autodocs'],
  globalTypes: {
    theme: {
      description: '라이트 · 다크',
      toolbar: {
        icon: 'circlehollow',
        items: [
          { value: 'light', title: '라이트', icon: 'sun' },
          { value: 'dark', title: '다크', icon: 'moon' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  parameters: {
    layout: 'padded',
    backgrounds: { disable: true },
    controls: { expanded: true, sort: 'requiredFirst' },
    docs: { container: ThemedDocs },
    options: { storySort: { order: ['공통', 'kit', 'sharedUI'] } },
    viewport: {
      options: {
        mobile: { name: '모바일 (390)', styles: { width: '390px', height: '844px' }, type: 'mobile' },
        tablet: { name: '태블릿 (900)', styles: { width: '900px', height: '1000px' }, type: 'tablet' },
        desktop: { name: 'PC (1440)', styles: { width: '1440px', height: '900px' }, type: 'desktop' },
      },
    },
  },
};

export default preview;
