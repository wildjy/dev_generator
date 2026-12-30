import { useEffect, useRef, useSyncExternalStore } from 'react';
import { mock } from '../code/mockServer';

/** 받은 문자 — 가짜 서버가 만든 인증번호를 보여 준다. 팝업(dialog) 위에도 보이게 popover 로 띄운다 */
export function SmsToast() {
  const { sms } = useSyncExternalStore(mock.subscribe, mock.get);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sms) box.current?.showPopover?.();
  }, [sms]);
  if (!sms) return null;
  return (
    <div key={sms.code} ref={box} popover="manual" role="status" data-sms={sms.code} className="fixed inset-auto bottom-4 left-1/2 m-0 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border border-blue-800 bg-white px-4 py-3 text-sm text-gray-900 shadow-lg">
      실습용 문자 — 인증번호 <b className="tabular-nums text-blue-800">{sms.code}</b>
    </div>
  );
}
