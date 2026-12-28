import { canHaveWhen, MatchPicker, whenFields } from '@/entities/api';
import { ChipGroup, Toggle } from '@/shared/ui';
import type { FormField, FormInput } from '../model/form';

const ACTS: { value: NonNullable<FormField['when']>['act']; label: string }[] = [
  { value: 'show', label: '이 값일 때만 보이기' },
  { value: 'require', label: '이 값일 때 필수' },
];

/** 입력칸 조건 — 다른 칸의 값에 따라 이 칸을 보이거나 꼭 넣게 한다 */
export function FieldWhenEditor({ input, field: f, onChange }: { input: FormInput; field: FormField; onChange: (p: Partial<FormField>) => void }) {
  if (!canHaveWhen(input, f)) return null;
  const fields = whenFields(input, f);
  const w = f.when;
  if (!w && !fields.length) return null;
  const name = f.name.trim() || '입력칸';
  // 체크박스는 늘 true / false 를 보내 "필수" 가 없다
  const acts = f.type === 'boolean' ? ACTS.filter((a) => a.value === 'show' || a.value === w?.act) : ACTS;
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-2 text-xs">
        <Toggle size="sm" checked={!!w} onChange={(e) => onChange({ when: e.target.checked ? { act: 'show', field: fields[0].key, values: '' } : undefined })} aria-label={`${name} 조건`} />
        다른 칸의 값에 따라 보이기 · 필수
      </label>
      {w && (
        <div className="flex flex-col gap-2 rounded-lg border border-grayBlue-100 bg-white p-2.5">
          <ChipGroup options={acts} value={w.act} onChange={(act) => onChange({ when: { ...w, act } })} />
          <MatchPicker name={`${name} 조건`} fields={fields} value={w} onChange={(next) => onChange({ when: next })} />
          <span className="text-2xs text-gray-500">
            {w.act === 'show' ? '숨은 동안은 검사하지 않고 보내지 않습니다 (체크박스는 false). "필수" 를 켜 두면 보일 때만 필수입니다.' : '늘 보이고, 이 값일 때만 꼭 넣어야 합니다 (위의 "필수" 는 쓰지 않음).'}
          </span>
        </div>
      )}
    </div>
  );
}
