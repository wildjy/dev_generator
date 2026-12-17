/** 버튼 — sharedUI Button 래퍼 · 아이콘 버튼(cva 변형) */
import { type ButtonHTMLAttributes, type ComponentProps, type ReactNode, useEffect, useState } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { copyText } from '@/shared/lib/io';
import { Button, ButtonLink } from '../sharedUI/Button';
import { cn } from '../sharedUI/common/cn';
import { Icon, type IconName } from './icons';

type BtnProps = ComponentProps<typeof Button>;

/**
 * 버튼 크기 덧입히기 — sharedUI Button(size auto) 위에. lg = 화면 아래 고정 실행 버튼(출력 ▶ · 테스트 실행 ▶):
 * 모바일은 손가락으로 누르기 쉽게 40px · 글자 text-md, 태블릿 · PC 는 sharedUI 크기 그대로.
 * (sharedUI 가 sm · md · lg 마다 높이 · 글자를 따로 주므로 같은 단계에 맞춰 덮어쓴다)
 */
export const buttonScaleVariants = cva('', {
  variants: {
    scale: {
      auto: '',
      lg: 'h-10 sm:h-10 md:h-[2.5rem] lg:h-[2.375rem] text-md sm:text-md md:text-base lg:text-sm',
    },
  },
  defaultVariants: { scale: 'auto' },
});
type ScaleProps = VariantProps<typeof buttonScaleVariants>;

/** 보조 버튼 (sharedUI Button · size auto) */
export function ToolButton({ addClass, mode = 'quarter', scale, ...props }: BtnProps & ScaleProps) {
  return <Button size="auto" mode={mode} addClass={cn('w-auto grow-0 bg-white', mode === 'primary' && 'bg-blue-800', buttonScaleVariants({ scale }), addClass)} {...props} />;
}

/** 화면 이동 링크 — 보조 버튼 모양의 `<a>` (sharedUI ButtonLink · tag a). 이동만 하는 버튼은 이것으로 */
export function ToolLink({ addClass, mode = 'quarter', ...props }: ComponentProps<typeof ButtonLink>) {
  return <ButtonLink tag="a" size="auto" mode={mode} addClass={cn('w-auto grow-0 bg-white', addClass)} {...props} />;
}

/** 주요 실행 버튼 (sharedUI Button · size auto) */
export function PrimaryButton({ addClass, scale, ...props }: BtnProps & ScaleProps) {
  return <Button size="auto" mode="primary" addClass={cn('w-full md:w-full', buttonScaleVariants({ scale }), addClass)} {...props} />;
}

/** 아이콘 버튼 모양 — 크기(size) · 색(tone). 목록 · 표 행의 작은 버튼은 모두 이것으로 (따로 클래스를 만들지 않는다) */
export const iconButtonVariants = cva(
  'inline-flex shrink-0 items-center justify-center rounded-md transition-colors disabled:cursor-default disabled:opacity-30',
  {
    variants: {
      size: {
        /** 표 · 편집 행 (28px) */
        sm: 'w-7 h-7',
        /** 손가락으로 누르는 목록 (32px) */
        md: 'w-8 h-8',
      },
      tone: {
        plain: 'text-gray-400 enabled:hover:bg-grayBlue-100 enabled:hover:text-gray-900',
        danger: 'text-gray-400 enabled:hover:bg-[#ffecea] enabled:hover:text-red-700',
        outline: 'border border-grayBlue-200 bg-white text-gray-600 enabled:hover:border-blue-800 enabled:hover:text-blue-800',
      },
    },
    defaultVariants: { size: 'sm', tone: 'plain' },
  },
);
export type IconButtonVariant = VariantProps<typeof iconButtonVariants>;

/** 아이콘 버튼 — label 이 title · aria-label 이 된다 (글자 없이 아이콘만 보이므로 꼭 준다) */
export function IconButton({ icon, label, size, tone, addClass, ...props }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'title'> & IconButtonVariant & { icon: IconName; label: string; addClass?: string }) {
  return (
    <button type="button" title={label} aria-label={label} className={cn(iconButtonVariants({ size, tone }), addClass)} {...props}>
      <Icon name={icon} size={size === 'md' ? 'sm' : 'xs'} />
    </button>
  );
}

/** 행 ✕ 버튼 (빼기 · 삭제 · 닫기) */
export function RemoveButton({ title = '삭제', onClick, size, addClass }: { title?: string; onClick: () => void; addClass?: string } & Pick<IconButtonVariant, 'size'>) {
  return <IconButton icon="close" label={title} tone="danger" size={size} addClass={addClass} onClick={onClick} />;
}

/**
 * 행 순서 · 삭제 버튼 묶음 (↑ ↓ ✕) — 파라미터 표 · 입력칸 표 · API 테스트 목록 같은 편집 행.
 * first · last 면 위 · 아래를 끈다. onMove 가 없으면 ↑↓ 를, onRemove 가 없으면 ✕ 를 그리지 않는다. children 은 ↑↓ 앞에 (예: 가이드 버튼).
 */
export function RowActions({
  first,
  last,
  onMove,
  onRemove,
  removeTitle,
  name,
  size,
  moveOnDesktop,
  addClass,
  children,
}: {
  first: boolean;
  last: boolean;
  onMove?: (d: -1 | 1) => void;
  onRemove?: () => void;
  removeTitle?: string;
  /** 읽어 주기용 이름 — "getProducts 위로" */
  name?: string;
  /** ↑↓ 를 md 이상에서만 (모바일은 끌어서 옮기기 — useDragReorder) */
  moveOnDesktop?: boolean;
  addClass?: string;
  children?: ReactNode;
} & Pick<IconButtonVariant, 'size'>) {
  const pre = name ? `${name} ` : '';
  return (
    <div className={cn('flex items-center justify-end gap-0.5', addClass)}>
      {children}
      {onMove && (
        <>
          <IconButton icon="up" label={`${pre}위로`} size={size} addClass={cn(moveOnDesktop && 'hidden md:inline-flex')} disabled={first} onClick={() => onMove(-1)} />
          <IconButton icon="down" label={`${pre}아래로`} size={size} addClass={cn(moveOnDesktop && 'hidden md:inline-flex')} disabled={last} onClick={() => onMove(1)} />
        </>
      )}
      {onRemove && <RemoveButton title={removeTitle ? `${pre}${removeTitle}` : `${pre}삭제`} size={size} onClick={onRemove} />}
    </div>
  );
}

/** 맨 위로 버튼 — 한 화면 넘게 내려가면 오른쪽 아래에 뜬다 (App 이 한 번 둔다). 모바일은 아래 고정 버튼(출력 ▶ 등) 위로 */
export function ScrollTopButton() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > window.innerHeight * 0.8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <button
      type="button"
      title="맨 위로"
      aria-label="맨 위로"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className={cn(
        'fixed right-4 bottom-20 md:right-6 md:bottom-6 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-grayBlue-200 bg-white text-gray-700 shadow-lg transition-all hover:border-blue-800 hover:text-blue-800',
        show ? 'opacity-100' : 'pointer-events-none translate-y-2 opacity-0',
      )}
    >
      <Icon name="top" size="md" />
    </button>
  );
}

/** 복사 버튼 — 누르면 클립보드에 복사하고 잠깐 "복사됨 ✓" / "복사 실패" 를 보인 뒤 돌아간다 (작은 보조 버튼 모양) */
export function CopyButton({ text, label = '복사', addClass }: { text: string | (() => string); label?: string; addClass?: string }) {
  const [state, setState] = useState<'ok' | 'fail' | null>(null);
  useEffect(() => {
    if (!state) return;
    const t = setTimeout(() => setState(null), 1500);
    return () => clearTimeout(t);
  }, [state]);
  return (
    <ToolButton addClass={cn('h-7 text-2xs', addClass)} onClick={async () => setState((await copyText(typeof text === 'function' ? text() : text)) ? 'ok' : 'fail')}>
      {state === 'ok' ? '복사됨 ✓' : state === 'fail' ? '복사 실패' : label}
    </ToolButton>
  );
}
