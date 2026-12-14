import { ChipGroup, MethodPill, Section } from '@/shared/ui';
import { METHODS } from '@/entities/api';
import type { ApiFormModel } from '../../model/useApiForm';

/** ② 메서드 · 용도 */
export function MethodSection({ f }: { f: ApiFormModel }) {
  const { v, onChange, set, h } = f;
  return (
    <>
      <Section step={2} tone="blue" title="메서드 · 용도" aside={<MethodPill method={v.method} addClass="text-xs" />}>
        <ChipGroup
          options={METHODS.map((m) => ({ value: m, label: m }))}
          value={v.method}
          onChange={(m) => onChange({ ...v, method: m, purpose: m === 'GET' ? 'query' : m === 'POST' ? v.purpose : 'mutation' })}
        />
        <div className="flex flex-wrap items-center gap-3">
          <ChipGroup
            options={[
              { value: 'query', label: '조회용 → useQuery' },
              { value: 'mutation', label: '변경용 → useMutation', disabled: v.method === 'GET' },
            ]}
            value={v.purpose}
            onChange={(p) => set('purpose', p)}
          />
          <span className="text-2xs text-gray-400">
            {h.note}
          </span>
        </div>
      </Section>
    </>
  );
}
