import { cn } from '../common/cn';
import { ChipSwiper } from '../Swiper/ChipSwiper';
import { Chip } from './Chip';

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
          addClass={cn('px-2.5 py-1 border text-xs sm:text-xs md:text-xs lg:text-xs', o.disabled && 'opacity-40 cursor-not-allowed', value === o.value && 'font-semi')}
          onClick={() => !o.disabled && onChange(o.value)}
          title={o.label}
        />
      ))}
    </ChipSwiper>
  );
}
