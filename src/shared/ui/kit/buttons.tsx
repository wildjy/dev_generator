/** 버튼 — sharedUI Button 래퍼 */
import type { ComponentProps } from 'react';
import { Button } from '../sharedUI/Button';
import { cn } from '../sharedUI/common/cn';

type BtnProps = ComponentProps<typeof Button>;

/** 보조 버튼 (sharedUI Button · size auto) */
export function ToolButton({ addClass, mode = 'quarter', ...props }: BtnProps) {
  return <Button size="auto" mode={mode} addClass={cn('w-auto grow-0 bg-white', mode === 'primary' && 'bg-blue-800', addClass)} {...props} />;
}

/** 주요 실행 버튼 (sharedUI Button · size lg) */
export function PrimaryButton({ addClass, ...props }: BtnProps) {
  return <Button size="lg" mode="primary" addClass={cn('w-full md:w-full font-bold', addClass)} {...props} />;
}
