import { useState } from 'react';
import { primary } from '../styles';
import { Modal } from './Modal';

/** 화면(부모) — 열려 있는지를 기억하고, 닫는 방법을 자식에게 넘긴다 */
export function PhonePopup() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" className={primary} onClick={() => setIsOpen(true)}>
        휴대폰 번호 관리
      </button>
      {isOpen && (
        <Modal title="휴대폰 번호 관리" onClose={() => setIsOpen(false)}>
          <p className="text-sm">다음 단계에서 여기에 번호 목록을 넣습니다.</p>
        </Modal>
      )}
    </>
  );
}
