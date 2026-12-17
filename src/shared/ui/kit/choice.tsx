/** 선택 — 칩 그룹 · 선택 상자 */
import Select from '../sharedUI/Input/Select';
import type { ChangeEvent, ReactNode } from 'react';
import { DropDown } from '../sharedUI/DropDown/DropDown';
import { MethodPill } from './badges';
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
 * float = 펼친 목록을 띄운다 (툴바처럼 자리를 차지하면 안 되는 곳 — 모바일은 상자 넓이, sm 이상은 40rem · 최대 92vw).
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
        float
          ? '[&_.inner-box]:max-h-[28rem] [&_[role=combobox]>div]:absolute [&_[role=combobox]>div]:z-30 [&_[role=combobox]>div]:top-full [&_[role=combobox]>div]:left-0 [&_[role=combobox]>div]:mt-1 [&_[role=combobox]>div]:shadow-lg [&_[role=combobox]>div]:w-full sm:[&_[role=combobox]>div]:w-[min(40rem,92vw)]'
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

/** ApiSelect 항목 표시 — ⚠ 필요(required) · ⚠ 권장(recommend) · ✓ 쌓임(ok) · deprecated(muted) 같은 작은 배지 (상단 예시 드롭다운과 같은 모양) */
export interface ApiSelectMark {
  text: string;
  tone: 'required' | 'recommend' | 'ok' | 'muted';
}
export interface ApiSelectOption<T extends string> {
  value: T;
  method: string;
  /** 호스트 뺀 경로 */
  path: string;
  marks?: ApiSelectMark[];
}
const MARK_TONE: Record<ApiSelectMark['tone'], string> = {
  required: 'bg-red-90 text-red-20 ring-1 ring-red-30',
  recommend: 'bg-[#fff7e6] text-[#8a5a00] ring-1 ring-[#f5c46b]',
  ok: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200',
  muted: 'bg-gray-100 text-gray-500 ring-1 ring-gray-200',
};

/**
 * API 고르기 드롭다운 (공통) — 항목은 표시 배지 · 메서드 표시 · 경로만. 설명은 고른 뒤 쓰는 쪽에서 아래에 보여 준다.
 * "API 연동" 의 Swagger API 고르기 · "상태 · 폼" 의 API 가져오기가 같이 쓴다.
 * 상단 예시 드롭다운(SamplePicker)과 같은 형태 — 닫힌 상자는 한 줄(singleLine), 펼친 목록은 떠서(float) 자리를 차지하지 않는다 (목록 넓이도 같음: 모바일 상자 넓이, sm 이상 40rem · 최대 92vw).
 * Section(overflow-hidden) 안에서도 잘리지 않게 Section 은 안의 드롭다운이 열려 있는 동안 overflow-visible.
 */
export function ApiSelect<T extends string>({ options, float = true, singleLine = true, addClass, ...props }: Omit<DropSelectProps<T>, 'options'> & { options: ApiSelectOption<T>[] }) {
  return (
    <DropSelect
      {...props}
      float={float}
      singleLine={singleLine}
      addClass={addClass}
      options={options.map((o) => ({
        value: o.value,
        label: o.path,
        lead: (
          <span className="flex flex-wrap items-center gap-1.5">
            {o.marks?.map((m) => (
              <span key={m.text} className={cn('rounded px-1.5 py-0.5 text-2xs font-bold whitespace-nowrap', MARK_TONE[m.tone])}>
                {m.text}
              </span>
            ))}
            <MethodPill method={o.method} />
          </span>
        ),
      }))}
    />
  );
}
