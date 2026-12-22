import type { ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../common/cn';
import { Icon, type IconName } from '../Icon/Icon';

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
