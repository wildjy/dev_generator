import { useState } from 'react';
import { Field, Input, ToolButton } from '@/shared/ui';
import type { Bounds } from '../lib/grid';
import { type Rect, ROWS } from '../model/types';

/** 자리와 크기를 숫자로 — Enter 를 누르거나 칸을 벗어나면 적용한다 (적는 도중의 값으로 움직이지 않게). at 이 바뀌면 key 로 새로 만든다 */
export function RectFields({ at, bounds, onApply }: { at: Rect; bounds: Bounds; /** 놓을 수 없으면 이유 */ onApply: (r: Rect) => string | null }) {
  const [draft, setDraft] = useState<Partial<Record<keyof Rect, string>>>({});
  const [why, setWhy] = useState<string | null>(null);
  const apply = (k: keyof Rect) => {
    const n = Number(draft[k]);
    setDraft({});
    if (draft[k] !== undefined && n !== at[k]) setWhy(n >= 1 ? onApply({ ...at, [k]: n }) : '1 이상의 숫자를 적어 주세요.');
  };
  const field = (k: keyof Rect, label: string, max: number) => (
    <label className="flex min-w-0 flex-col gap-1 text-2xs text-gray-500">
      {label}
      <Input mono inputMode="numeric" aria-label={label} title={`1 ~ ${max}`} value={draft[k] ?? String(at[k])} onChange={(e) => setDraft({ [k]: e.target.value.replace(/\D/g, '') })} onBlur={() => apply(k)} onKeyDown={(e) => e.key === 'Enter' && apply(k)} />
    </label>
  );
  return (
    <Field label="격자 자리 · 크기" hint={why ? <span className="text-red-600">{why}</span> : undefined}>
      <div className="grid grid-cols-4 gap-1.5">
        {field('x', '시작 칸', bounds.cols)}
        {field('y', '시작 줄', bounds.rows)}
        {field('w', '너비', bounds.cols - at.x + 1)}
        {field('h', '높이', bounds.rows - at.y + 1)}
      </div>
    </Field>
  );
}

/** 격자에 보일 줄 수 — 적으면 그만큼, "자동" 이면 내용에 맞춰. 내용보다 적게는 줄지 않는다. rows 가 바뀌면 key 로 새로 만든다 */
export function RowsField({ rows, auto, onChange }: { rows: number; auto: boolean; onChange: (n: number | undefined) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const apply = () => {
    const n = Math.min(Number(draft), ROWS);
    setDraft(null);
    if (n >= 1 && n !== rows) onChange(n);
  };
  return (
    <div className="flex items-center gap-1.5">
      <span className="shrink-0 text-2xs text-gray-500">줄 수</span>
      <div className="w-14">
        <Input mono inputMode="numeric" aria-label="격자 줄 수" title={`내용이 있는 줄까지 ~ ${ROWS}`} value={draft ?? String(rows)} onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))} onBlur={apply} onKeyDown={(e) => e.key === 'Enter' && apply()} />
      </div>
      <ToolButton mode="tertiary" disabled={auto} onClick={() => onChange(undefined)}>
        자동
      </ToolButton>
    </div>
  );
}
