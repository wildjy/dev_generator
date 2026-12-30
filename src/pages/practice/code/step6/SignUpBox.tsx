import { useState } from 'react';
import { primary } from '../styles';
import { PhoneVerifyModal } from './PhoneVerifyModal';

/** 첫 번째 쓰는 곳 — 가입할 때. 인증한 번호를 화면에 남긴다 */
export function SignUpBox() {
  const [isOpen, setIsOpen] = useState(false);
  const [verified, setVerified] = useState('');

  return (
    <section className="flex flex-wrap items-center gap-3 text-sm">
      <b>회원가입</b>
      <button type="button" className={primary} onClick={() => setIsOpen(true)}>
        휴대폰 인증
      </button>
      {verified && <span role="status">인증한 번호: {verified}</span>}
      {isOpen && (
        <PhoneVerifyModal
          title="가입 휴대폰 인증"
          purpose="SIGN_UP"
          onClose={() => setIsOpen(false)}
          onVerified={(phone) => {
            setVerified(phone);
            setIsOpen(false);
          }}
        />
      )}
    </section>
  );
}
