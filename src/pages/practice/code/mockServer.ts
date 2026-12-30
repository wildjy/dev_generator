/**
 * 실습용 가짜 서버 — 번호 목록 · 인증번호를 이 탭의 메모리에만 둔다 (새로 고침하면 처음으로).
 * 진짜 서버가 하는 판단(남은 시간 · 번호 맞는지)을 여기서도 서버 쪽에서 한다.
 */
import type { Phone } from './model/member.types';

export interface MockState {
  /** 마지막으로 보낸 인증번호 — 문자를 받은 것처럼 보여 준다 */
  sms: { code: string; to: string } | null;
  /** 켜면 모든 요청이 실패한다 */
  fail: boolean;
  /** 켜면 인증 시간이 10초 — 시간이 지난 모습을 보려고 */
  short: boolean;
  /** 처음으로 되돌린 횟수 — 바뀌면 모든 단계의 화면을 새로 그린다 */
  round: number;
}

const FIRST: Phone[] = [
  { phoneId: 11, maskedNumber: '010-****-5678', isCurrentBrowser: true, registeredAt: '2026-12-14T10:00:00' },
  { phoneId: 12, maskedNumber: '010-****-4321', isCurrentBrowser: false, registeredAt: '2026-12-10T09:30:00' },
];
let phones = FIRST;
let nextId = 13;
let pending: { code: string; to: string; purpose: string; endsAt: number } | null = null;
let state: MockState = { sms: null, fail: false, short: false, round: 0 };
const listeners = new Set<() => void>();

const set = (next: Partial<MockState>) => {
  state = { ...state, ...next };
  listeners.forEach((fn) => fn());
};
export const mock = {
  get: () => state,
  set,
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
  reset: () => {
    phones = FIRST;
    pending = null;
    set({ sms: null, fail: false, short: false, round: state.round + 1 });
  },
};

const json = (body: unknown, status = 200) => Response.json(body, { status });
const wrong = (message: string) => json({ message }, 400);

async function answer(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname.replace('/api/v1/', '');
  const route = `${request.method} ${path}`;
  if (state.fail) return wrong('서버가 요청을 처리하지 못했습니다. (실습: 실패로 답하기)');
  if (route === 'GET members/me/phones') return json({ phones });
  if (route.startsWith('DELETE members/me/phones/')) {
    const id = Number(path.split('/').pop());
    if (!phones.some((p) => p.phoneId === id)) return wrong('이미 해제한 번호입니다.');
    phones = phones.filter((p) => p.phoneId !== id);
    return new Response(null, { status: 204 });
  }
  if (route === 'POST members/phone-codes') {
    const { phoneNumber, purpose } = (await request.json()) as { phoneNumber: string; purpose: string };
    const seconds = state.short ? 10 : 180;
    const code = String(Math.floor(100000 + Math.random() * 900000));
    pending = { code, to: phoneNumber, purpose, endsAt: Date.now() + seconds * 1000 };
    set({ sms: { code, to: phoneNumber } });
    return json({ expiresInSeconds: seconds, remainingCount: 4 });
  }
  if (route === 'POST members/phone-codes/verify') {
    const { code } = (await request.json()) as { code: string };
    if (!pending) return wrong('인증번호를 먼저 받아 주세요.');
    if (Date.now() > pending.endsAt) return wrong('시간이 지났습니다. 인증번호를 다시 받아 주세요.');
    if (code !== pending.code) return wrong('인증번호가 맞지 않습니다.');
    if (pending.purpose === 'CHANGE_PHONE') phones = [...phones, { phoneId: nextId++, maskedNumber: `010-****-${pending.to.slice(-4)}`, isCurrentBrowser: false, registeredAt: new Date().toISOString() }];
    pending = null;
    set({ sms: null });
    return new Response(null, { status: 204 });
  }
  return json({ message: `없는 주소입니다: ${route}` }, 404);
}

/** fetch 대신 — 0.4초 뒤에 답해 "불러오는 중" 도 보이게 한다 */
export const mockFetch: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  await new Promise((done) => setTimeout(done, 400));
  return answer(request);
};
