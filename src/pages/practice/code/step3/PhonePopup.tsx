import { useState } from 'react';
import { Modal } from '../step1/Modal';
import { primary } from '../styles';
import { PhoneList } from './PhoneList';

export function PhonePopup() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" className={primary} onClick={() => setIsOpen(true)}>
        휴대폰 번호 관리
      </button>
      {isOpen && (
        <Modal title="휴대폰 번호 관리" onClose={() => setIsOpen(false)}>
          <PhoneList />
        </Modal>
      )}
    </>
  );
}
