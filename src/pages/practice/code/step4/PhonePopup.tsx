import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Modal } from '../step1/Modal';
import { PhoneList } from '../step3/PhoneList';
import { button, primary } from '../styles';
import { PhoneVerify } from './PhoneVerify';

export function PhonePopup() {
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const queryClient = useQueryClient();

  const added = () => {
    setIsAdding(false);
    queryClient.invalidateQueries({ queryKey: ['member', 'memberPhones'] });
  };

  return (
    <>
      <button type="button" className={primary} onClick={() => setIsOpen(true)}>
        휴대폰 번호 관리
      </button>
      {isOpen && (
        <Modal title="휴대폰 번호 관리" onClose={() => setIsOpen(false)}>
          <div className="flex flex-col gap-4">
            <PhoneList />
            {isAdding ? (
              <PhoneVerify purpose="CHANGE_PHONE" onVerified={added} />
            ) : (
              <button type="button" className={button} onClick={() => setIsAdding(true)}>
                번호 추가
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
