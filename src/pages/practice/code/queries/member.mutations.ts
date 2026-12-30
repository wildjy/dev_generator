import { useMutation } from '@tanstack/react-query';
import { deleteMemberPhone, sendPhoneCode, verifyPhoneCode } from '../api';
import type { SendPhoneCodeRequest } from '../model/member.types';

/** 내 휴대폰 번호 해제 */
export const useDeleteMemberPhoneMutation = () =>
  useMutation({
    mutationFn: (phoneId: number) => deleteMemberPhone(phoneId),
  });

/** 회원 휴대폰 인증번호 발송 (가입 · 번호 변경) */
export const useSendPhoneCodeMutation = () =>
  useMutation({
    mutationFn: (body: SendPhoneCodeRequest) => sendPhoneCode(body),
  });

/** 회원 휴대폰 인증번호 확인 */
export const useVerifyPhoneCodeMutation = () =>
  useMutation({
    mutationFn: (code: string) => verifyPhoneCode(code),
  });
