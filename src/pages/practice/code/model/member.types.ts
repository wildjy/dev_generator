// ── 응답 타입 (GET /api/v1/members/me/phones)
export interface MemberPhones {
  phones: Phone[];
}

export interface Phone {
  phoneId: number;
  /** 휴대폰 번호 */
  maskedNumber: string;
  /** 이 브라우저에서 인증 */
  isCurrentBrowser: boolean;
  /** 등록 일시 */
  registeredAt: string;
}

// ── 응답 타입 (POST /api/v1/members/phone-codes)
export interface PhoneCodeSent {
  expiresInSeconds: number;
  remainingCount: number;
}

// ── 요청 Body 타입
export interface SendPhoneCodeRequest {
  /** 휴대폰 번호 (숫자만) */
  phoneNumber: string;
  /** 인증 용도 */
  purpose: 'SIGN_UP' | 'CHANGE_PHONE';
}
