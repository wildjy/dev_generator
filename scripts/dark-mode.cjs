/**
 * 다크모드 PostCSS 플러그인.
 * 완성된 CSS(Tailwind + sharedUI + 화면 스타일)의 색상 규칙마다 `.dark` 버전을 자동으로 만든다.
 * → sharedUI 컴포넌트를 하나도 고치지 않고 전체 화면에 다크모드를 적용할 수 있다.
 *
 * 변환 규칙 — 밝기만 뒤집지 않고 "역할"별 다크 팔레트(DARK)로 맞춘다
 *   배경(무채색) : 흰색 → 카드(surface) · 아주 옅은 회색 → 안쪽 영역(inset) · 회색 → 올린 면(raised)
 *   글자(무채색) : 진한 글자 → 주 글자 · 중간 → 보조 · 옅은 → 흐린 글자 (원래 밝은 글자는 유지)
 *   테두리       : 옅은 선 → 구분선 · 중간 선 → 강한 구분선
 *   유채색       : 옅은 틴트 배경 → 같은 색조의 어두운 틴트 · 어두운 글자색 → 밝게 · 진한 버튼색은 유지
 *   아이콘 배경 이미지 url(icons/x.svg) → url(icons/dark/x.svg)
 *   입력칸 · 페이지 배경 등은 src/app/styles/index.css 의 .dark 변수로 별도 지정
 * 제외: 이미 어두운 코드 뷰어(.code*, .c-*), 다크 전용으로 직접 쓴 규칙(.dark 포함)
 */

const COLOR_RE = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|rgba?\([^()]*(?:\([^()]*\)[^()]*)*\)|\b(?:white|black)\b/g;
const ICON_RE = /url\((["']?)icons\/(?!dark\/)([\w-]+\.svg)\1\)/g;
const SKIP_SELECTOR = /\.dark\b|\.code\b|\.code-|\.c-(?:com|str|kw|num|type)\b/;

const ONE_SIDE = /^border-(?:left|right|top|bottom)-color$/;

const kindOf = (prop) => {
  if (prop === 'background-color' || prop.startsWith('--tw-gradient')) return 'bg';
  if (prop === 'color' || prop === 'fill' || prop === 'stroke' || prop === 'caret-color' || prop === 'text-decoration-color') return 'fg';
  if (prop.startsWith('border') && prop.endsWith('color')) return 'line';
  if (prop === 'outline-color' || prop === '--tw-ring-color' || prop === '--tw-ring-offset-color' || prop === 'border-color') return 'line';
  return null;
};

/** 색 문자열 → { r, g, b, alpha(원문) } */
function parse(token) {
  if (token === 'white') return { r: 255, g: 255, b: 255, alpha: null };
  if (token === 'black') return { r: 0, g: 0, b: 0, alpha: null };
  if (token[0] === '#') {
    let h = token.slice(1);
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    const a = h.length === 8 ? (parseInt(h.slice(6, 8), 16) / 255).toFixed(3) : null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), alpha: a };
  }
  const inner = token.slice(token.indexOf('(') + 1, -1);
  const [rgbPart, alphaPart] = inner.includes('/') ? inner.split('/') : [inner, null];
  const nums = rgbPart.split(/[\s,]+/).filter(Boolean);
  let alpha = alphaPart ? alphaPart.trim() : null;
  if (!alphaPart && nums.length === 4) alpha = nums[3];
  const [r, g, b] = nums.slice(0, 3).map(Number);
  if ([r, g, b].some((n) => Number.isNaN(n))) return null;
  return { r, g, b, alpha };
}

function toHsl({ r, g, b }) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h / 6, s, l };
}

function fromHsl({ h, s, l }) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return { r: Math.round(f(h + 1 / 3) * 255), g: Math.round(f(h) * 255), b: Math.round(f(h - 1 / 3) * 255) };
}

/** 다크 팔레트 (GitHub 다크 계열, 약간 푸른 무채색) */
const DARK = {
  page: '#0d1117',
  surface: '#161b22', // 카드 · 툴바 · 팝업
  inset: '#1c2129', // 카드 안 옅은 영역 (gray-50 류)
  raised: '#262c36', // 회색 면 (gray-100~200 류)
  strong: '#343b46', // 진한 회색 면
  line: '#2d333d', // 기본 구분선
  lineStrong: '#3d4450', // 입력칸 테두리 등
  text: '#e6edf3',
  textSub: '#c3cad3',
  textMuted: '#8b949e',
  textFaint: '#6e7681',
};
const hex = (h) => ({ r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) });

/** 다크 변환. 바꿀 필요 없으면 null */
function darken(c, kind) {
  const hsl = toHsl(c);
  const { s, l } = hsl;
  const neutral = s < 0.2 || l > 0.97 || l < 0.05;
  const keepAlpha = (rgb) => ({ ...rgb, alpha: c.alpha });

  if (neutral) {
    let t = null;
    if (kind === 'bg') {
      if (l >= 0.985) t = DARK.surface;
      else if (l >= 0.94) t = DARK.inset;
      else if (l >= 0.86) t = DARK.raised;
      else if (l >= 0.6) t = DARK.strong;
      else if (l >= 0.35) t = '#4a5260';
    } else if (kind === 'fg') {
      if (l <= 0.22) t = DARK.text;
      else if (l <= 0.42) t = DARK.textSub;
      else if (l <= 0.62) t = DARK.textMuted;
      else if (l <= 0.8) t = DARK.textFaint;
    } else if (kind === 'line') {
      if (l >= 0.88) t = DARK.line;
      else if (l >= 0.7) t = DARK.lineStrong;
      else if (l >= 0.45) t = '#545d6b';
    }
    return t ? keepAlpha(hex(t)) : null;
  }

  // 유채색: 색조(hue)는 유지
  let nl = null;
  let ns = s;
  if (kind === 'bg') {
    if (l > 0.85) {
      nl = 0.16;
      ns = Math.min(s, 0.5);
    } else if (l > 0.7) {
      nl = 0.24;
      ns = Math.min(s, 0.5);
    }
  } else if (kind === 'fg') {
    if (l < 0.62) {
      nl = Math.max(0.7, 1 - l * 0.6);
      ns = Math.min(s, 0.9);
    }
  } else if (kind === 'line') {
    if (l > 0.8) {
      nl = 0.3;
      ns = Math.min(s, 0.45);
    } else if (l < 0.5) nl = 0.58;
  }
  if (nl === null) return null;
  return keepAlpha(fromHsl({ h: hsl.h, s: ns, l: nl }));
}

const print = ({ r, g, b, alpha }) => (alpha === null ? `rgb(${r} ${g} ${b})` : `rgb(${r} ${g} ${b} / ${alpha})`);

function convertValue(prop, value) {
  if (prop === 'background-image') {
    const out = value.replace(ICON_RE, (_, q, name) => `url(${q}icons/dark/${name}${q})`);
    return out === value ? null : out;
  }
  const kind = kindOf(prop);
  if (!kind) return null;
  let changed = false;
  const out = value.replace(COLOR_RE, (tok) => {
    const c = parse(tok);
    if (!c) return tok;
    const d = darken(c, kind);
    if (!d) return tok;
    changed = true;
    return print(d);
  });
  return changed ? out : null;
}

const darkSelector = (sel) => {
  const t = sel.trim();
  if (t.startsWith('html')) return `html.dark${t.slice(4)}`;
  if (t.startsWith(':root')) return `:root.dark${t.slice(5)}`;
  return `.dark ${t}`;
};

function darkModePostcss() {
  return {
    postcssPlugin: 'dark-mode',
    OnceExit(root) {
      root.walkRules((rule) => {
        if (rule.__darkDone) return;
        const parent = rule.parent;
        if (parent && parent.type === 'atrule' && /keyframes|font-face/.test(parent.name)) return;
        if (SKIP_SELECTOR.test(rule.selector)) return;
        const decls = [];
        rule.each((node) => {
          if (node.type !== 'decl') return;
          // 한 변의 색은 그대로여도 적는다 — 안 적으면 `.dark` 가 붙은 네 변 테두리 색에 덮인다 (섹션 왼쪽 색 띠)
          const v = convertValue(node.prop, node.value) ?? (ONE_SIDE.test(node.prop) ? node.value : null);
          if (v) decls.push(node.clone({ value: v }));
        });
        if (!decls.length) return;
        const dark = rule.clone({ selectors: rule.selectors.map(darkSelector) });
        dark.removeAll();
        dark.append(decls);
        dark.__darkDone = true;
        rule.after(dark);
      });
    },
  };
}
darkModePostcss.postcss = true;

module.exports = { darkModePostcss };
