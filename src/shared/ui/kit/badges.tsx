/** API 배지 — 메서드 · 파라미터 위치. 모양은 sharedUI pillVariants, 색은 tone.ts 의 규칙 */
import { pillVariants } from '../sharedUI/Badge/MarkBadge';
import { cn } from '../sharedUI/common/cn';
import { METHOD_TONE, PARAM_TONE, type ParamIn } from './tone';

/** HTTP 메서드 배지 — 규칙에 없는 메서드는 회색 */
export function MethodPill({ method, addClass }: { method: string; addClass?: string }) {
  return <span className={cn(pillVariants({ mono: true }), METHOD_TONE[method], addClass)}>{method}</span>;
}

/** 파라미터 위치 배지 */
export function InBadge({ where, addClass }: { where: ParamIn; addClass?: string }) {
  return <span className={cn(pillVariants({ weight: 'semi', mono: true }), PARAM_TONE[where].chip, addClass)}>{where}</span>;
}
