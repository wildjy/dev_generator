/** 선택 — 칩 그룹 · 선택 상자 */
import { cva, type VariantProps } from 'class-variance-authority';
import Select from '../sharedUI/Input/Select';
import type { ChangeEvent, ReactNode } from 'react';
import { DropDown } from '../sharedUI/DropDown/DropDown';
import { Chip } from '../sharedUI/Chip/Chip';
import { cn } from '../sharedUI/common/cn';
import { ChipSwiper } from './swipe';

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

/** 카드형 단일 선택 — 고른 카드는 파란 테두리 · 바탕 */
export const choiceCardVariants = cva('text-left px-3 py-2 rounded-lg border transition-colors', {
  variants: { on: { true: 'border-blue-800 bg-blue-50', false: 'border-gray-200 bg-white hover:border-gray-400' } },
  defaultVariants: { on: false },
});
export const choiceCardTitleVariants = cva('', {
  variants: {
    on: { true: 'text-blue-800 font-semi', false: 'text-gray-800' },
    /** lg = 카드 이름을 강조 (고르지 않아도 굵게) — 폴더 구조 고르기 */
    size: { md: 'text-sm', lg: 'text-md font-semi' },
  },
  compoundVariants: [{ on: false, size: 'lg', class: 'text-gray-900' }],
  defaultVariants: { on: false, size: 'md' },
});

/**
 * 카드형 단일 선택 항목 (role=radio) — 부모에 role="radiogroup" 을 둔다.
 * title 옆에 hint(흐린 글씨), 아래에 children(미리 보기 등).
 */
export function ChoiceCard({ on, title, hint, onClick, children, addClass, size }: { on: boolean; title: ReactNode; hint?: ReactNode; onClick: () => void; children?: ReactNode; addClass?: string } & Pick<VariantProps<typeof choiceCardTitleVariants>, 'size'>) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cn(choiceCardVariants({ on }), addClass)}>
      <span className={choiceCardTitleVariants({ on, size })}>{title}</span>
      {hint && <span className="ml-2 text-2xs text-gray-400">{hint}</span>}
      {children}
    </button>
  );
}

/**
 * sharedUI Select 래퍼. placeholder 를 주면 첫 항목(빈 값)으로 노출되고,
 * 주지 않으면 빈 값 선택을 무시한다 (sharedUI Select 는 항상 빈 option 을 만든다).
 */
export function SelectBox<T extends string>({
  value,
  options,
  onChange,
  placeholder,
  addClass,
  name,
  disabled,
}: {
  value: T | '';
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  placeholder?: string;
  addClass?: string;
  name?: string;
  disabled?: boolean;
}) {
  return (
    <Select
      name={name}
      value={value}
      label={placeholder ?? '선택'}
      disabled={disabled}
      options={options}
      addClass={cn('select-arrow w-full md:w-full h-10 px-3 py-0 pr-8 text-sm leading-10 border-gray-300 bg-white', addClass)}
      onChange={(e: ChangeEvent<HTMLSelectElement>) => {
        if (e.target.value !== '' || placeholder) onChange(e.target.value as T);
      }}
    />
  );
}

/** DropSelect 항목 — label 은 한 줄(고정폭 글꼴), desc 는 그 밑에 작은 설명, lead 는 label 앞 (메서드 표시 등) */
export interface DropSelectOption<T extends string> {
  value: T;
  label: string;
  desc?: string;
  lead?: ReactNode;
}

function DropSelectLabel({ lead, label, desc }: Omit<DropSelectOption<string>, 'value'>) {
  return (
    <span className="ds-item flex flex-col min-w-0 gap-0.5 text-left whitespace-normal">
      {/* 좁으면 label 이 글자 단위로 쪼개지지 않고 다음 줄로 통째로 내려간다 (최소 14글자 폭, 그보다 길 때만 줄바꿈) */}
      <span className="ds-row flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
        {lead && <span className="ds-lead max-w-full">{lead}</span>}
        <span className="ds-label min-w-[min(100%,14ch)] font-mono text-sm text-gray-900 break-all">{label}</span>
      </span>
      {desc && <span className="ds-desc text-2xs text-gray-500 font-normal break-words">{desc}</span>}
    </span>
  );
}

/**
 * sharedUI DropDown 래퍼 — 긴 항목을 고를 때. native select 는 긴 option 이 화면 밖으로 넘치고 설명을 따로 보여 줄 수 없어서,
 * 항목마다 label + 그 밑에 작은 desc 로 그리고 넘치면 줄바꿈한다 (닫힌 상자 · 펼친 목록 모두).
 * 펼친 목록은 떠 있지 않고 자리를 차지한다 — Section 같은 overflow-hidden 상자 안에서도 잘리지 않게.
 * float = 펼친 목록을 띄운다 (툴바처럼 자리를 차지하면 안 되는 곳 — 모바일은 상자 넓이, md 이상은 40rem · 최대 92vw).
 * 항목은 좁으면 label 이 lead 다음 줄로 통째로 내려간다 (모바일에서 글자 단위로 쪼개지지 않게).
 */
export interface DropSelectProps<T extends string> {
  value: T | '';
  options: DropSelectOption<T>[];
  onChange: (v: T) => void;
  placeholder?: string;
  addClass?: string;
  float?: boolean;
  /** 닫힌 상자는 설명 없이 한 줄 (넘치면 label 끝을 … 로) — 툴바처럼 버튼과 높이를 맞출 곳. 펼친 목록은 그대로 */
  singleLine?: boolean;
}

export function DropSelect<T extends string>({ value, options, onChange, placeholder, addClass, float, singleLine }: DropSelectProps<T>) {
  return (
    <div
      className={cn(
        'min-w-0 [&_[role=combobox][aria-expanded=false]>div]:hidden',
        // 펼친 목록 여백 — sharedUI 가 닫힌 상자 클래스(px-3 pr-9 py-1.5, pr-9 = 화살표 자리)를 항목에도 붙여 모바일에서 넓으므로
        // md 미만은 목록 p-1.5 · 항목 px-2.5 py-1.5 로 줄인다 (md 이상은 sharedUI 그대로: 목록 p-3 · 항목 px-3 pr-9)
        '[&_[role=listbox]]:p-1.5 md:[&_[role=listbox]]:p-3 [&_[role=option]]:px-2.5 [&_[role=option]]:py-1.5 md:[&_[role=option]]:pl-3 md:[&_[role=option]]:pr-9',
        float
          ? '[&_.inner-box]:max-h-[28rem] [&_[role=combobox]>div]:absolute [&_[role=combobox]>div]:z-30 [&_[role=combobox]>div]:top-full [&_[role=combobox]>div]:left-0 [&_[role=combobox]>div]:mt-1 [&_[role=combobox]>div]:shadow-lg [&_[role=combobox]>div]:w-full md:[&_[role=combobox]>div]:w-[min(40rem,92vw)]'
          : '[&_.inner-box]:max-h-[18rem] [&_[role=combobox]>div]:relative [&_[role=combobox]>div]:mt-1',
        singleLine &&
          '[&_[role=combobox]>button_.ds-desc]:hidden [&_[role=combobox]>button_.ds-row]:flex-nowrap [&_[role=combobox]>button_.ds-row]:overflow-hidden [&_[role=combobox]>button_.ds-lead_*]:flex-nowrap [&_[role=combobox]>button_.ds-lead]:shrink-0 [&_[role=combobox]>button_.ds-label]:min-w-0 [&_[role=combobox]>button_.ds-label]:truncate [&_[role=combobox]>button_.ds-label]:break-normal',
        addClass,
      )}
    >
      <DropDown
        value={value || null}
        label={placeholder ?? '선택'}
        options={options.map(({ value: v, ...o }) => ({ value: v, label: <DropSelectLabel {...o} /> }))}
        onChange={(o) => onChange(o.value as T)}
        addClass={cn('min-h-10 h-auto py-1.5 px-3 pr-9 text-sm sm:text-sm md:text-sm border-gray-300 whitespace-normal overflow-visible', !value && 'text-gray-400')}
      />
    </div>
  );
}

