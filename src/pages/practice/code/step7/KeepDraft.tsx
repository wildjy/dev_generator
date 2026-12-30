import { useState } from 'react';
import { Provider, useSelector } from 'react-redux';
import { Modal } from '../step1/Modal';
import { primary } from '../styles';
import { phoneDraft } from './phoneDraftSlice';
import { PhoneVerify } from './PhoneVerify';
import { store } from './store';

function VerifyButton() {
  const [isOpen, setIsOpen] = useState(false);
  // 팝업 밖의 다른 컴포넌트도 같은 값을 읽을 수 있다
  const draft = useSelector(phoneDraft.selectors.selectPhone);

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button type="button" className={primary} onClick={() => setIsOpen(true)}>
        {draft ? '이어서 인증하기' : '휴대폰 인증'}
      </button>
      {draft && <span role="status">적던 번호: {draft}</span>}
      {isOpen && (
        <Modal title="휴대폰 인증" onClose={() => setIsOpen(false)}>
          <PhoneVerify purpose="SIGN_UP" onVerified={() => setIsOpen(false)} />
        </Modal>
      )}
    </div>
  );
}

/** Provider 는 앱 맨 위(layout · main)에 한 번만 둔다 — 여기서는 실습이라 함께 적었다 */
export function KeepDraft() {
  return (
    <Provider store={store}>
      <VerifyButton />
    </Provider>
  );
}
