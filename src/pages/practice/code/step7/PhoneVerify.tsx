import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { SendPhoneCodeRequest } from '../model/member.types';
import { useSendPhoneCodeMutation, useVerifyPhoneCodeMutation } from '../queries/member.mutations';
import { useCountdown } from '../step5/useCountdown';
import { button, input, primary } from '../styles';
import { phoneDraft } from './phoneDraftSlice';

interface PhoneVerifyProps {
  purpose: SendPhoneCodeRequest['purpose'];
  /** 인증이 끝나면 — 그다음 할 일은 부모가 정한다 */
  onVerified: (phone: string) => void;
}

const onlyNumber = (text: string) => text.replace(/\D/g, '');
/** 175 → 2:55 */
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** 번호 입력 → 인증번호 받기 → 남은 시간 안에 확인 */
export function PhoneVerify({ purpose, onVerified }: PhoneVerifyProps) {
  // 전화번호만 store 에 둔다 — 팝업이 사라져도 남는다
  const phone = useSelector(phoneDraft.selectors.selectPhone);
  const dispatch = useDispatch();
  const setPhone = (next: string) => dispatch(phoneDraft.actions.setPhone(next));
  const [code, setCode] = useState('');
  const [isSent, setIsSent] = useState(false);
  const send = useSendPhoneCodeMutation();
  const check = useVerifyPhoneCodeMutation();
  const { left, start } = useCountdown();
  const isExpired = isSent && left === 0;
  const isBusy = send.isPending || check.isPending;

  const sendCode = () => {
    check.reset();
    send.mutate({ phoneNumber: phone, purpose }, {
      onSuccess: (result) => {
        start(result.expiresInSeconds); // 시간은 서버가 정한다
        setCode('');
        setIsSent(true);
      },
    });
  };
  const checkCode = () =>
    check.mutate(code, {
      onSuccess: () => {
        dispatch(phoneDraft.actions.clear()); // 다 쓴 값은 지운다
        onVerified(phone);
      },
    });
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
        <div className="flex items-center gap-2">
          <input className={input} inputMode="numeric" autoComplete="one-time-code" aria-label="인증번호" placeholder="6자리" value={code} disabled={isExpired} onChange={(e) => setCode(onlyNumber(e.target.value).slice(0, 6))} />
          <span className="w-10 shrink-0 text-right text-sm tabular-nums text-gray-500">{clock(left)}</span>
          <button type="button" className={primary} disabled={code.length !== 6 || isExpired || isBusy} onClick={checkCode}>
            {check.isPending ? '확인 중…' : '확인'}
          </button>
        </div>
      )}
      {isSent && (
        <div className="flex items-center justify-between gap-2 text-sm text-gray-500">
          <span role="status">{isExpired ? '시간이 지났습니다. 다시 받아 주세요.' : '인증번호를 보냈습니다.'}</span>
          <button type="button" className={button} disabled={isBusy} onClick={sendCode}>
            다시 받기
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
