import { cva } from 'class-variance-authority';
import { TOOL_HEIGHT } from '../common/controlSize';
import { ChipSwiper } from '../Swiper/ChipSwiper';
import { Chip } from './Chip';

/**
 * 고르는 칩 — 버튼과 높이는 같고(TOOL_HEIGHT) 모양으로 구분한다: 칩 = 둥근 알약 · 고르면 옅은 파란 바탕, 버튼 = 각진 상자.
 * 색은 aria-checked 로 (Chip 의 고른 모양이 addClass 뒤에 붙어 덮어쓰므로). check = 여러 개 고르기, 고른 것 앞에 ✓
 */
export const chipVariants = cva(
  [TOOL_HEIGHT, 'inline-flex items-center whitespace-nowrap rounded-full border border-grayBlue-400 px-2.5 py-0 text-2xs text-gray-600 sm:text-2xs md:text-xs lg:text-xs aria-checked:bg-blue-50 aria-checked:font-semi disabled:cursor-not-allowed disabled:opacity-40'],
  { variants: { check: { true: "aria-checked:before:mr-1 aria-checked:before:content-['✓']" } } },
);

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
          addClass={chipVariants()}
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
          addClass={chipVariants({ check: true })}
          onClick={() => !o.disabled && onChange(options.map((x) => x.value).filter((x) => (x === o.value ? !on.has(x) : on.has(x))))}
          title={o.label}
        />
      ))}
    </ChipSwiper>
  );
}
