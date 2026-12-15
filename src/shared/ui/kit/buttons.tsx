/** 버튼 — sharedUI Button 래퍼 */
import type { ComponentProps } from 'react';
import { Button, ButtonLink } from '../sharedUI/Button';
import { cn } from '../sharedUI/common/cn';

type BtnProps = ComponentProps<typeof Button>;

/** 보조 버튼 (sharedUI Button · size auto) */
export function ToolButton({ addClass, mode = 'quarter', ...props }: BtnProps) {
  return <Button size="auto" mode={mode} addClass={cn('w-auto grow-0 bg-white', mode === 'primary' && 'bg-blue-800', addClass)} {...props} />;
}

/** 화면 이동 링크 — 보조 버튼 모양의 `<a>` (sharedUI ButtonLink · tag a). 이동만 하는 버튼은 이것으로 */
export function ToolLink({ addClass, mode = 'quarter', ...props }: ComponentProps<typeof ButtonLink>) {
  return <ButtonLink tag="a" size="auto" mode={mode} addClass={cn('w-auto grow-0 bg-white', addClass)} {...props} />;
}

/** 주요 실행 버튼 (sharedUI Button · size auto) */
export function PrimaryButton({ addClass, ...props }: BtnProps) {
  return <Button size="auto" mode="primary" addClass={cn('w-full md:w-full', addClass)} {...props} />;
}
