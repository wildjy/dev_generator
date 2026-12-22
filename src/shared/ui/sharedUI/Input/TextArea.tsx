import type { TextareaHTMLAttributes } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../common/cn';

/** 여러 줄 입력 모양 (TextInput 과 같은 테두리 · 포커스) */
export const textAreaVariants = cva(
  'w-full px-3 py-2 text-sm leading-relaxed border border-gray-300 rounded-lg resize-y scrollbar-thin focus:outline-none focus:border-blue-700 placeholder:text-gray-400',
  { variants: { mono: { true: 'font-mono text-[13px]' } } },
);

/** 여러 줄 입력 — TextInput 과 같은 스타일의 textarea */
export function TextArea({ className, mono, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { mono?: boolean }) {
  return (
    <textarea
      className={cn(textAreaVariants({ mono }), className)}
      {...props}
    />
  );
}
