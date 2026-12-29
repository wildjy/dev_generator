/** 회원 모듈(휴대폰 인증 · 회원가입 · 비밀번호)이 요청 · 응답에서 자리를 찾는 규칙 — 번호 · 인증번호 · 확인 결과 */
import { type ApiInput, buildSpec, type ComponentInput, defaultApiSettings, type FieldAccess, fieldInfos, type FormChecks, isIdent, koLabel, unwrap } from '@/entities/api';
import type { ModuleInput, ModuleItem } from '../model/types';
import { apiOf } from './bind';

export interface Need {
  name: string;
  /** string · number · boolean, 그 밖(객체 · 배열)은 화면이 채울 수 없다 */
  type: string;
  required: boolean;
  desc: string;
  options: string[];
  example: string;
}
/** 요청 값 전부 — 경로 · 쿼리 · 본문의 첫 단계 */
export function needsOf(api: ApiInput): Need[] {
  const s = buildSpec(api, defaultApiSettings(), 3);
  let sample: Record<string, unknown> = {};
  try {
    const x: unknown = JSON.parse(api.bodyExample || '{}');
    if (x && typeof x === 'object' && !Array.isArray(x)) sample = x as Record<string, unknown>;
  } catch {
    // 예시가 JSON 이 아니면 형식을 짐작하지 않는다
  }
  const row = (name: string, r?: (typeof s.queryParams)[number]): Need => ({ name, type: r?.type ?? 'object', required: r?.required ?? true, desc: r?.desc ?? '', options: (r?.enum ?? []).map(String), example: r?.example || String(sample[name] ?? '') });
  return [...[...s.pathParams, ...s.queryParams, ...s.bodyRows].map((r) => row(r.name, r)), ...(s.bodyFields ?? []).map((f) => row(f.name, f.row))];
}
/** 본문을 통째로 받는 API(배열 본문 등)는 값을 하나씩 넣을 수 없다 */
export const isWholeBody = (api: ApiInput) => buildSpec(api, defaultApiSettings(), 3).bodyMode === 'exampleWhole';

/** 응답의 첫 단계 값 */
export function resultFields(api: ApiInput): FieldAccess[] {
  const spec = buildSpec(api, defaultApiSettings(), 3);
  const root = spec.respModel?.root;
  if (spec.respKind !== 'json' || root?.kind !== 'object') return [];
  return root.fields.flatMap((f) => {
    const u = unwrap(f.shape);
    const maybe = u.nullable || !!f.optional;
    return u.shape.kind === 'prim' ? [{ key: f.key, shape: u.shape, nullable: maybe, path: [{ key: f.key, maybe }] } as FieldAccess] : [];
  });
}
const prim = (f: FieldAccess) => (f.shape.kind === 'prim' ? f.shape.t : '');

const PHONE = /phone|mobile|cell|(^|_)hp|tel(no)?$/i;
const CODE = [/^(code|otp|pin)$/i, /(auth|verif|cert|sms|otp).*(code|no|num(ber)?)$/i, /code|otp/i];
const TOKEN = /token|verif|certif|auth/i;
const own = (m: ModuleItem, k: string) => String(m.options[k] ?? '');

export interface PhonePlan {
  /** 발송 · 확인 요청에서 번호 · 인증번호를 넣을 값 */
  phone: Need | undefined;
  checkPhone: Need | undefined;
  code: Need | undefined;
  /** 번호 · 인증번호가 아닌 값 — 발송 응답에서 잇거나(from) 정해 둔 값 */
  rest: { slot: 'send' | 'check'; need: Need; from?: FieldAccess; value: string }[];
  /** 번호를 하이픈 넣어 보낸다 */
  dash: boolean;
  digits: number;
  /** 발송 응답의 유효 시간(초) */
  expires: FieldAccess | undefined;
  /** 확인 응답의 성공 여부 */
  ok: FieldAccess | undefined;
}
export function phonePlan(v: ModuleInput, m: ModuleItem): PhonePlan | null {
  const send = apiOf(v, m, 'send');
  const check = apiOf(v, m, 'check');
  if (!send || !check) return null;
  const a = needsOf(send);
  const b = needsOf(check);
  const phoneOf = (l: Need[]) => l.find((x) => ['string', 'number'].includes(x.type) && PHONE.test(x.name) && !/purpose|type/i.test(x.name));
  const phone = phoneOf(a);
  const checkPhone = phoneOf(b);
  const left = b.filter((x) => x !== checkPhone && ['string', 'number'].includes(x.type) && !/country|purpose|type/i.test(x.name));
  const code = CODE.map((re) => left.find((x) => re.test(x.name))).find(Boolean);
  const sent = resultFields(send);
  const value = (slot: string, x: Need) => own(m, `x_${slot}_${x.name}`) || (x.options[0] ?? '');
  return {
    phone,
    checkPhone,
    code,
    rest: [
      ...a.filter((x) => x !== phone).map((need) => ({ slot: 'send' as const, need, value: value('send', need) })),
      // 확인 요청의 나머지 — 발송 응답에 같은 값이 있으면 잇고, 발송에도 넣은 값(용도 등)이면 같은 것을 보낸다
      ...b.filter((x) => x !== checkPhone && x !== code).map((need) => {
        const from = sent.find((f) => f.key === need.name && prim(f) === need.type && isIdent(f.key));
        const same = a.find((x) => x !== phone && x.name === need.name);
        return { slot: 'check' as const, need, from, value: own(m, `x_check_${need.name}`) || (same ? value('send', same) : value('check', need)) };
      }),
    ],
    dash: phone?.type !== 'number' && (own(m, 'phoneLook') ? own(m, 'phoneLook') === 'dash' : /\d-\d/.test(phone?.example ?? '')),
    digits: Math.min(Math.max(Number(own(m, 'digits')) || 6, 4), 8),
    expires: sent.find((f) => prim(f) === 'number' && /expire|ttl|valid|limit.*sec|seconds/i.test(f.key)),
    ok: resultFields(check).find((f) => prim(f) === 'boolean' && /verif|success|match|valid|result|^(is_?)?ok$/i.test(f.key)),
  };
}

export const FIXED_TYPES = ['string', 'number', 'boolean'];
/** 정해 둔 값 → 코드 */
export const fixedExpr = (need: Need, value: string) => (need.type === 'string' ? `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` : value.trim());

export function phoneErrors(v: ModuleInput, m: ModuleItem): string[] {
  const p = phonePlan(v, m);
  if (!p) return [];
  const out: string[] = [];
  if (!p.phone) out.push('인증번호 발송 API 에 휴대폰 번호로 보이는 요청 값이 없습니다.');
  if (!p.code) out.push('인증번호 확인 API 에 인증번호로 보이는 요청 값이 없습니다.');
  for (const r of p.rest) {
    const what = `${r.slot === 'send' ? '발송' : '확인'} API 의 ${r.need.name}`;
    if (r.from || (!r.need.required && !r.value)) continue;
    if (!FIXED_TYPES.includes(r.need.type)) out.push(`${what}: 객체 · 배열이라 채울 수 없습니다.`);
    else if (!r.value.trim()) out.push(`${what}: 보낼 값을 적어 주세요.`);
    else if (r.need.type === 'number' && !Number.isFinite(Number(r.value))) out.push(`${what}: 숫자로 적어 주세요.`);
    else if (r.need.type === 'boolean' && !['true', 'false'].includes(r.value.trim())) out.push(`${what}: true 또는 false 로 적어 주세요.`);
  }
  return out;
}

/** 가입 · 비밀번호 폼의 입력칸 자리 — 직접 고른 것(f_…, '-' = 쓰지 않음), 없으면 이름으로 */
export function accountFields(m: ModuleItem, s: ComponentInput) {
  const infos = s.form ? fieldInfos(s.form) : [];
  const text = infos.filter((i) => i.f.type === 'string' && !i.isFile);
  const pick = (k: string, auto: (typeof infos)[number] | undefined) => (own(m, `f_${k}`) === '-' ? undefined : own(m, `f_${k}`) ? infos.find((i) => i.key === own(m, `f_${k}`)) : auto);
  const secrets = text.filter((i) => i.f.control === 'password');
  const into = secrets.find((i) => /confirm|check|again|repeat|re_?(password|type)/i.test(i.key));
  const secret = pick('secret', secrets.find((i) => i !== into && /new/i.test(i.key)) ?? secrets.find((i) => i !== into && !/current|old/i.test(i.key)));
  const phone = pick('phone', text.find((i) => PHONE.test(i.key)));
  return {
    all: text,
    booleans: infos.filter((i) => i.f.type === 'boolean'),
    secret,
    into: into === secret ? undefined : into,
    phone,
    token: pick('token', text.find((i) => i !== phone && !secrets.includes(i) && TOKEN.test(i.key))),
    unique: pick('unique', text.find((i) => /^(login|user|member)?_?id$/i.test(i.key)) ?? text.find((i) => /login|account|nick|email/i.test(i.key))),
  };
}

/** 확인 응답에서 폼으로 넘길 값 — 이름이 같은 것, 없으면 토큰으로 보이는 글자 */
export function tokenField(check: ApiInput, key: string): FieldAccess | undefined {
  const list = resultFields(check).filter((f) => prim(f) === 'string');
  return list.find((f) => f.key === key) ?? list.find((f) => TOKEN.test(f.key));
}

/** 중복 확인 응답 읽는 법 — 고른 것(필드:true/false, '-' = 오류가 없으면), 없으면 이름으로 */
export function uniquePlan(api: ApiInput, m: ModuleItem): { field: FieldAccess; ok: boolean } | null {
  const list = resultFields(api).filter((f) => prim(f) === 'boolean');
  const set = own(m, 'uniqueWhen');
  if (set === '-') return null;
  if (set) {
    const [key, x] = set.split(':');
    const field = list.find((f) => f.key === key);
    if (field) return { field, ok: x === 'true' };
  }
  const good = list.find((f) => /avail|usable|possible|unique|^(is_?)?ok$/i.test(f.key));
  if (good) return { field: good, ok: true };
  const bad = list.find((f) => /dup|exist|used|taken/i.test(f.key));
  return bad ? { field: bad, ok: false } : null;
}

export const DEFAULT_TERMS = [{ label: '이용약관', required: true }, { label: '개인정보 수집 · 이용', required: true }, { label: '소식 받기', required: false }];

export function formChecks(v: ModuleInput, m: ModuleItem, s: ComponentInput): FormChecks {
  const f = accountFields(m, s);
  const verify = !!apiOf(v, m, 'send') && !!apiOf(v, m, 'check') && !!(f.phone || f.token);
  // 요청에 동의 여부를 담는 칸이 있으면 그 칸이 약관이 된다
  const agree = f.booleans.filter((i) => /agree|terms|consent|policy/i.test(i.key));
  const terms = agree.length ? agree.map((i) => ({ label: i.label === i.key ? koLabel(i.key) || i.key : i.label, required: i.f.required, key: i.key })) : DEFAULT_TERMS;
  return {
    submit: m.def === 'signup' ? '가입하기' : '비밀번호 바꾸기',
    ...(m.def === 'signup' && f.unique && apiOf(v, m, 'unique') ? { unique: f.unique.key } : {}),
    ...(verify ? { verify: { ...(f.phone ? { phone: f.phone.key } : {}), ...(f.token ? { token: f.token.key } : {}) } } : {}),
    ...(f.secret ? { again: { key: f.secret.key, ...(f.into ? { into: f.into.key } : {}) } } : {}),
    ...(m.def === 'signup' && m.options.terms !== false ? { terms } : {}),
  };
}

export function accountErrors(v: ModuleInput, m: ModuleItem, s: ComponentInput): string[] {
  const out: string[] = [];
  const f = accountFields(m, s);
  const send = apiOf(v, m, 'send');
  const check = apiOf(v, m, 'check');
  const unique = apiOf(v, m, 'unique');
  if (!!send !== !!check) out.push('휴대폰 인증은 발송 API 와 확인 API 를 둘 다 골라야 합니다.');
  if (send && check) {
    out.push(...phoneErrors(v, m));
    if (!f.phone && !f.token) out.push('보내는 API 에 휴대폰 번호 · 인증 결과를 담을 입력칸이 없어 인증을 이을 수 없습니다.');
    if (f.token && !tokenField(check, f.token.key)) out.push(`인증 확인 응답에 ${f.token.key} 로 넘길 글자 값이 없습니다 — 인증 결과를 담을 칸을 "쓰지 않음" 으로 두거나 API 를 바꾸세요.`);
  }
  if (unique && m.def === 'signup') {
    if (!f.unique) out.push('중복 확인을 할 입력칸을 고르세요.');
    const left = needsOf(unique).filter((x) => x.required);
    if (left.length !== 1 || !['string'].includes(left[0].type)) out.push('중복 확인 API 는 꼭 필요한 요청 값이 글자 하나여야 합니다.');
  }
  return out;
}
/** 중복 확인 요청에서 값을 넣을 자리 */
export const uniqueNeed = (api: ApiInput) => needsOf(api).find((x) => x.required && x.type === 'string');
