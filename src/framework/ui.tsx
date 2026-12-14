/**
 * sharedUI 공통 컴포넌트를 이 프레임에서 쓰기 쉽게 감싼 얇은 래퍼 모음.
 * sharedUI(src/sharedUI)는 공통 UI 컴포넌트를 그대로 쓰되, 회사 전용 부분만 바꿨다.
 *   - 외부 이미지 주소 → 로컬 아이콘 'icons/*.svg' (public/icons, scripts/draw-icons.mjs 로 생성)
 *   - 회사 업무 전용 컴포넌트(광고 배너 · 쿠폰 · 성적/리포트 등)와 storybook · 백업 파일은 제외
 */
import type { ChangeEvent, ComponentProps, ReactNode, TextareaHTMLAttributes } from 'react';
import { StatusBadge } from '@/sharedUI/Badge';
import { Button, ButtonBox } from '@/sharedUI/Button';
import { Chip } from '@/sharedUI/Chip/Chip';
import { cn } from '@/sharedUI/common/cn';

export { cn };
import { InfoText } from '@/sharedUI/Info/InfoText';
import Select from '@/sharedUI/Input/Select';
import { TextInput } from '@/sharedUI/Input/TextInput';
import { Toggle } from '@/sharedUI/Input/Toggle';
import LayerPopup from '@/sharedUI/LayerPopup/LayerPopup';
import { SubTitle } from '@/sharedUI/Title/SubTitle';
import { Title } from '@/sharedUI/Title/Title';

export { Toggle, InfoText, ButtonBox, StatusBadge };

/* ───────────────────────────── 버튼 ───────────────────────────── */

type BtnProps = ComponentProps<typeof Button>;

/** 보조 버튼 (sharedUI Button · size auto) */
export function ToolButton({ addClass, mode = 'quarter', ...props }: BtnProps) {
  return <Button size="auto" mode={mode} addClass={cn('w-auto grow-0 bg-white', mode === 'primary' && 'bg-blue-800', addClass)} {...props} />;
}

/** 주요 실행 버튼 (sharedUI Button · size lg) */
export function PrimaryButton({ addClass, ...props }: BtnProps) {
  return <Button size="lg" mode="primary" addClass={cn('w-full md:w-full font-bold', addClass)} {...props} />;
}

/* ───────────────────────────── 선택 ───────────────────────────── */

/** 단일 선택 칩 그룹 (sharedUI Chip · filter) */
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
    </div>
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

/* ───────────────────────────── 입력 ───────────────────────────── */

type TextInputProps = ComponentProps<typeof TextInput>;

/** sharedUI TextInput (size full · mode base) 를 폼 밀도에 맞춘 것 */
export function Input({ addClass, mono, ...props }: Omit<TextInputProps, 'size' | 'mode'> & { mono?: boolean }) {
  return (
    <TextInput
      size="full"
      mode="base"
      addClass={cn('h-10 px-3 text-sm border-gray-300 placeholder:text-gray-400', mono && 'font-mono', addClass)}
      {...props}
    />
  );
}

/** sharedUI 에 textarea 가 없어 TextInput 과 같은 스타일로 맞춘 textarea */
export function TextArea({ className, mono, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { mono?: boolean }) {
  return (
    <textarea
      className={cn(
        'w-full px-3 py-2 text-sm leading-relaxed border border-gray-300 rounded-lg resize-y focus:outline-none focus:border-blue-700 placeholder:text-gray-400',
        mono && 'font-mono text-[13px]',
        className,
      )}
      {...props}
    />
  );
}

/** 라벨 + 입력 + 도움말 */
export function Field({ label, hint, children, addClass }: { label: string; hint?: ReactNode; children: ReactNode; addClass?: string }) {
  return (
    <div className={cn('flex flex-col gap-1 min-w-0', addClass)}>
      <span className="text-2xs md:text-2xs lg:text-2xs text-gray-500">{label}</span>
      {children}
      {hint && (
        <SubTitle tag="div" addClass="mt-0 text-2xs md:text-2xs lg:text-2xs">
          {hint}
        </SubTitle>
      )}
    </div>
  );
}

/* ───────────────────────────── 레이아웃 ───────────────────────────── */

/** 입력 섹션 카드 — sharedUI Title + SubTitle */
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
    <section className="bg-white border border-grayBlue-200 rounded-xl px-4 py-4 md:px-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Title
            tag="h3"
            title={step ? `${step}. ${title}` : title}
            sub={sub}
            addClass="text-[15px] md:text-[15px] lg:text-[15px] text-gray-900"
            subClass="text-2xs md:text-2xs lg:text-2xs ml-2"
          />
          {desc && (
            <SubTitle tag="p" addClass="mt-1 text-2xs md:text-2xs lg:text-2xs">
              {desc}
            </SubTitle>
          )}
        </div>
        {aside && <div className="flex-none flex gap-2">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** 알림 박스 — sharedUI InfoText */
export function Notice({
  tone = 'info',
  items,
  children,
}: {
  tone?: 'info' | 'warn' | 'error';
  items?: ReactNode[];
  children?: ReactNode;
}) {
  const box = {
    info: 'bg-blue-50 border-blue-100',
    warn: 'bg-[#fff7e6] border-[#f5c46b]',
    error: 'bg-[#fff1ee] border-[#f3b4a2]',
  }[tone];
  const text = { info: 'text-blue-1000', warn: 'text-[#8a5a00]', error: 'text-red-700' }[tone];
  return (
    <div className={cn('px-3 py-2 border rounded-lg', box)}>
      {items ? (
        <InfoText icon={tone === 'info' ? 'dot' : 'star'} addClass={cn('text-2xs md:text-xs lg:text-xs leading-relaxed', text)} texts={items.map((t) => ({ text: t }))} />
      ) : (
        <div className={cn('text-2xs md:text-xs lg:text-xs', text)}>{children}</div>
      )}
    </div>
  );
}

/* ───────────────────────────── 팝업 ───────────────────────────── */

/**
 * sharedUI LayerPopup 래퍼. 우상단 닫기(X) · ESC · 바깥 클릭 · 하단 버튼으로 닫는다.
 */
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
  return (
    <LayerPopup
      isOpen={open}
      OpenEvent={onClose}
      outClose
      round="xl"
      // 닫기(X) 줄을 제목 위로 올린다 — 제목 영역이 음수 여백으로 X 버튼을 덮어 클릭이 안 되던 문제
      addClass={cn('w-[92vw] max-h-[88vh] flex flex-col md:pt-4 md:pb-6 md:px-7 [&>div:first-child]:relative [&>div:first-child]:z-10', width)}
    >
      <LayerPopup.Header addClass="-mt-6 md:-mt-8 mb-3 pr-10">
        <Title tag="h2" title={title} addClass="text-lg md:text-lg lg:text-lg" />
        {desc && <SubTitle addClass="mt-1 text-2xs md:text-xs lg:text-xs">{desc}</SubTitle>}
      </LayerPopup.Header>
      <LayerPopup.Body addClass="mt-0 md:mt-0">{open && children}</LayerPopup.Body>
      <LayerPopup.Footer addClass="mt-4 md:mt-5">
        <ButtonBox align="right" addClass="mt-0 gap-2">
          {footer ?? (
            <ToolButton mode="primary" onClick={onClose}>
              닫기
            </ToolButton>
          )}
        </ButtonBox>
      </LayerPopup.Footer>
    </LayerPopup>
  );
}
