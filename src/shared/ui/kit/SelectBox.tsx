/** 선택 상자 — sharedUI Select 를 이 도구 크기로 맞춘 래퍼 */
import type { ChangeEvent } from 'react';
import Select from '../sharedUI/Input/Select';
import { cn } from '../sharedUI/common/cn';
import { TOOL_HEIGHT } from '../sharedUI/common/controlSize';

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
  // 빈 값 선택지("자동" · "없음")는 안내 글 자리에 — 값이 비었을 때 그대로 보이고 다시 고를 수 있다
  const empty = options.find((o) => o.value === '');
  return (
    <Select
      name={name}
      value={value}
      label={empty?.label ?? placeholder ?? '선택'}
      disabled={disabled}
      options={empty ? options.filter((o) => o !== empty) : options}
      addClass={cn(TOOL_HEIGHT, 'w-full md:w-full px-3 py-0 pr-8 text-sm leading-9 border-gray-300 bg-white', addClass)}
      onChange={(e: ChangeEvent<HTMLSelectElement>) => {
        if (e.target.value !== '' || placeholder || empty) onChange(e.target.value as T);
      }}
    />
  );
}
