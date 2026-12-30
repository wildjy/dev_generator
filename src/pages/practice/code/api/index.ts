import apiClient from '../client';
import type { MemberPhones, PhoneCodeSent, SendPhoneCodeRequest } from '../model/member.types';

/**
 * 내 휴대폰 번호 목록
 * GET /api/v1/members/me/phones
 */
export const fetchMemberPhones = async (): Promise<MemberPhones> => {
  const response = await apiClient().get('members/me/phones');
  return response.json<MemberPhones>();
};

/**
 * 내 휴대폰 번호 해제
 * DELETE /api/v1/members/me/phones/{phoneId}
 */
export const deleteMemberPhone = async (phoneId: number): Promise<void> => {
  await apiClient().delete(`members/me/phones/${phoneId}`);
};

/**
 * 회원 휴대폰 인증번호 발송 (가입 · 번호 변경)
 * POST /api/v1/members/phone-codes
 */
export const sendPhoneCode = async (body: SendPhoneCodeRequest): Promise<PhoneCodeSent> => {
  const response = await apiClient().post('members/phone-codes', { json: body });
  return response.json<PhoneCodeSent>();
};

/**
 * 회원 휴대폰 인증번호 확인
 * POST /api/v1/members/phone-codes/verify
 */
export const verifyPhoneCode = async (code: string): Promise<void> => {
  await apiClient().post('members/phone-codes/verify', { json: { code } });
};
