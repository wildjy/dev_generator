const { darkModePostcss } = require('./scripts/dark-mode.cjs');

/** @type {import('postcss-load-config').Config} */
module.exports = {
  plugins: [
    require('tailwindcss'),
    // 모든 색상 규칙에 .dark 버전 자동 생성 (sharedUI 수정 없이 전체 다크모드)
    darkModePostcss(),
  ],
};
