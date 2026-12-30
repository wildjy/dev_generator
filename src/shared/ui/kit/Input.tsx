/** 한 줄 입력 — sharedUI TextInput 을 이 도구 크기로 맞춘 래퍼 */
import { type ComponentProps, useRef, useState } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../sharedUI/common/cn';
import { TOOL_HEIGHT } from '../sharedUI/common/controlSize';
import { TextInput } from '../sharedUI/Input/TextInput';

type TextInputProps = ComponentProps<typeof TextInput>;

/** 한 줄 입력 모양 — mono = 코드 · 이름 칸 */
export const inputVariants = cva([TOOL_HEIGHT, 'px-3 text-sm border-gray-300 placeholder:text-gray-400'], {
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

/**
 * 1 이상 정수 입력 — 고치는 동안은 비워 둘 수 있다 (비우는 순간 1 로 되돌리면 한 자리 수를 새로 적을 수 없다).
 * 바른 값일 때만 onChange, 비우거나 0 인 채 나가면 고치기 전 값으로.
 */
export function NumberInput({ value, onChange, zero, ...props }: Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'onFocus' | 'onBlur' | 'type'> & { value: number; onChange: (n: number) => void; /** 0 도 받는다 (여백처럼 없음이 뜻이 있는 값) */ zero?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const before = useRef(value);
  return (
    <Input
      mono
      inputMode="numeric"
      {...props}
      value={draft ?? String(value)}
      onFocus={() => {
        before.current = value;
      }}
      onChange={(e) => {
        const text = e.target.value.replace(/\D/g, '');
        setDraft(text);
        if (Number(text) > 0 || (zero && text)) onChange(Number(text));
      }}
      onBlur={() => {
        if (draft !== null && !Number(draft) && !(zero && draft)) onChange(before.current);
        setDraft(null);
      }}
    />
  );
}
