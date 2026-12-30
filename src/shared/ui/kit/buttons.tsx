/** 버튼 — sharedUI Button 을 이 도구 크기(size auto)로 맞춘 얇은 래퍼. 아이콘 · 행 · 복사 버튼은 sharedUI/Button */
import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { API_QUERY_ID, menuHref, NAVIGATE_BACK_EVENT } from '@/shared/config/storage';
import { Button, ButtonLink } from '../sharedUI/Button';
import { cn } from '../sharedUI/common/cn';
import { TOOL_HEIGHT } from '../sharedUI/common/controlSize';

type BtnProps = ComponentProps<typeof Button>;

/**
 * 버튼 크기 덧입히기 — sharedUI Button(size auto) 위에. lg = 화면 아래 고정 실행 버튼(출력 · 테스트 실행):
 * 모바일은 손가락으로 누르기 쉽게 40px · 글자 text-md, 태블릿 · PC 는 sharedUI 크기 그대로.
 * (sharedUI 가 sm · md · lg 마다 높이 · 글자를 따로 주므로 같은 단계에 맞춰 덮어쓴다)
 */
export const buttonScaleVariants = cva('px-3 md:px-4', {
  variants: {
    scale: {
      auto: `${TOOL_HEIGHT} text-xs sm:text-xs md:text-sm lg:text-sm`,
      lg: 'h-10 sm:h-10 md:h-[2.5rem] lg:h-[2.375rem] text-md sm:text-md md:text-base lg:text-sm',
    },
  },
  defaultVariants: { scale: 'auto' },
});
type ScaleProps = VariantProps<typeof buttonScaleVariants>;

/** 보조 버튼 색 — danger = 지우거나 비우는 일. 못 누를 때는 글자가 읽히는 옅은 회색 */
export const toolToneVariants = cva('aria-disabled:cursor-not-allowed aria-disabled:border-gray-200 aria-disabled:bg-gray-50 aria-disabled:text-gray-400', {
  variants: { tone: { base: '', danger: 'border-red-600 text-red-600' } },
  defaultVariants: { tone: 'base' },
});

/** 못 누르는 버튼 — sharedUI Button 의 disabled 는 모양만 바꾸고 onClick 은 부르므로 여기서 막는다 */
const blocked = (p: BtnProps) => (p.disabled ? { 'aria-disabled': true, onClick: undefined } : {});

/** 보조 버튼 (sharedUI Button · size auto) */
export function ToolButton({ addClass, mode = 'quarter', scale, tone, ...props }: BtnProps & ScaleProps & VariantProps<typeof toolToneVariants>) {
  return <Button size="auto" mode={mode} addClass={cn('w-auto grow-0 bg-white', mode === 'primary' && 'bg-blue-800', buttonScaleVariants({ scale }), toolToneVariants({ tone }), addClass)} {...props} {...blocked(props)} />;
}

/** 화면 이동 링크 — 보조 버튼 모양의 `<a>` (sharedUI ButtonLink · tag a). 이동만 하는 버튼은 이것으로 */
export function ToolLink({ addClass, mode = 'quarter', ...props }: ComponentProps<typeof ButtonLink>) {
  return <ButtonLink tag="a" size="auto" mode={mode} addClass={cn('w-auto grow-0 bg-white', buttonScaleVariants(), addClass)} {...props} />;
}

/** "← 이전 화면" — 그냥 누르면 지나온 기록의 직전 화면으로 (App 이 기억), 새 탭 · 기록이 없을 때는 API 연동으로 */
export function BackLink({ addClass }: { addClass?: string }) {
  return (
    <ToolLink
      href={menuHref(API_QUERY_ID)}
      addClass={cn('shrink-0 whitespace-nowrap', addClass)}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(NAVIGATE_BACK_EVENT));
      }}
    >
      ← 이전 화면
    </ToolLink>
  );
}

/** 주요 실행 버튼 (sharedUI Button · size auto) */
export function PrimaryButton({ addClass, scale, ...props }: BtnProps & ScaleProps) {
  return <Button size="auto" mode="primary" addClass={cn('w-full md:w-full', buttonScaleVariants({ scale }), toolToneVariants(), addClass)} {...props} {...blocked(props)} />;
}
