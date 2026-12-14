// sharedUI 컴포넌트가 쓰는 UI 아이콘을 로컬 SVG 로 직접 그린다. (외부 이미지 없음)
//   node scripts/draw-icons.mjs  → public/icons/*.svg (+ 다크모드용 public/icons/dark/*.svg) 생성
// 색상은 디자인 토큰 기준: 기본 #242533, 보조 #666666, 비활성 #C4C4C4, 파랑 #0069E2(blue-800),
// 성공 #07BC0C, 오류 #FF2361, 회색 #999999
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(out, { recursive: true });

const C = { ink: '#242533', sub: '#666666', off: '#C4C4C4', blue: '#0069E2', ok: '#07BC0C', err: '#FF2361', gray: '#999999', white: '#FFFFFF', dot: '#555555' };

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none">${body}</svg>\n`;
const stroke = (d, color, width = 1.5) =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

// ── 꺾쇠(토글) 11×6
const toggle = (color) => svg(11, 6, stroke('M1 1l4.5 4L10 1', color, 1.2));
// ── 체크 15×13
const check = (color) => svg(15, 13, stroke('M1.5 7l4 4L13.5 2', color, 2.6));
// ── 닫기 15×15
const close = (color) => svg(15, 15, stroke('M2 2l11 11M13 2L2 13', color, 1.6));
// ── 뒤로 24×24
const back = (color) => svg(24, 24, stroke('M15 4l-8 8 8 8', color, 1.8));

// ── 페이징 24×24
const paging = {
  prev: 'M14.5 7l-5 5 5 5',
  next: 'M9.5 7l5 5-5 5',
  first: 'M12.5 7l-5 5 5 5M17.5 7l-5 5 5 5',
  last: 'M6.5 7l5 5-5 5M11.5 7l5 5-5 5',
};

const icons = {
  'icon_toggle.svg': toggle(C.ink),
  'icon_toggle_white.svg': toggle(C.white),
  'icon_toggle_blue.svg': toggle(C.blue),

  'icon_checked.svg': check(C.white),
  'icon_checkbox_checked.svg': check(C.white),
  'icon_checked_blue.svg': check(C.blue),

  'icon_close.svg': close(C.ink),
  'icon_close_white.svg': close(C.white),

  'icon_back.svg': back(C.ink),
  'icon_back_white.svg': back(C.white),

  // 더하기 12×12
  'icon_plus.svg': svg(12, 12, stroke('M6 1v10M1 6h10', C.ink, 1.4)),

  // 원 안의 오른쪽 화살표 (쿠폰 슬라이드 이동) 24×24
  'arrow_on.svg': svg(24, 24, `<circle cx="12" cy="12" r="11.25" stroke="${C.sub}" stroke-width="1.5"/>${stroke('M10.5 7.5L15 12l-4.5 4.5', C.sub, 1.6)}`),

  // 툴팁 (회색 원 + 흰 물음표) 19×19
  'icon_tooltip.svg': svg(
    19,
    19,
    `<circle cx="9.5" cy="9.5" r="9.5" fill="${C.gray}"/>${stroke('M7.2 7.3a2.3 2.3 0 1 1 3.4 2c-.7.4-1.1.9-1.1 1.7v.5', C.white, 1.6)}<circle cx="9.5" cy="14.3" r="1" fill="${C.white}"/>`,
  ),

  // 검색 돋보기 24×24
  'icon_searchbar.svg': svg(24, 24, `<circle cx="10.5" cy="10.5" r="6.75" stroke="${C.ink}" stroke-width="1.8"/>${stroke('M15.5 15.5L20.5 20.5', C.ink, 1.8)}`),

  // 입력 성공 / 오류 24×24
  'icon_input_success.svg': svg(24, 24, `<circle cx="12" cy="12" r="12" fill="${C.ok}"/>${stroke('M7 12.3l3.3 3.2L17 8.8', C.white, 2)}`),
  'icon_input_error.svg': svg(24, 24, `<circle cx="12" cy="12" r="12" fill="${C.err}"/>${stroke('M12 6.5v7', C.white, 2.2)}<circle cx="12" cy="17.2" r="1.3" fill="${C.white}"/>`),

  // 세로 점 3개 (더보기) 4×16
  'icon_drop_more.svg': svg(4, 16, [2, 8, 14].map((y) => `<circle cx="2" cy="${y}" r="1.6" fill="${C.dot}"/>`).join('')),

  // 로딩 (회전 원호, 원래 gif) 48×48
  'icon_loading_animated.svg': svg(
    48,
    48,
    `<circle cx="24" cy="24" r="19" stroke="#BBE1FF" stroke-width="5"/>` +
      `<path d="M24 5a19 19 0 0 1 19 19" stroke="${C.blue}" stroke-width="5" stroke-linecap="round">` +
      `<animateTransform attributeName="transform" type="rotate" from="0 24 24" to="360 24 24" dur="0.9s" repeatCount="indefinite"/></path>`,
  ),
  // 지연 (점 3개가 차례로 깜빡임, 원래 gif) 48×48
  'icon_delay_animated.svg': svg(
    48,
    48,
    [12, 24, 36]
      .map(
        (x, i) =>
          `<circle cx="${x}" cy="24" r="4.5" fill="${C.blue}" opacity="0.25"><animate attributeName="opacity" values="0.25;1;0.25" dur="1.2s" begin="${i * 0.2}s" repeatCount="indefinite"/></circle>`,
      )
      .join(''),
  ),
};

// ── 기타 UI 그래픽
// 범위 슬라이더(DualRangeSlider) 배경 390×132
icons['range_bg.svg'] = svg(390, 132, `<rect x="0.5" y="0.5" width="378" height="131" rx="9.5" stroke="#E9E9E9"/><path d="M379 44h8a3 3 0 0 1 3 3v38a3 3 0 0 1-3 3h-8z" fill="#E9E9E9"/>`);

for (const [name, d] of Object.entries(paging)) {
  icons[`icon_paging_${name}.svg`] = svg(24, 24, stroke(d, C.sub, 1.6));
  icons[`icon_paging_${name}_off.svg`] = svg(24, 24, stroke(d, C.off, 1.6));
}

for (const [name, content] of Object.entries(icons)) writeFileSync(join(out, name), content);

// 다크모드용: 어두운 선 색만 밝게 바꾼 버전 (scripts/dark-mode.cjs 가 .dark 에서 이 경로로 연결)
const DARK = { [C.ink]: '#D7DBE6', [C.sub]: '#A3ABBB', [C.dot]: '#B4BBC8', [C.off]: '#5A6170' };
mkdirSync(join(out, 'dark'), { recursive: true });
for (const [name, content] of Object.entries(icons))
  writeFileSync(join(out, 'dark', name), Object.entries(DARK).reduce((acc, [from, to]) => acc.split(from).join(to), content));

// 화면의 "아이콘 목록" 팝업에서 쓸 이름 목록
const listFile = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'shared', 'config', 'icons.ts');
writeFileSync(
  listFile,
  `// scripts/draw-icons.mjs 가 자동 생성 — 직접 수정하지 마세요.\nexport const LOCAL_ICONS: string[] = ${JSON.stringify(Object.keys(icons).sort(), null, 2)};\n`,
);
console.log(`아이콘 ${Object.keys(icons).length}개 → ${out}`);
