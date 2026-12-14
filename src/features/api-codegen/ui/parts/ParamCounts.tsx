import { cn, PARAM_TONE } from '@/shared/ui';
import type { ParamRow } from '@/entities/api';

/** 파라미터 위치별 개수 칩 */
export function ParamCounts({ params }: { params: ParamRow[] }) {
  const named = params.filter((p) => p.name.trim());
  const count = (w: ParamRow['in']) => named.filter((p) => p.in === w).length;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span>{named.length}개</span>
      {(['path', 'query', 'body'] as const).map((w) =>
        count(w) ? (
          <span key={w} className={cn('px-1.5 py-0.5 rounded font-mono font-semi', PARAM_TONE[w].chip)}>
            {w} {count(w)}
          </span>
        ) : null,
      )}
    </span>
  );
}
