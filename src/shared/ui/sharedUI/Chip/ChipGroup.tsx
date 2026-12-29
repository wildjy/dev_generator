import { cn } from '../common/cn';
import { ChipSwiper } from '../Swiper/ChipSwiper';
import { Chip } from './Chip';

const chipClass = (active: boolean, disabled?: boolean) => cn('px-2.5 py-1 border text-xs sm:text-xs md:text-xs lg:text-xs', disabled && 'opacity-40 cursor-not-allowed', active && 'font-semi');

/** 단일 선택 칩 그룹 (sharedUI Chip · filter) — 모바일은 아래로 쌓지 않고 좌우로 넘긴다 (ChipSwiper) */
export function ChipGroup<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <ChipSwiper role="radiogroup">
      {options.map((o) => (
        <Chip
          key={String(o.value)}
          type="filter"
          role="radio"
          aria-checked={value === o.value}
          isActive={value === o.value}
          disabled={o.disabled}
          addClass={chipClass(value === o.value, o.disabled)}
          onClick={() => !o.disabled && onChange(o.value)}
          title={o.label}
        />
      ))}
    </ChipSwiper>
  );
}

/** 여러 개를 고르는 칩 그룹 — 모양은 ChipGroup 과 같다. 고른 값은 선택지 순서로 돌려준다 */
export function ChipChecks({ label, options, values, onChange }: { label: string; options: { value: string; label: string; disabled?: boolean }[]; values: string[]; onChange: (next: string[]) => void }) {
  const on = new Set(values);
  return (
    <ChipSwiper role="group" aria-label={label}>
      {options.map((o) => (
        <Chip
          key={o.value}
          type="filter"
          role="checkbox"
          aria-checked={on.has(o.value)}
          isActive={on.has(o.value)}
          disabled={o.disabled}
          addClass={chipClass(on.has(o.value), o.disabled)}
          onClick={() => !o.disabled && onChange(options.map((x) => x.value).filter((x) => (x === o.value ? !on.has(x) : on.has(x))))}
          title={o.label}
        />
      ))}
    </ChipSwiper>
  );
}
