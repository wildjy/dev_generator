import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { PhoneList } from '../step3/PhoneList';
import { primary } from '../styles';
import { PhoneVerifyModal } from './PhoneVerifyModal';

/** 두 번째 쓰는 곳 — 번호를 더할 때. 인증이 끝나면 목록을 다시 받는다 */
export function AddPhoneBox() {
  const [isOpen, setIsOpen] = useState(false);
  const queryClient = useQueryClient();

  return (
    <section className="flex flex-col items-start gap-3 text-sm">
      <div className="w-full max-w-sm">
        <PhoneList />
      </div>
      <button type="button" className={primary} onClick={() => setIsOpen(true)}>
        번호 추가
      </button>
      {isOpen && (
        <PhoneVerifyModal
          title="새 번호 추가"
          purpose="CHANGE_PHONE"
          onClose={() => setIsOpen(false)}
          onVerified={() => {
            queryClient.invalidateQueries({ queryKey: ['member', 'memberPhones'] });
            setIsOpen(false);
          }}
        />
      )}
    </section>
  );
}
