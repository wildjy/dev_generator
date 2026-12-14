import { useState } from 'react';
import { LOCAL_ICONS } from '@/shared/config/icons';
import { cn, Modal, ToolButton } from '@/shared/ui';

/** sharedUI 가 쓰는 로컬 아이콘 목록 */
export function IconGallery({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [dark, setDark] = useState(false);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`로컬 아이콘 ${LOCAL_ICONS.length}종`}
      desc="sharedUI 컴포넌트가 쓰는 아이콘입니다. 모두 로컬 SVG(public/icons)라 폐쇄망에서도 표시됩니다."
      width="md:w-[760px]"
      footer={
        <>
          <ToolButton onClick={() => setDark(!dark)}>{dark ? '밝은 배경' : '어두운 배경'}</ToolButton>
          <ToolButton mode="primary" onClick={onClose}>
            닫기
          </ToolButton>
        </>
      }
    >
      <ul className="grid grid-cols-3 md:grid-cols-5 gap-2">
        {LOCAL_ICONS.map((name) => {
          const onDark = dark || /white/.test(name) || name === 'icon_checked.svg' || name === 'icon_checkbox_checked.svg';
          return (
            <li key={name} className="flex flex-col items-center gap-1.5 p-2 border border-grayBlue-200 rounded-lg">
              <span className={cn('w-full h-16 flex items-center justify-center rounded', onDark ? 'bg-[#272727]' : 'bg-grayBlue-50')}>
                <img src={`icons/${name}`} alt={name} className="max-w-[56px] max-h-[40px]" />
              </span>
              <code className="text-[10px] text-gray-500 break-all text-center leading-tight">{name.replace('.svg', '')}</code>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
