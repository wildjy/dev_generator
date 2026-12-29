/** 휴대폰 인증 미리 보기 — 목 서버가 인증번호를 만들어 "테스트 문자"로 알려 주고, 확인 요청의 번호가 맞는지 실제처럼 가린다 */
import type { ApiInput, Spec } from '@/entities/api';

export interface PhoneCodePlan {
  send: ApiInput;
  check: ApiInput;
  /** 발송 · 확인 요청에서 번호 · 인증번호가 든 값의 이름 */
  phone: string;
  checkPhone?: string;
  code: string;
  digits: number;
  /** 확인 응답의 성공 여부 — 없으면 틀렸을 때 400 으로 답한다 */
  ok?: string;
}
export interface TestSms {
  phone: string;
  code: string;
  /** 몇 번째 문자인지 — 다시 받으면 앞의 번호는 쓸 수 없다 */
  no: number;
}
type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const onlyNumber = (x: unknown) => String(x ?? '').replace(/\D/g, '');
const parse = (s: string | null): unknown => {
  try {
    return JSON.parse(s || 'null');
  } catch {
    return null;
  }
};
/** 이 API 의 요청인지 — 주소의 끝이 경로와 같고 메서드가 같다 */
const isCall = (s: Spec, method: string, url: URL) =>
  s.method === method &&
  new RegExp(`${s.rawPath.split('?')[0].split(/\{[^}]+\}/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]+')}/?$`).test(url.pathname);
/** 요청에 담긴 값 — 쿼리 · 본문(JSON · 폼) */
const read = (name: string, url: URL, body: string | null): unknown => {
  if (url.searchParams.has(name)) return url.searchParams.get(name);
  const b = parse(body);
  return isObj(b) ? b[name] : new URLSearchParams(body ?? '').get(name);
};

export function createPhoneMock(plans: (PhoneCodePlan & { sendSpec: Spec; checkSpec: Spec })[]) {
  const sent = new Map<number, TestSms>();
  let last: TestSms | null = null;
  let no = 0;
  return {
    /** 가장 최근에 보낸 문자 */
    last: () => last,
    /** 발송이 성공한 뒤 — 새 번호를 만든다. 첫 자리는 0 이 아니다 (숫자로 받는 API 에서 자릿수가 줄지 않게) */
    record(method: string, url: URL, body: string | null) {
      plans.forEach((p, i) => {
        if (!isCall(p.sendSpec, method, url)) return;
        const from = 10 ** (p.digits - 1);
        last = { phone: String(read(p.phone, url, body) ?? ''), code: String(from + Math.floor(Math.random() * 9 * from)), no: ++no };
        sent.set(i, last);
      });
    },
    /** 확인 요청 — 번호가 다르면 실패로 답한다. 맞으면 null (평소 응답 예시) */
    check(method: string, url: URL, body: string | null): Response | null {
      const i = plans.findIndex((p) => isCall(p.checkSpec, method, url));
      if (i < 0) return null;
      const p = plans[i];
      const sms = sent.get(i);
      const samePhone = !p.checkPhone || onlyNumber(read(p.checkPhone, url, body)) === onlyNumber(sms?.phone);
      if (sms && samePhone && onlyNumber(read(p.code, url, body)) === sms.code) return null;
      const sample = parse(p.check.responseExample);
      if (p.ok && isObj(sample)) {
        const key = p.checkSpec.wrapper?.key;
        const inner = key ? sample[key] : undefined;
        return Response.json(key && isObj(inner) ? { ...sample, [key]: { ...inner, [p.ok]: false } } : { ...sample, [p.ok]: false });
      }
      return Response.json({ message: '인증번호가 맞지 않습니다.' }, { status: 400, statusText: 'Bad Request' });
    },
  };
}
