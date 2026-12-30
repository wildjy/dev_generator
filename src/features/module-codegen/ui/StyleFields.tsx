import { useRef } from 'react';
import { Field, NumberInput, SelectBox } from '@/shared/ui';
import { PAD_MAX, PAD_STEPS, padPx } from '../lib/pad';
import type { ItemStyle, ModuleItem } from '../model/types';
import { Choice } from './ContentEditor';
import { Check } from './PageSection';

const OWN = 'own';

/** 세밀 조정 — 바탕 · 안쪽 여백 · 세로 자리 · 고정 높이. 자리를 정하는 감싸는 요소에만 붙고 화면 컴포넌트는 그대로다 */
export function StyleFields({ item: m, onChange }: { item: ModuleItem; onChange: (style: ItemStyle | undefined) => void }) {
  const s = m.style ?? {};
  const pad = padPx(s.pad);
  const box = useRef<HTMLDivElement>(null);
  // 기본값으로 되돌리면 저장하지 않는다 — 생성 코드에 군더더기가 남지 않게
  const set = (n: ItemStyle) => {
    const next = Object.fromEntries(Object.entries({ ...s, ...n }).filter(([, x]) => x && x !== 'none' && x !== 'start')) as ItemStyle;
    onChange(Object.keys(next).length ? next : undefined);
  };
  return (
    <details className="rounded-lg border border-gray-200 px-3 py-2">
      <summary className="cursor-pointer text-sm">여백 · 바탕 · 정렬{m.style ? ' (바꿈)' : ''}</summary>
      <div className="mt-3 flex flex-col gap-3">
        <Choice label="바탕" value={s.tone ?? 'none'} options={[['none', '없음'], ['card', '테두리'], ['gray', '회색']]} onChange={(x) => set({ tone: x as ItemStyle['tone'] })} />
        <Field label="안쪽 여백">
          <div ref={box} className="grid grid-cols-2 items-center gap-2">
            <SelectBox
              name="안쪽 여백"
              value={PAD_STEPS.includes(pad) ? String(pad) : OWN}
              options={[...PAD_STEPS.map((n) => ({ value: String(n), label: n ? `${n}px` : '없음' })), { value: OWN, label: '직접 입력' }]}
              onChange={(x) => (x === OWN ? box.current?.querySelector('input')?.select() : set({ pad: Number(x) }))}
            />
            <label className="flex items-center gap-1.5 text-xs text-gray-500">
              <NumberInput zero value={pad} onChange={(n) => set({ pad: Math.min(n, PAD_MAX) })} aria-label="안쪽 여백 직접 입력 (px)" />
              px
            </label>
          </div>
        </Field>
        <Choice label="칸보다 짧을 때" value={s.align ?? 'start'} options={[['start', '위'], ['center', '가운데'], ['end', '아래'], ['stretch', '늘리기']]} onChange={(x) => set({ align: x as ItemStyle['align'] })} />
        <Check label="그린 높이에 맞추고 넘치면 안에서 스크롤" checked={!!s.fixed} onChange={(fixed) => set({ fixed })} />
      </div>
    </details>
  );
}
