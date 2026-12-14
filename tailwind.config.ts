import type { Config } from 'tailwindcss';

// 기본 팔레트(Tailwind 기본 색상)에 글자 크기 · 굵기 이름 몇 개만 추가한다.
// 여기서 추가한 이름은 src/framework/cn.ts 의 tailwind-merge 설정에도 등록한다.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Pretendard', 'system-ui', '-apple-system', 'Segoe UI', 'Malgun Gothic', 'sans-serif'],
        mono: ['Consolas', 'D2Coding', 'Courier New', 'monospace'],
      },
      fontSize: {
        '3xs': ['0.6875rem', { lineHeight: '1rem' }], // 11px
        '2xs': ['0.75rem', { lineHeight: '1.125rem' }], // 12px
        md: ['0.9375rem', { lineHeight: '1.375rem' }], // 15px
      },
      fontWeight: {
        md: '500',
        semi: '600',
      },
    },
  },
  plugins: [],
} satisfies Config;
