import type { ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../common/cn';
import { InfoText } from './InfoText';

/** 알림 상자 — 바탕 · 테두리 */
export const noticeVariants = cva('px-3 py-2 border rounded-lg', {
  variants: {
    tone: {
      info: 'bg-blue-50 border-blue-100',
      warn: 'bg-[#fff7e6] border-[#f5c46b]',
      error: 'bg-[#fff1ee] border-[#f3b4a2]',
    },
  },
  defaultVariants: { tone: 'info' },
});
/** 알림 글자 — 크기 · 색 (InfoText 는 자기 글자색이 있어 글자 쪽에 직접 준다) */
export const noticeTextVariants = cva('text-2xs md:text-xs lg:text-xs', {
  variants: {
    tone: { info: 'text-blue-1000', warn: 'text-[#8a5a00]', error: 'text-red-700' },
    list: { true: 'leading-relaxed' },
  },
  defaultVariants: { tone: 'info' },
});
export type NoticeTone = NonNullable<VariantProps<typeof noticeVariants>['tone']>;

/** 알림 박스 — 목록은 InfoText */
export function Notice({
  tone = 'info',
  items,
  children,
}: {
  tone?: NoticeTone;
  items?: ReactNode[];
  children?: ReactNode;
}) {
  return (
    <div className={noticeVariants({ tone })}>
      {items ? (
        <InfoText icon={tone === 'info' ? 'dot' : 'star'} addClass={noticeTextVariants({ tone, list: true })} texts={items.map((t) => ({ text: t }))} />
      ) : (
        <div className={noticeTextVariants({ tone })}>{children}</div>
      )}
    </div>
  );
}
