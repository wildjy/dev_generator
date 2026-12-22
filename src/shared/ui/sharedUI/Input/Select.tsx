"use client";
import { cn } from "../common/cn";
import { cva, VariantProps } from "class-variance-authority";
import { CONTROL_HEIGHT } from "../common/controlSize";
import { SelectHTMLAttributes, FC, ChangeEvent } from "react";

/** 펼침 화살표 — appearance-none 으로 숨긴 기본 화살표 대신 직접 그린다 (data URI 라 오프라인 · 어느 프로젝트에서도 그대로) */
const ARROW = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 4.5 6 8l3.5-3.5' fill='none' stroke='%23888' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`;
/** 크기별 화살표 자리 (오른쪽 여백 pr 안에 들어가게) */
const ARROW_AT = { sm: 'right 8px center', md: 'right 16px center', lg: 'right 16px center' } as const;

const SelectVariants = cva(
  'w-full md:w-auto border border-gray-400 leading-none focus:outline-none rounded-lg cursor-pointer appearance-none',
  {
    variants: {
      size: {
        /** Button · TextInput size="sm" 과 같은 높이 · 글자 (한 줄에 놓여도 맞음) */
        sm: `${CONTROL_HEIGHT.sm} px-2 pr-6 py-0 text-2xs sm:text-xs md:text-base lg:text-sm rounded md:rounded-lg`,
        md: 'p-5 pr-10',
        lg: 'p-5 pr-10',
      },
      mode: {
        base: 'base',
        ghost: 'ghost',
        disabled: 'disabled bg-disabled-bg',
      }
    },
    defaultVariants: {
      size: "md",
      mode: "base",
    },
  },
);
interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size">, VariantProps<typeof SelectVariants> {
  addClass?: string;
  name?: string;
  value?: string;
  label?: string;
  disabled?: boolean;
  options: {value: string; label: string}[];
  onChange: (e: ChangeEvent<HTMLSelectElement>) => void;
}

// SelectComponent는 name, options, value, onChange를 받아 렌더링합니다.

const Select: FC<SelectProps> =({
  size,
  mode,
  addClass,
  name,
  value,
  label,
  disabled,
  options,
  onChange,
  style,
  ...props
}) => {

  const className = SelectVariants ({
    size: size as "sm" | "md" | "lg" | undefined,
    mode: mode as "base" | "ghost" | "disabled" | undefined,
  })

  return (
    <div>
      <label htmlFor={name} className="sr-only">{name}</label>
      <select
      name={name}
      id={name}
      value={value}
      onChange={onChange}
      disabled={!!disabled}
      className={cn(className, addClass, {"text-gray-500 bg-disabled-bg peer-checked:after:bg-disabled-bg cursor-default" : disabled })}
      style={{ backgroundImage: ARROW, backgroundRepeat: 'no-repeat', backgroundPosition: ARROW_AT[size ?? 'md'], ...style }}
      {...props}
      >
        <option value="">{label}</option>
        {
          options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))
        }
      </select>
    </div>
  )
}

export default Select;