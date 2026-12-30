// D:\\React/tailwind.config.ts 그대로 복사 (content 경로만 이 프로젝트에 맞게 변경)
import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    // storybook 폴더(스토리)의 클래스는 스토리북에서만 — 앱 빌드(dist) CSS 에 섞이지 않게
    ...(process.env.STORYBOOK ? [] : ["!./src/**/storybook/**"]),
  ],
  // 모듈 조립이 만드는 격자 자리 — 칸 번호가 조합으로 나와 코드에 통째로 적을 수 없다
  safelist: [
    // 모듈 안쪽 여백 1 ~ 100px (모듈 조립 lib/pad 의 PAD_MAX)
    ...Array.from({ length: 100 }, (_, i) => `p-[${i + 1}px]`),
    { pattern: /^(col-start|col-span|row-start|row-span|grid-cols)-(1[0-2]|[1-9])$/, variants: ['md', 'lg'] },
    // 48칸 격자 (모듈 조립 미리 보기) — 기본 클래스에 없는 13 ~ 48
    ...['md', 'lg'].flatMap((bp) => Array.from({ length: 36 }, (_, i) => i + 13).flatMap((n) => [`col-start-[${n}]`, `col-end-[span_${n}]`, `row-start-[${n}]`, `row-end-[span_${n}]`, `grid-cols-[repeat(${n},minmax(0,1fr))]`].map((c) => `${bp}:${c}`))),
  ],
  // important: true,
  theme: {
    extend: {
      boxShadow: {
        custom: '2.672px 5.344px 10.688px 0px rgba(0, 0, 0, 0.08)',
      },
      screens: {
        portrait: { raw: '(orientation: portrait)' }, // 세로 화면
        landscape: { raw: '(orientation: landscape)' }, // 가로 화면
        'max-950': { max: '950px' }, // 360px
        // min-width 기준임
        sm: '480px', // mobile
        md: '768px', // tablet
        lg: '1024px', // laptop
        xl: '1280px', //  desktop
        '2xl': '1440px', // full
        '3xl': '1570px',
      },
      fontFamily: {
        sans: ['Pretendard', 'Arial', 'sans-serif'],
      },
      fontSize: {
        '4xs': '0.583rem', // 10px
        '3xs': '0.688rem', // 11px
        '2xs': '0.75rem', // 12px
        xs: '0.813rem', // 13px
        sm: '0.875rem', // 14px
        md: '0.938rem', // 15px
        // smMobile: '4.166vw', // ~  480 : 20px = 4.166vw
        // mobile: '3.125vw', // ~  768 : 24px = 3.125vw
        // laptop: '1.75vw', // ~  1024 : 16px = 1.56, 18px = 1.75
        // desktop: '1.25vw', // ~ 1280 : 16px = 1.25, 18px = 1.4, 22px = 1.719vw, 24px = 1.875vw
        xsBase: '4.444vw', // ~ 360 : 16px
        smBase: '3.333vw', // 480 : 16px
        mdBase: '1rem', // 768 : 16px
        lgBase: '1rem', // 1024 : 16px
        base: '1rem', // base: 16px
        lg: '1.125rem', // 18px
        xl: '1.25rem', // 20px :2.77vw
        '2xl': '1.375rem', // 22px : 3.03vw
        '3xl': '1.5rem', // 24px
        '4xl': '1.625rem', // 26px
        '5xl': '2rem', // 32px
        '6xl': '2.375rem', // 38px
        '7xl': '2.625rem', // 42px
        '8xl': '2.875rem', // 46px
      },
      fontWeight: {
        thin: '100',
        exlight: '200',
        light: '300',
        normal: '400',
        md: '500',
        semi: '600',
        bold: '700',
        exbold: '800',
      },
      spacing: {
        1: '0.25rem', // 4px
        2: '0.5rem', // 8px
        3: '0.75rem', // 12px
        4: '1rem', // 16px:base
        5: '1.25rem', // 20px
        6: '1.5rem', // 24px
        7: '1.75rem', // 28px
        8: '2rem', // 32px
        9: '2.25rem', // 36px
        10: '2.5rem', // 40px
        11: '2.75rem', // 44px
        12: '3rem', // 48px
        13: '3.25rem', // 52px
        14: '3.5rem', // 56px
        15: '3.75rem', // 60px
        16: '4rem', // 64px
        17: '4.25rem', // 68px
        18: '4.5rem', // 72px
        19: '4.75rem', // 76px
        20: '5rem', // 80px
        21: '5.25rem', // 84px
      },
      width: {
        mobile: '768px',
        tablet: '1024px',
        laptop: '1280px',
        desktop: '1920px',
        content: '1280px',
      },
      margin: {
        center: '0 auto',
      },
      colors: {
        'disabled-text': '#C4C4C4',
        'disabled-line': '#C4C4C4',
        'disabled-bg': '#E0E0E0',
        baseGray: '#EEEEEE',
        success: '#07bc0c',
        warning: '#f1c40f',
        error: '#FF2361',
        // red 단계값 (Badge 의 red-30 · red-90 등)
        red: {
          5: '#3b0101',
          10: '#750404',
          20: '#b20c0c',
          30: '#e52222',
          40: '#ff4242',
          50: '#ff6363',
          60: '#ff8c8c',
          70: '#ffb5b5',
          80: '#fed5d5',
          90: '#feecec',
          100: '#fffafa',
          700: '#EC0045',
          800: '#EC0045',
        },
        blue: {
          50: '#eef6ff',
          100: '#bbe1ff',
          200: '#8dcfff',
          300: '#58bcff',
          400: '#25acff',
          500: '#009dff',
          600: '#008eff',
          700: '#007bf4',
          800: '#0069e2',
          900: '#0e49c3',
          1000: '#0C3176',
        },
        gray: {
          50: '#f2f2f2',
          100: '#e9e9e9',
          200: '#d9d9d9',
          300: '#c4c4c4',
          400: '#999999',
          500: '#666666',
          600: '#555555',
          700: '#434343',
          800: '#272727',
          900: '#272727',
          1000: '#000000',
        },
        grayBlue: {
          50: '#F8F9FA',
          100: '#F1F3F5',
          200: '#E9ECEF',
          300: '#DEE2E6',
          400: '#CED4DA',
          500: '#abb7c2',
          600: '#868E96',
          700: '#495057',
          800: '#343A40',
          900: '#212529',
          1000: '#070809',
        },
      },
      borderRadius: {
        full: '5rem',
      },
    },
  },
  plugins: [],
};

export default config;
