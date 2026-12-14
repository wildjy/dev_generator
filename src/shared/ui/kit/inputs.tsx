/** 입력 — 한 줄 입력 · 여러 줄 입력 · 라벨 묶음 */
import type { ComponentProps, ReactNode, TextareaHTMLAttributes } from 'react';
import { cn } from '../sharedUI/common/cn';
import { TextInput } from '../sharedUI/Input/TextInput';
import { SubTitle } from '../sharedUI/Title/SubTitle';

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
        'w-full px-3 py-2 text-sm leading-relaxed border border-gray-300 rounded-lg resize-y scrollbar-thin focus:outline-none focus:border-blue-700 placeholder:text-gray-400',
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
      <span className="text-2xs md:text-2xs lg:text-2xs text-gray-700 font-semi">{label}</span>
      {children}
      {hint && (
        <SubTitle tag="div" addClass="mt-0 text-2xs md:text-2xs lg:text-2xs">
          {hint}
        </SubTitle>
      )}
    </div>
  );
}
