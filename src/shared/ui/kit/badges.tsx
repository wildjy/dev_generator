/**
 * 작은 배지 — 메서드 · 파라미터 위치 · 표시(⚠ ✓). 모양은 pillVariants(cva) 하나, 색은 tone.ts 의 규칙을 그대로 변형으로.
 * 새 배지도 pillVariants 에 tone 을 더해 쓴다 (클래스를 따로 적지 않는다).
 */
import type { ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../sharedUI/common/cn';
import { METHOD_TONE, PARAM_TONE, type ParamIn } from './tone';

/** 표시 배지 색 — ⚠ 필요(required) · ⚠ 권장(recommend) · ✓ 쌓임(ok) · deprecated(muted) · 기본값 안내(info) */
export type MarkTone = 'required' | 'recommend' | 'ok' | 'muted' | 'info';
const MARK_TONE: Record<MarkTone, string> = {
  required: 'bg-red-90 text-red-20 ring-1 ring-red-30',
  recommend: 'bg-[#fff7e6] text-[#8a5a00] ring-1 ring-[#f5c46b]',
  ok: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200',
  muted: 'bg-gray-100 text-gray-500 ring-1 ring-gray-200',
  info: 'bg-blue-50 text-blue-800 ring-1 ring-blue-200',
};

export const pillVariants = cva('inline-block rounded px-1.5 py-0.5 text-2xs whitespace-nowrap', {
  variants: {
    /** 색 — 메서드(GET …) · 위치(path · query · body) · 표시(required …) */
    tone: {
      ...METHOD_TONE,
      path: PARAM_TONE.path.chip,
      query: PARAM_TONE.query.chip,
      body: PARAM_TONE.body.chip,
      ...MARK_TONE,
      none: 'bg-gray-100',
    },
    weight: { bold: 'font-bold', semi: 'font-semi' },
    mono: { true: 'font-mono' },
  },
  defaultVariants: { tone: 'none', weight: 'bold' },
});
export type PillTone = NonNullable<VariantProps<typeof pillVariants>['tone']>;

/** HTTP 메서드 배지 */
export function MethodPill({ method, addClass }: { method: string; addClass?: string }) {
  const tone = (method in METHOD_TONE ? method : 'none') as PillTone;
  return <span className={cn(pillVariants({ tone, mono: true }), addClass)}>{method}</span>;
}

/** 파라미터 위치 배지 */
export function InBadge({ where, addClass }: { where: ParamIn; addClass?: string }) {
  return <span className={cn(pillVariants({ tone: where, weight: 'semi', mono: true }), addClass)}>{where}</span>;
}

/** 작은 표시 배지 — 예시 드롭다운 · API 고르기 드롭다운(ApiSelect) 등 항목 앞에 붙는 ⚠ 필요 / ⚠ 권장 / ✓ 쌓임 */
export function MarkBadge({ tone, children, addClass }: { tone: MarkTone; children: ReactNode; addClass?: string }) {
  return <span className={cn(pillVariants({ tone }), addClass)}>{children}</span>;
}
