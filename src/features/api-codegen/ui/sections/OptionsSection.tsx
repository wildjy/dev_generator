import { ChipGroup, cn, Field, Input, Section, SelectBox } from '@/shared/ui';
import type { ApiInput } from '@/entities/api';
import { KEY_STYLES, STALE_PRESETS } from '../../model/constants';
import type { ApiFormModel } from '../../model/useApiForm';
import { keyPreview } from '../../lib/preview';

/** ⑤ queryKey · useQuery 옵션 / useMutation 옵션 */
export function OptionsSection({ f }: { f: ApiFormModel }) {
  const { v, set, isMutation, h, staleIsPreset } = f;
  return (
    <>
      {!isMutation ? (
        <Section step={5} tone="teal" title="queryKey · useQuery 옵션" desc="queryKey 는 캐시 주소입니다. 파라미터가 바뀌면 키도 달라져야 합니다.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2" role="radiogroup">
            {KEY_STYLES.map((k) => {
              const on = v.keyStyle === k.value;
              return (
                <button
                  key={k.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set('keyStyle', k.value)}
                  className={cn(
                    'text-left px-3 py-2 rounded-lg border transition-colors',
                    on ? 'border-blue-800 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-400',
                  )}
                >
                  <span className={cn('text-sm', on ? 'text-blue-800 font-semi' : 'text-gray-800')}>{k.label}</span>
                  <span className="ml-2 text-2xs text-gray-400">{k.hint}</span>
                  <code className="block mt-1 text-[12px] text-gray-600 break-all font-mono">{keyPreview(v, k.value)}</code>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="staleTime" hint={!staleIsPreset && v.staleTime ? 'ms 단위 식을 그대로 입력' : undefined}>
              <SelectBox
                value={staleIsPreset ? v.staleTime : '__custom'}
                options={STALE_PRESETS.filter((s) => s.value !== '')}
                placeholder={STALE_PRESETS[0].label}
                onChange={(val) => set('staleTime', val === '__custom' ? '1000 * 30' : val)}
              />
              {!staleIsPreset && <Input mono value={v.staleTime} onChange={(e) => set('staleTime', e.target.value)} placeholder="1000 * 30" />}
            </Field>
            <Field label="refetchOnWindowFocus">
              <SelectBox
                value={v.refetchOnWindowFocus === 'default' ? '' : v.refetchOnWindowFocus}
                placeholder="기본값 (true)"
                options={[
                  { value: 'false', label: 'false — 탭 복귀 시 재요청 안 함' },
                  { value: 'true', label: 'true — 명시' },
                ]}
                onChange={(val) => set('refetchOnWindowFocus', (val || 'default') as ApiInput['refetchOnWindowFocus'])}
              />
            </Field>
            <Field label="추가 enabled 조건" hint="훅 인자로 추가되고 값이 있을 때만 요청">
              <Input mono value={v.enabledBy} onChange={(e) => set('enabledBy', e.target.value)} placeholder="userId" />
            </Field>
          </div>
        </Section>
      ) : (
        <Section step={5} tone="rose" title="useMutation 옵션" desc="저장 후 다시 불러와야 하는 조회 API 를 적으면 성공 시 캐시를 무효화합니다. (L3 이상)">
          <Field label="무효화할 조회 함수명 (쉼표 구분)">
            <Input mono value={v.invalidateKeys} onChange={(e) => set('invalidateKeys', e.target.value)} placeholder={h.invalidate || 'getProducts, getProduct'} />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-2xs text-gray-500">무효화 키 방식</span>
            <ChipGroup
              options={KEY_STYLES.filter((k) => k.value === 'fnName' || k.value === 'domainPrefix').map((k) => ({ value: k.value, label: k.label }))}
              value={v.keyStyle === 'domainPrefix' ? 'domainPrefix' : 'fnName'}
              onChange={(k) => set('keyStyle', k)}
            />
          </div>
        </Section>
      )}
    </>
  );
}
