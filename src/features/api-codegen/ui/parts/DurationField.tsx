import { Field, Input, SelectBox } from '@/shared/ui';

/** 시간(ms 식) 고르기 — 자주 쓰는 값 선택지 + 직접 입력. presets 의 첫 항목(빈 값)이 기본값 문구, '__custom' 이 직접 입력 */
export function DurationField({ label, value, presets, customStart, hint, onChange }: { label: string; value: string; presets: { label: string; value: string }[]; customStart: string; hint?: string; onChange: (v: string) => void }) {
  const isPreset = presets.some((p) => p.value === value && p.value !== '__custom');
  return (
    <Field label={label} hint={isPreset ? hint : 'ms 단위 식을 그대로 입력'}>
      <SelectBox
        value={isPreset ? value : '__custom'}
        options={presets.filter((p) => p.value !== '')}
        placeholder={presets[0].label}
        onChange={(v) => onChange(v === '__custom' ? customStart : v)}
      />
      {!isPreset && <Input mono value={value} onChange={(e) => onChange(e.target.value)} placeholder={customStart} />}
    </Field>
  );
}
