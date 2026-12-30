import { useState } from 'react';
import type { SendPhoneCodeRequest } from '../model/member.types';
import { useSendPhoneCodeMutation, useVerifyPhoneCodeMutation } from '../queries/member.mutations';
import { button, input, primary } from '../styles';

interface PhoneVerifyProps {
  purpose: SendPhoneCodeRequest['purpose'];
  /** 인증이 끝나면 — 그다음 할 일은 부모가 정한다 */
  onVerified: (phone: string) => void;
}

const onlyNumber = (text: string) => text.replace(/\D/g, '');

/** 번호 입력 → 인증번호 받기 → 확인 */
export function PhoneVerify({ purpose, onVerified }: PhoneVerifyProps) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [isSent, setIsSent] = useState(false);
  const send = useSendPhoneCodeMutation();
  const check = useVerifyPhoneCodeMutation();
  const isBusy = send.isPending || check.isPending;

  const sendCode = () => {
    check.reset();
    send.mutate({ phoneNumber: phone, purpose }, {
      onSuccess: () => {
        setCode('');
        setIsSent(true);
      },
    });
  };
  const checkCode = () => check.mutate(code, { onSuccess: () => onVerified(phone) });
  const changePhone = () => {
    send.reset();
    check.reset();
    setIsSent(false);
  };
  // 실패 이유는 서버가 안다 — 화면은 받은 문구를 보여 준다
  const error = check.error ?? send.error;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input className={input} type="tel" inputMode="numeric" aria-label="휴대폰 번호" placeholder="숫자만 입력" value={phone} disabled={isSent || isBusy} onChange={(e) => setPhone(onlyNumber(e.target.value))} />
        {isSent ? (
          <button type="button" className={button} disabled={isBusy} onClick={changePhone}>
            번호 바꾸기
          </button>
        ) : (
          <button type="button" className={primary} disabled={!/^01\d{8,9}$/.test(phone) || isBusy} onClick={sendCode}>
            {send.isPending ? '보내는 중…' : '인증번호 받기'}
          </button>
        )}
      </div>
      {isSent && (
        <div className="flex gap-2">
          <input className={input} inputMode="numeric" autoComplete="one-time-code" aria-label="인증번호" placeholder="6자리" value={code} onChange={(e) => setCode(onlyNumber(e.target.value).slice(0, 6))} />
          <button type="button" className={primary} disabled={code.length !== 6 || isBusy} onClick={checkCode}>
            {check.isPending ? '확인 중…' : '확인'}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error.message}
        </p>
      )}
    </div>
  );
}
