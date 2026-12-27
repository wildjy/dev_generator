import type { ReactNode } from 'react';
import { cn } from '../common/cn';
import { DropDown } from './DropDown';

/** DropSelect 항목 — label 은 한 줄(고정폭 글꼴), desc 는 그 밑에 작은 설명, lead 는 label 앞 (메서드 표시 등) */
export interface DropSelectOption<T extends string> {
  value: T;
  label: string;
  desc?: string;
  lead?: ReactNode;
  /** 고를 수 없음 — 이유는 desc 에 */
  disabled?: boolean;
}

function DropSelectLabel({ lead, label, desc, disabled }: Omit<DropSelectOption<string>, 'value'>) {
  return (
    <span className="ds-item flex flex-col min-w-0 gap-0.5 text-left whitespace-normal">
      {/* 좁으면 label 이 글자 단위로 쪼개지지 않고 다음 줄로 통째로 내려간다 (최소 14글자 폭, 그보다 길 때만 줄바꿈) */}
      <span className="ds-row flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
        {lead && <span className="ds-lead max-w-full">{lead}</span>}
        <span className={cn('ds-label min-w-[min(100%,14ch)] font-mono text-sm text-gray-900 break-all', disabled && 'text-gray-500')}>{label}</span>
      </span>
      {desc && <span className="ds-desc text-2xs text-gray-500 font-normal break-words">{desc}</span>}
    </span>
  );
}

/**
 * DropDown 래퍼 — 긴 항목을 고를 때. native select 는 긴 option 이 화면 밖으로 넘치고 설명을 따로 보여 줄 수 없어서,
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
  /** 고를 것이 없을 때 — 상자 전체를 끈다 */
  disabled?: boolean;
}

export function DropSelect<T extends string>({ value, options, onChange, placeholder, addClass, float, singleLine, disabled }: DropSelectProps<T>) {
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
        options={options.map(({ value: v, ...o }) => ({ value: v, disabled: o.disabled, label: <DropSelectLabel {...o} /> }))}
        disabled={disabled}
        onChange={(o) => onChange(o.value as T)}
        addClass={cn('min-h-10 h-auto py-1.5 px-3 pr-9 text-sm sm:text-sm md:text-sm border-gray-300 whitespace-normal overflow-visible', !value && 'text-gray-400')}
      />
    </div>
  );
}
