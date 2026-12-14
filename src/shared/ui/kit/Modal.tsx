/** 팝업 */
import LayerPopup from '../sharedUI/LayerPopup/LayerPopup';
import type { ReactNode } from 'react';
import { ButtonBox } from '../sharedUI/Button';
import { cn } from '../sharedUI/common/cn';
import { SubTitle } from '../sharedUI/Title/SubTitle';
import { Title } from '../sharedUI/Title/Title';
import { ToolButton } from './buttons';

/**
 * sharedUI LayerPopup 래퍼. 우상단 닫기(X) · ESC · 바깥 클릭 · 하단 버튼으로 닫는다.
 */
export function Modal({
  open,
  onClose,
  title,
  desc,
  children,
  footer,
  width = 'md:w-[640px]',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  desc?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  return (
    <LayerPopup
      isOpen={open}
      OpenEvent={onClose}
      outClose
      round="xl"
      // 닫기(X) 줄을 제목 위로 올린다 — 제목 영역이 음수 여백으로 X 버튼을 덮어 클릭이 안 되던 문제
      addClass={cn('w-[92vw] max-h-[88vh] flex flex-col md:pt-4 md:pb-6 md:px-7 [&>div:first-child]:relative [&>div:first-child]:z-10', width)}
    >
      <LayerPopup.Header addClass="-mt-6 md:-mt-8 mb-3 pr-10">
        <Title tag="h2" title={title} addClass="text-lg md:text-lg lg:text-lg" />
        {desc && <SubTitle addClass="mt-1 text-2xs md:text-xs lg:text-xs">{desc}</SubTitle>}
      </LayerPopup.Header>
      <LayerPopup.Body addClass="mt-0 md:mt-0">{open && children}</LayerPopup.Body>
      <LayerPopup.Footer addClass="mt-4 md:mt-5">
        <ButtonBox align="right" addClass="mt-0 gap-2">
          {footer ?? (
            <ToolButton mode="primary" onClick={onClose}>
              닫기
            </ToolButton>
          )}
        </ButtonBox>
      </LayerPopup.Footer>
    </LayerPopup>
  );
}
