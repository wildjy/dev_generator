import { useMemo } from 'react';
import { type ApiInput, apiItemKey } from '@/entities/api';
import { ApiSelect, Field, ToolButton } from '@/shared/ui';
import { apiPath } from '../lib/choices';
import { type Ranked, recommended } from '../lib/recommend';
import { ApiHelp } from './ApiHelp';

/** API 자리 하나 — 맞는 것만 알맞은 순서로 보인다. 뺀 것과 그 이유는 아래에 접어 둔다. by = 순서를 다시 매길 때를 정하는 값 */
export function ApiPick({ label, hint, value, rank, by, onPick, onClear }: { label: string; hint?: string; value: string; rank: () => Ranked[]; by: string; onPick: (a: ApiInput) => void; onClear?: () => void }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const list = useMemo(rank, [by]);
  const { options, out } = useMemo(() => {
    const top = recommended(list);
    // 고른 뒤에 맞지 않게 된 것은 이유와 함께 남긴다
    const shown = list.filter((r) => !r.why || apiItemKey(r.api) === value);
    return {
      out: list.filter((r) => !shown.includes(r)),
      options: shown.map((r) => ({
        value: apiItemKey(r.api),
        method: r.api.method,
        path: apiPath(r.api),
        desc: r.why ?? r.api.description,
        disabled: !!r.why,
        marks: [...(top.has(apiItemKey(r.api)) ? [{ text: '추천', tone: 'ok' as const }] : []), ...(r.example ? [{ text: '예시', tone: 'muted' as const }] : [])],
      })),
    };
  }, [list, value]);
  const picked = list.find((r) => apiItemKey(r.api) === value)?.api;
  const apis = useMemo(() => list.map((r) => r.api), [list]);
  const none = !options.some((o) => !o.disabled);
  return (
    <Field label={label} hint={none ? '맞는 API 가 없습니다. 1단계 API 연동에서 쌓으면 여기에 나옵니다.' : hint}>
      <div className="flex items-start gap-2">
        <ApiSelect value={value} placeholder="API 선택" options={options} disabled={none} onChange={(k) => onPick(list.find((r) => apiItemKey(r.api) === k)!.api)} addClass="min-w-0 flex-1" />
        {picked && <ApiHelp api={picked} apis={apis} />}
        {onClear && value && (
          <ToolButton addClass="shrink-0" onClick={onClear} aria-label={`${label} 빼기`}>
            빼기
          </ToolButton>
        )}
      </div>
      {out.length > 0 && (
        <details className="mt-1 text-2xs text-gray-500">
          <summary className="cursor-pointer">맞지 않아 뺀 API {out.length}개</summary>
          <ul className="scrollbar-thin mt-1 flex max-h-40 flex-col gap-1 overflow-y-auto">
            {out.map((r) => (
              <li key={apiItemKey(r.api)} className="break-words">
                <span className="font-mono text-gray-700">{apiPath(r.api)}</span> — {r.why}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Field>
  );
}
