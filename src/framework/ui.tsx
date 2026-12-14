/**
 * 화면 공통 컴포넌트 (Tailwind 로 직접 구현, 외부 UI 라이브러리 · 이미지 없음).
 * 아이콘은 모두 인라인 SVG 라 폐쇄망 / file:// 에서도 그대로 보인다.
 */
import { useEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, ChangeEvent, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { cn } from './cn';

export { cn };

/* ───────────────────────────── 버튼 ───────────────────────────── */

type BtnMode = 'default' | 'primary' | 'tertiary';
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { mode?: BtnMode; addClass?: string };

const BTN_MODE: Record<BtnMode, string> = {
  default: 'bg-white border-gray-300 text-gray-800 hover:border-gray-400 hover:bg-gray-50',
  primary: 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700',
  tertiary: 'bg-white border-blue-600 text-blue-700 hover:bg-blue-50',
};

/** 보조 버튼 */
export function ToolButton({ mode = 'default', addClass, className, type = 'button', ...props }: BtnProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-1 h-9 px-3.5 rounded-lg border text-sm transition-colors',
        'disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400',
        BTN_MODE[mode],
        className,
        addClass,
      )}
      {...props}
    />
  );
}

/** 주요 실행 버튼 */
export function PrimaryButton({ addClass, className, type = 'button', ...props }: Omit<BtnProps, 'mode'>) {
  return (
    <button
      type={type}
      className={cn(
        'w-full h-12 rounded-xl bg-blue-600 text-white text-md font-bold hover:bg-blue-700 transition-colors',
        'disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300',
        className,
        addClass,
      )}
      {...props}
    />
  );
}

/* ───────────────────────────── 선택 ───────────────────────────── */

/** 단일 선택 칩 그룹 */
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
    <div className="flex flex-wrap gap-2" role="radiogroup">
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              'px-3 py-1.5 rounded-full border text-sm transition-colors',
              on ? 'bg-blue-600 border-blue-600 text-white font-semi' : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400',
              'disabled:opacity-40 disabled:cursor-not-allowed',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** 선택 상자. placeholder 를 주면 첫 항목(빈 값)으로 노출된다. */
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
    <select
      name={name}
      value={value}
      disabled={disabled}
      onChange={(e: ChangeEvent<HTMLSelectElement>) => {
        if (e.target.value !== '' || placeholder) onChange(e.target.value as T);
      }}
      className={cn(
        'select-arrow appearance-none w-full h-10 pl-3 pr-8 rounded-lg border border-gray-300 bg-white text-sm text-gray-800',
        'focus:outline-none focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-400',
        addClass,
      )}
    >
      {(placeholder || value === '') && <option value="">{placeholder ?? '선택'}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** on/off 스위치 */
export function Toggle({
  checked,
  disabled,
  onChange,
  size = 'md',
  ...aria
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  size?: 'sm' | 'md';
  'aria-label'?: string;
}) {
  const sm = size === 'sm';
  return (
    <label className={cn('relative inline-flex shrink-0 cursor-pointer', disabled && 'cursor-not-allowed opacity-50')}>
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={onChange} {...aria} />
      <span
        className={cn(
          'rounded-full bg-gray-300 transition-colors peer-checked:bg-blue-600 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-300',
          sm ? 'w-9 h-5' : 'w-11 h-6',
        )}
      />
      <span
        className={cn(
          'absolute top-0.5 left-0.5 rounded-full bg-white shadow transition-transform',
          sm ? 'w-4 h-4 peer-checked:translate-x-4' : 'w-5 h-5 peer-checked:translate-x-5',
        )}
      />
    </label>
  );
}

/* ───────────────────────────── 입력 ───────────────────────────── */

const FIELD_BASE = 'w-full rounded-lg border border-gray-300 bg-white text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-blue-500';

export function Input({ addClass, className, mono, ...props }: InputHTMLAttributes<HTMLInputElement> & { mono?: boolean; addClass?: string }) {
  return <input className={cn(FIELD_BASE, 'h-10 px-3', mono && 'font-mono', className, addClass)} {...props} />;
}

export function TextArea({ className, mono, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { mono?: boolean }) {
  return <textarea className={cn(FIELD_BASE, 'px-3 py-2 leading-relaxed resize-y', mono && 'font-mono text-[13px]', className)} {...props} />;
}

/** 라벨 + 입력 + 도움말 */
export function Field({ label, hint, children, addClass }: { label: string; hint?: ReactNode; children: ReactNode; addClass?: string }) {
  return (
    <div className={cn('flex flex-col gap-1 min-w-0', addClass)}>
      <span className="text-2xs text-gray-500">{label}</span>
      {children}
      {hint && <div className="text-2xs text-gray-400">{hint}</div>}
    </div>
  );
}

/* ───────────────────────────── 표시 ───────────────────────────── */

/** 입력 섹션 카드 */
export function Section({
  step,
  title,
  sub,
  desc,
  aside,
  children,
}: {
  step?: number;
  title: string;
  sub?: string;
  desc?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl px-4 py-4 md:px-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold text-gray-900">
            {step ? `${step}. ${title}` : title}
            {sub && <span className="ml-2 text-2xs font-normal text-gray-400">{sub}</span>}
          </h3>
          {desc && <p className="mt-1 text-2xs text-gray-500">{desc}</p>}
        </div>
        {aside && <div className="flex-none flex gap-2">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

const TONE = {
  info: { box: 'bg-blue-50 border-blue-100', text: 'text-blue-900', dot: 'bg-blue-400' },
  warn: { box: 'bg-amber-50 border-amber-200', text: 'text-amber-800', dot: 'bg-amber-500' },
  error: { box: 'bg-red-50 border-red-200', text: 'text-red-700', dot: 'bg-red-500' },
};

/** 알림 박스 */
export function Notice({ tone = 'info', items, children }: { tone?: keyof typeof TONE; items?: ReactNode[]; children?: ReactNode }) {
  const t = TONE[tone];
  return (
    <div className={cn('px-3 py-2 border rounded-lg text-2xs md:text-xs leading-relaxed', t.box, t.text)} role={tone === 'error' ? 'alert' : undefined}>
      {items ? (
        <ul className="flex flex-col gap-0.5">
          {items.map((it, i) => (
            <li key={i} className="flex gap-2">
              <span className={cn('mt-[0.55em] w-1 h-1 rounded-full shrink-0', t.dot)} />
              <span className="min-w-0">{it}</span>
            </li>
          ))}
        </ul>
      ) : (
        children
      )}
    </div>
  );
}

/** 번호 목록 */
export function StepList({ items, addClass }: { items: ReactNode[]; addClass?: string }) {
  return (
    <ol className={cn('flex flex-col gap-1.5 text-sm text-gray-700', addClass)}>
      {items.map((it, i) => (
        <li key={i} className="flex gap-2">
          <span className="w-5 h-5 shrink-0 rounded-full bg-blue-100 text-blue-700 text-3xs font-bold flex items-center justify-center">{i + 1}</span>
          <span>{it}</span>
        </li>
      ))}
    </ol>
  );
}

const BADGE_TONE = {
  blue: 'bg-blue-600/10 text-blue-700',
  gray: 'bg-gray-100 text-gray-500',
  amber: 'bg-amber-100 text-amber-700',
  red: 'bg-red-50 text-red-600',
};

/** 짧은 상태 배지 */
export function Badge({ tone = 'blue', bold, children }: { tone?: keyof typeof BADGE_TONE; bold?: boolean; children: ReactNode }) {
  return <span className={cn('inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-3xs', bold ? 'font-bold' : 'font-md', BADGE_TONE[tone])}>{children}</span>;
}

/* ───────────────────────────── 탭 ───────────────────────────── */

/** 세그먼트(segment) / 밑줄(underline) 탭 */
export function Tabs<T extends string | number>({
  items,
  value,
  onChange,
  variant = 'underline',
  addClass,
}: {
  items: { value: T; label: ReactNode; addClass?: string }[];
  value: T;
  onChange: (v: T) => void;
  variant?: 'segment' | 'underline';
  addClass?: string;
}) {
  const seg = variant === 'segment';
  return (
    <div role="tablist" className={cn(seg ? 'flex p-1 gap-1 rounded-xl bg-slate-100' : 'flex flex-wrap border-b border-slate-200', addClass)}>
      {items.map((it) => {
        const on = it.value === value;
        return (
          <button
            key={String(it.value)}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(it.value)}
            className={cn(
              'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300',
              seg
                ? cn('flex-1 rounded-lg py-2', on ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-gray-800')
                : cn('-mb-px px-3 py-2 text-sm border-b-2', on ? 'border-blue-600 text-blue-700 font-semi' : 'border-transparent text-gray-500 hover:text-gray-800'),
              it.addClass,
            )}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

/* ───────────────────────────── 아이콘 (인라인 SVG) ───────────────────────────── */

export function CloseIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-5 h-5', className)} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/* ───────────────────────────── 팝업 · 알림 ───────────────────────────── */

/** 모달. 우상단 X · ESC · 바깥 클릭 · 하단 버튼으로 닫는다. */
export function Modal({
  open,
  onClose,
  title,
  desc,
  children,
  footer,
  width = 'md:w-[640px]',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  desc?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn('relative w-[92vw] max-h-[88vh] flex flex-col bg-white rounded-xl shadow-xl px-5 py-5 md:px-7 md:py-6 outline-none', width)}
      >
        <button type="button" onClick={onClose} className="absolute top-4 right-4 p-1 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900" aria-label="팝업 닫기">
          <CloseIcon className="w-6 h-6" />
        </button>
        <div className="mb-3 pr-10">
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          {desc && <p className="mt-1 text-2xs md:text-xs text-gray-500">{desc}</p>}
        </div>
        <div className="min-h-0 overflow-y-auto">{children}</div>
        <div className="mt-4 md:mt-5 flex justify-end gap-2">
          {footer ?? (
            <ToolButton mode="primary" onClick={onClose}>
              닫기
            </ToolButton>
          )}
        </div>
      </div>
    </div>
  );
}

/** 하단 토스트. message 가 바뀔 때마다 다시 뜨고 잠시 후 사라진다. */
export function Toast({ message, onClose, duration = 2500 }: { message: string; onClose: () => void; duration?: number }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!message) return;
    setShown(true);
    const t = setTimeout(() => {
      setShown(false);
      onClose();
    }, duration);
    return () => clearTimeout(t);
  }, [message, duration, onClose]);
  if (!message || !shown) return null;
  return (
    <div role="status" className="fixed left-1/2 bottom-6 z-[120] -translate-x-1/2 flex items-center gap-4 px-5 py-3 rounded-xl bg-gray-900/90 text-white text-sm shadow-lg">
      <span>{message}</span>
      <button
        type="button"
        className="underline text-gray-300 hover:text-white"
        onClick={() => {
          setShown(false);
          onClose();
        }}
      >
        확인
      </button>
    </div>
  );
}
