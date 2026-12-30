import type { SendPhoneCodeRequest } from '../model/member.types';
import { Modal } from '../step1/Modal';
import { PhoneVerify } from '../step5/PhoneVerify';

interface PhoneVerifyModalProps {
  /** 쓰는 곳마다 다른 것만 props 로 받는다 */
  title: string;
  purpose: SendPhoneCodeRequest['purpose'];
  onClose: () => void;
  onVerified: (phone: string) => void;
}

/** 휴대폰 인증 모달 — 어디서 열렸는지는 모른다 */
export function PhoneVerifyModal({ title, purpose, onClose, onVerified }: PhoneVerifyModalProps) {
  return (
    <Modal title={title} onClose={onClose}>
      <PhoneVerify purpose={purpose} onVerified={onVerified} />
    </Modal>
  );
}
