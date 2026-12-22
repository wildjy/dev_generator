/** 버튼 — sharedUI Button 을 이 도구 크기(size auto)로 맞춘 얇은 래퍼. 아이콘 · 행 · 복사 버튼은 sharedUI/Button */
import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Button, ButtonLink } from '../sharedUI/Button';
import { cn } from '../sharedUI/common/cn';

type BtnProps = ComponentProps<typeof Button>;

/**
 * 버튼 크기 덧입히기 — sharedUI Button(size auto) 위에. lg = 화면 아래 고정 실행 버튼(출력 · 테스트 실행):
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
