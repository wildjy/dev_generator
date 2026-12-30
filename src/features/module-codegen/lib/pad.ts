/** 모듈 안쪽 여백 — px 숫자. 예전에 저장한 좁게 · 보통 · 넓게도 읽는다 */
import type { ItemStyle } from '../model/types';

/** 직접 적을 수 있는 가장 큰 여백 (px) — tailwind.config 의 safelist 와 같은 값 */
export const PAD_MAX = 100;
/** 고르는 값 — 5px 단위 */
export const PAD_STEPS = Array.from({ length: 11 }, (_, i) => i * 5);
const NAMED = { none: 0, sm: 8, md: 16, lg: 24 };

export function padPx(pad: ItemStyle['pad']): number {
  const n = typeof pad === 'string' ? (NAMED[pad] ?? 0) : Math.round(pad ?? 0);
  return Number.isFinite(n) ? Math.max(0, Math.min(PAD_MAX, n)) : 0;
}
export const padClass = (pad: ItemStyle['pad']) => (padPx(pad) ? `p-[${padPx(pad)}px]` : '');
