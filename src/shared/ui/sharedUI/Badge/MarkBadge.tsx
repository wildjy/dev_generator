import type { ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../common/cn';

/** 표시 배지 색 — ⚠ 필요(required) · ⚠ 권장(recommend) · ✓ 쌓임(stacked, 진한 채움 — 긴 목록에서 바로 띄게) · 추천 · 지금 값(ok) · deprecated(muted) · 기본값 안내(info) */
export type MarkTone = 'required' | 'recommend' | 'ok' | 'stacked' | 'muted' | 'info';
const MARK_TONE: Record<MarkTone, string> = {
  required: 'bg-red-90 text-red-20 ring-1 ring-red-30',
  recommend: 'bg-[#fff7e6] text-[#8a5a00] ring-1 ring-[#f5c46b]',
  ok: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200',
  stacked: 'bg-teal-700 text-white ring-1 ring-teal-700',
  muted: 'bg-gray-100 text-gray-500 ring-1 ring-gray-200',
  info: 'bg-blue-50 text-blue-800 ring-1 ring-blue-200',
};

/** 작은 배지 모양 (공통) — 새 배지도 이 모양에 색만 더해 쓴다 (클래스를 따로 적지 않는다) */
export const pillVariants = cva('inline-block rounded px-1.5 py-0.5 text-2xs whitespace-nowrap', {
  variants: {
    tone: { ...MARK_TONE, none: 'bg-gray-100' },
    weight: { bold: 'font-bold', semi: 'font-semi' },
    mono: { true: 'font-mono' },
  },
  defaultVariants: { tone: 'none', weight: 'bold' },
});
export type PillTone = NonNullable<VariantProps<typeof pillVariants>['tone']>;

/** 작은 표시 배지 — 예시 드롭다운 · API 고르기 드롭다운(ApiSelect) 등 항목 앞에 붙는 ⚠ 필요 / ⚠ 권장 / ✓ 쌓임 */
export function MarkBadge({ tone, children, addClass }: { tone: MarkTone; children: ReactNode; addClass?: string }) {
  return <span className={cn(pillVariants({ tone }), addClass)}>{children}</span>;
}
