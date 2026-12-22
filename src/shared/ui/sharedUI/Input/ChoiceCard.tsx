import type { ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../common/cn';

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
