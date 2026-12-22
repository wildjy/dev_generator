/** 한 줄 입력 — sharedUI TextInput 을 이 도구 크기로 맞춘 래퍼 */
import type { ComponentProps } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../sharedUI/common/cn';
import { TextInput } from '../sharedUI/Input/TextInput';

type TextInputProps = ComponentProps<typeof TextInput>;

/** 한 줄 입력 모양 — mono = 코드 · 이름 칸 */
export const inputVariants = cva('h-10 px-3 text-sm border-gray-300 placeholder:text-gray-400', {
  variants: { mono: { true: 'font-mono' } },
});
/** sharedUI TextInput (size full · mode base) 를 폼 밀도에 맞춘 것 */
export function Input({ addClass, mono, ...props }: Omit<TextInputProps, 'size' | 'mode'> & { mono?: boolean }) {
  return (
    <TextInput
      size="full"
      mode="base"
      addClass={cn(inputVariants({ mono }), addClass)}
      {...props}
    />
  );
}
