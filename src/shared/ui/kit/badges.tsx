/** 메서드 · 파라미터 위치 · 표시(⚠ ✓) 배지 (색은 tone.ts) */
import type { ReactNode } from 'react';
import { cn } from '../sharedUI/common/cn';
import { METHOD_TONE, PARAM_TONE, type ParamIn } from './tone';

/** HTTP 메서드 배지 */
export function MethodPill({ method, addClass }: { method: string; addClass?: string }) {
  return <span className={cn('px-1.5 py-0.5 rounded text-2xs font-bold font-mono', METHOD_TONE[method] ?? 'bg-gray-100', addClass)}>{method}</span>;
}

/** 파라미터 위치 배지 */
export function InBadge({ where, addClass }: { where: ParamIn; addClass?: string }) {
  return <span className={cn('px-1.5 py-0.5 rounded text-2xs font-semi font-mono', PARAM_TONE[where].chip, addClass)}>{where}</span>;
}

/** 표시 배지 색 — ⚠ 필요(required) · ⚠ 권장(recommend) · ✓ 쌓임(ok) · deprecated(muted) */
export type MarkTone = 'required' | 'recommend' | 'ok' | 'muted';
const MARK_TONE: Record<MarkTone, string> = {
  required: 'bg-red-90 text-red-20 ring-1 ring-red-30',
  recommend: 'bg-[#fff7e6] text-[#8a5a00] ring-1 ring-[#f5c46b]',
  ok: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200',
  muted: 'bg-gray-100 text-gray-500 ring-1 ring-gray-200',
};

/** 작은 표시 배지 — 예시 드롭다운 · API 고르기 드롭다운(ApiSelect) 등 항목 앞에 붙는 ⚠ 필요 / ⚠ 권장 / ✓ 쌓임 */
export function MarkBadge({ tone, children, addClass }: { tone: MarkTone; children: ReactNode; addClass?: string }) {
  return <span className={cn('rounded px-1.5 py-0.5 text-2xs font-bold whitespace-nowrap', MARK_TONE[tone], addClass)}>{children}</span>;
}
