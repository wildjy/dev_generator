import { useEffect, useState } from 'react';

/**
 * 앱 헤더를 위로 숨기는 표시 — `<html data-header-hidden>`.
 * 헤더(app-header)는 위로 밀려 올라가고, CSS 변수 `--app-header-shown`(보이는 헤더 높이)이 0 이 된다
 * (app/styles/index.css). 헤더 아래에 붙는 sticky · fixed 요소는 top 에 `--app-header-shown` 을 쓴다.
 */
export const HEADER_HIDDEN_ATTR = 'data-header-hidden';

/** 보이는 헤더 높이(px) — 숨겼으면 0 */
export const headerShownPx = () =>
  document.documentElement.hasAttribute(HEADER_HIDDEN_ATTR) ? 0 : headerHeightPx();
/** 헤더 높이(px) — 숨김과 상관없이 */
export const headerHeightPx = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-header-h')) || 59;

/** 코드로 스크롤하는 동안(목차 이동 등) 숨김 · 보임을 그대로 둔다 — 끝나면 false */
let held = false;
export const holdHideOnScroll = (on: boolean) => {
  held = on;
};

/**
 * 스크롤을 내리면 숨기고(true) 올리면 보인다(false) — 콘텐츠 화면을 넓게 쓰는 모바일 화면용.
 * - 맨 위 근처(`threshold` px 이내)에서는 늘 보인다
 * - 손가락 떨림으로 깜빡이지 않게 `delta` px 이상 움직였을 때만 바꾼다
 * - `controlHeader` 면 앱 헤더도 같이 숨긴다 (화면을 떠나거나 꺼지면 다시 보이게 되돌림)
 */
export function useHideOnScroll(enabled: boolean, { threshold = 80, delta = 8, controlHeader = false } = {}): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!enabled) {
      setHidden(false);
      return;
    }
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (held) {
        last = y;
        return;
      }
      if (y <= threshold) {
        setHidden(false);
        last = y;
        return;
      }
      if (Math.abs(y - last) < delta) return;
      setHidden(y > last);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [enabled, threshold, delta]);

  useEffect(() => {
    if (!controlHeader) return;
    document.documentElement.toggleAttribute(HEADER_HIDDEN_ATTR, enabled && hidden);
  }, [controlHeader, enabled, hidden]);
  useEffect(() => (controlHeader ? () => document.documentElement.removeAttribute(HEADER_HIDDEN_ATTR) : undefined), [controlHeader]);

  return enabled && hidden;
}
