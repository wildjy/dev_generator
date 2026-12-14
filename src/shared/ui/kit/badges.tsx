/** 메서드 · 파라미터 위치 배지 (색은 tone.ts) */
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
