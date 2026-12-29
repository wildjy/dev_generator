/**
 * 휴대폰 인증 — 번호 입력 → 발송 → 남은 시간 → 확인 → 완료. 가입 · 비밀번호 화면도 같은 조각을 쓴다.
 * 남은 시간은 끝나는 시각에서 계산한다 (1초씩 빼면 탭이 뒤에 있을 때 어긋난다). 만료 · 횟수의 진짜 판단은 서버가 한다.
 */
import { accessExpr, type ApiInput, type FormChecks, ind, pascalCase, viewButton } from '@/entities/api';
import type { ModuleItem } from '../../model/types';
import { fixedExpr, phonePlan, tokenField, uniqueNeed, uniquePlan } from '../account';
import { apiCall, mutation, responseType, specOf, type Values } from '../api';
import { apiOf } from '../bind';
import { type Ctx, Uses } from '../ctx';
import type { PageEnv } from '../env';
import { addPart, IMPORTS, usePart, withImports } from '../parts';
import { afterAttr } from '../render';
import type { Flow } from './index';

const INPUT = 'h-11 min-w-0 flex-1 rounded border px-2 text-base disabled:bg-gray-100 md:h-9 md:text-sm';

/** 한 줄 입력 — 폼 안에 놓일 수 있어 Enter 가 바깥 폼을 보내지 않게 막고 이 단계의 버튼을 대신 누른다 */
const input = (c: Ctx, u: Uses, attrs: string, run: string) => {
  const enter = [`onKeyDown={(e) => {`, `  if (e.key !== 'Enter') return;`, '  e.preventDefault();', `  ${run}();`, '}}'];
  if (c.kit === 'sharedui') return (u.shared.add('TextInput'), ['<TextInput', '  size="sm"', '  addClass="min-w-0 flex-1"', `  ${attrs}`, ...ind(enter, 2), '/>']);
  return ['<input', `  className="${INPUT}"`, `  ${attrs}`, ...ind(enter, 2), '/>'];
};

function code(c: Ctx, m: ModuleItem, send: ApiInput, check: ApiInput, name: string, path: string): string[] {
  const p = phonePlan(c.v, m)!;
  const u = new Uses();
  u.react('useEffect', 'useState');
  const ui = { kit: c.kit, used: u.shared };
  const s = mutation(c, u, path, send, 'send');
  const k = mutation(c, u, path, check, 'check');
  const result = specOf(c, check).respKind !== 'void';
  const T = result ? responseType(c, u, path, check) : '';
  const sentId = p.rest.filter((r) => r.from);
  const seconds = Math.min(Math.max(Number(m.options.seconds) || 180, 30), 1800);
  const number = (x: { type: string } | undefined, e: string) => (x?.type === 'number' ? `Number(${e})` : e);
  const values = (slot: 'send' | 'check'): Values => ({
    ...Object.fromEntries(p.rest.filter((r) => r.slot === slot && (r.from || r.value.trim())).map((r) => [r.need.name, r.from ? `sent.${r.from.key}` : fixedExpr(r.need, r.value)])),
    ...(slot === 'send' ? { [p.phone!.name]: number(p.phone, 'to') } : { ...(p.checkPhone ? { [p.checkPhone.name]: number(p.checkPhone, 'phoneValue') } : {}), [p.code!.name]: number(p.code, 'code') }),
  });
  const res = p.expires || sentId.length;
  const end = p.expires ? (p.expires.nullable ? `(${accessExpr('result', p.expires)} ?? LIMIT)` : accessExpr('result', p.expires)) : 'LIMIT';
  const sentType = sentId.map((r) => `${r.from!.key}: ${(r.need.type)}`).join('; ');
  const okLine = p.ok ? [`        if (${accessExpr('result', p.ok)} === false) return setWrong(true);`] : [];
  return withImports(u, c, [
    `'use client';`,
    '',
    IMPORTS,
    '',
    `/** 인증번호를 넣을 수 있는 시간(초)${p.expires ? ' — 발송 응답에 있으면 그 값을 쓴다' : ''} */`,
    `const LIMIT = ${seconds};`,
    '/** 인증번호 자릿수 */',
    `const DIGITS = ${p.digits};`,
    "const onlyNumber = (s: string) => s.replace(/\\D/g, '');",
    '/** 010-0000-0000 모양으로 */',
    "const withDash = (s: string) => s.replace(/^(\\d{3})(\\d{3,4})(\\d{4})$/, '$1-$2-$3');",
    "const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;",
    '',
    ...(result ? ['/** 확인 응답 */', `export type ${name}Result = ${T};`, ''] : []),
    `export interface ${name}Props {`,
    `  /** 인증이 끝난 뒤 — 보낸 번호${result ? ' · 확인 응답' : ''} */`,
    `  onVerified?: (phone: string${result ? `, result: ${name}Result` : ''}) => void;`,
    '  /** 번호를 바꿔 인증을 취소한 뒤 */',
    '  onReset?: () => void;',
    '}',
    '',
    '/** 휴대폰 인증 — 번호 입력 → 발송 → 확인. 다시 보내면 적던 인증번호를 지우고, 번호를 바꾸면 완료도 취소한다 */',
    `export function ${name}({ onVerified, onReset }: ${name}Props) {`,
    "  const [phase, setPhase] = useState<'input' | 'sent' | 'done'>('input');",
    "  const [phone, setPhone] = useState('');",
    "  const [code, setCode] = useState('');",
    '  /** 인증번호가 끝나는 시각 · 지금 — 남은 시간은 둘의 차이 */',
    '  const [endsAt, setEndsAt] = useState(0);',
    '  const [now, setNow] = useState(0);',
    ...(p.ok ? ['  const [wrong, setWrong] = useState(false);'] : []),
    ...(sentId.length ? [`  /** 발송 응답에서 확인 요청으로 넘길 값 */`, `  const [sent, setSent] = useState<{ ${sentType} } | null>(null);`] : []),
    `  ${s.line}`,
    `  ${k.line}`,
    '',
    '  useEffect(() => {',
    "    if (phase !== 'sent') return;",
    '    const timer = setInterval(() => setNow(Date.now()), 500);',
    '    return () => clearInterval(timer);',
    '  }, [phase]);',
    '',
    '  const digits = onlyNumber(phone);',
    '  const isPhone = /^01\\d{8,9}$/.test(digits);',
    `  const phoneValue = ${p.dash ? 'withDash(digits)' : 'digits'};`,
    '  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));',
    "  const expired = phase === 'sent' && left === 0;",
    '  const busy = send.isPending || check.isPending;',
    '',
    '  const sendCode = () => {',
    '    if (!isPhone || busy) return;',
    ...(p.phone ? ['    const to = phoneValue;'] : []),
    '    check.reset();',
    ...(p.ok ? ['    setWrong(false);'] : []),
    `    send.mutate(${s.args(values('send'))}, {`,
    `      onSuccess: (${res ? 'result' : ''}) => {`,
    '        const at = Date.now();',
    '        setNow(at);',
    `        setEndsAt(at + ${end} * 1000);`,
    ...(sentId.length ? [`        setSent({ ${sentId.map((r) => `${r.from!.key}: ${accessExpr('result', r.from!)}${r.from!.nullable ? (r.need.type === 'number' ? ' ?? 0' : r.need.type === 'boolean' ? ' ?? false' : " ?? ''") : ''}`).join(', ')} });`] : []),
    "        setCode('');",
    "        setPhase('sent');",
    '      },',
    '    });',
    '  };',
    '  const checkCode = () => {',
    `    if (code.length !== DIGITS || expired || busy${sentId.length ? ' || !sent' : ''}) return;`,
    ...(p.ok ? ['    setWrong(false);'] : []),
    `    check.mutate(${k.args(values('check'))}, {`,
    `      onSuccess: (${result ? 'result' : ''}) => {`,
    ...okLine,
    "        setPhase('done');",
    `        onVerified?.(phoneValue${result ? ', result' : ''});`,
    '      },',
    '    });',
    '  };',
    '  const change = () => {',
    '    if (busy) return;',
    "    setPhase('input');",
    "    setCode('');",
    ...(p.ok ? ['    setWrong(false);'] : []),
    '    send.reset();',
    '    check.reset();',
    '    onReset?.();',
    '  };',
    `  const problem = ${p.ok ? "wrong ? '인증번호가 맞지 않습니다.' : " : ''}(check.error ?? send.error)?.message;`,
    '',
    '  return (',
    '    <div className="flex min-w-0 flex-col gap-2">',
    '      <div className="flex min-w-0 items-center gap-2">',
    ...ind(input(c, u, `type="tel" inputMode="numeric" autoComplete="tel" placeholder="숫자만 입력" aria-label="휴대폰 번호" value={phone} disabled={phase !== 'input' || busy} onChange={(e) => setPhone(e.target.value)}`, 'sendCode'), 8),
    "        {phase === 'input' ? (",
    ...ind(viewButton(ui, "{send.isPending ? '보내는 중…' : '인증번호 받기'}", { onClick: 'sendCode', primary: true, wide: true, disabled: '!isPhone || busy' }), 10),
    '        ) : (',
    ...ind(viewButton(ui, '번호 바꾸기', { onClick: 'change', wide: true, disabled: 'busy' }), 10),
    '        )}',
    '      </div>',
    "      {phase === 'sent' && (",
    '        <>',
    '          <div className="flex min-w-0 items-center gap-2">',
    ...ind(input(c, u, 'type="text" inputMode="numeric" autoComplete="one-time-code" aria-label="인증번호" value={code} disabled={expired} onChange={(e) => setCode(onlyNumber(e.target.value).slice(0, DIGITS))}', 'checkCode'), 12),
    '            <span className="w-10 shrink-0 text-right text-sm tabular-nums text-gray-500">{clock(left)}</span>',
    ...ind(viewButton(ui, "{check.isPending ? '확인 중…' : '확인'}", { onClick: 'checkCode', primary: true, wide: true, disabled: 'code.length !== DIGITS || expired || busy' }), 12),
    '          </div>',
    '          <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500">',
    "            <span role=\"status\">{expired ? '시간이 지났습니다. 인증번호를 다시 받으세요.' : '인증번호를 보냈습니다.'}</span>",
    '            <button type="button" disabled={busy} onClick={sendCode} className="h-11 underline disabled:opacity-50 md:h-8">',
    '              다시 받기',
    '            </button>',
    '          </div>',
    '        </>',
    '      )}',
    "      {phase === 'done' && <p role=\"status\" className=\"text-sm text-blue-700\">휴대폰 인증이 끝났습니다.</p>}",
    '      {problem && <p role="alert" className="text-sm text-red-600">{problem}</p>}',
    '    </div>',
    '  );',
    '}',
  ]);
}

export function phonePart(c: Ctx, m: ModuleItem): { name: string; path: string; result: boolean } | null {
  const send = apiOf(c.v, m, 'send');
  const check = apiOf(c.v, m, 'check');
  if (!send || !check) return null;
  const result = specOf(c, check).respKind !== 'void';
  const part = addPart(c, { base: 'PhoneVerify', domain: check.domain.trim() || 'member', types: ['{N}Props', ...(result ? ['{N}Result'] : [])] }, (name, path) => code(c, m, send, check, name, path));
  return { ...part, result };
}

export const phone: Flow = (e, m) => {
  const part = phonePart(e.c, m);
  if (!part) return [];
  const attrs = afterAttr(e, m, null, { name: 'onVerified' });
  const name = usePart(e, part);
  return attrs.length === 1 ? [`<${name} ${attrs[0]} />`] : attrs.length ? [`<${name}`, ...ind(attrs, 2), '/>'] : [`<${name} />`];
};

/** 중복 확인 버튼 — 확인한 값과 지금 값이 같을 때만 결과를 보인다 */
function uniqueCode(c: Ctx, m: ModuleItem, api: ApiInput, name: string, path: string): string[] {
  const u = new Uses();
  u.add('@tanstack/react-query', 'useMutation');
  const ui = { kit: c.kit, used: u.shared };
  const call = apiCall(c, u, path, api, { [uniqueNeed(api)!.name]: 'v' });
  const p = uniquePlan(api, m);
  const passed = p ? `${accessExpr('result', p.field)} === ${p.ok}` : '';
  const button = viewButton(ui, "{check.isPending ? '확인 중…' : '중복 확인'}", { onClick: 'run', wide: true, disabled: "value === '' || check.isPending" });
  return withImports(u, c, [
    `'use client';`,
    '',
    IMPORTS,
    '',
    `export interface ${name}Props {`,
    '  /** 지금 적은 값 */',
    '  value: string;',
    '  /** 쓸 수 있을 때 — 확인한 값을 넘긴다 */',
    '  onPassed: (value: string) => void;',
    '}',
    '',
    `/** ${(api.description.trim() || '중복 확인').replace(/\*\//g, '')} — 확인한 뒤 값을 고치면 결과를 지운다 */`,
    `export function ${name}({ value, onPassed }: ${name}Props) {`,
    `  const check = useMutation({ mutationFn: (v: string) => ${call} });`,
    '  const run = () => {',
    "    if (value === '' || check.isPending) return;",
    '    check.mutate(value, {',
    `      onSuccess: (${p ? 'result, v' : '_, v'}) => {`,
    p ? `        if (${passed}) onPassed(v);` : '        onPassed(v);',
    '      },',
    '    });',
    '  };',
    '  // 늦게 온 앞 값의 결과를 지금 값의 것으로 보이지 않게',
    '  const mine = check.variables === value;',
    ...(p ? [`  const usable = check.isSuccess && ${accessExpr('check.data', p.field)} === ${p.ok};`] : ['  const usable = check.isSuccess;']),
    '  return (',
    '    <div className="flex flex-wrap items-center gap-2 text-sm">',
    ...ind(button, 6),
    '      <span role="status">',
    '        {mine && usable && <span className="text-blue-700">쓸 수 있습니다.</span>}',
    ...(p ? ['        {mine && check.isSuccess && !usable && <span className="text-red-600">이미 쓰고 있습니다.</span>}'] : []),
    '        {mine && check.isError && <span className="text-red-600">{check.error.message}</span>}',
    '      </span>',
    '    </div>',
    '  );',
    '}',
  ]);
}

/** 확인이 딸린 폼(가입 · 비밀번호)에 넘길 속성 */
export function checkAttrs(e: PageEnv, m: ModuleItem, checks: FormChecks): string[] {
  const { c } = e;
  const out: string[] = [];
  const unique = apiOf(c.v, m, 'unique');
  if (checks.unique && unique) {
    const part = addPart(c, { base: `${pascalCase(checks.unique)}Check`, domain: unique.domain.trim() || 'member', types: ['{N}Props'] }, (name, path) => uniqueCode(c, m, unique, name, path));
    out.push(`renderCheck={(value, onPassed) => <${usePart(e, part)} value={value} onPassed={onPassed} />}`);
  }
  if (checks.verify) {
    const part = phonePart(c, m)!;
    const token = checks.verify.token ? tokenField(apiOf(c.v, m, 'check')!, checks.verify.token) : undefined;
    const get = token ? `${accessExpr('result', token)}${token.nullable ? " ?? ''" : ''}` : '';
    const args = checks.verify.phone || token ? `(${checks.verify.phone ? 'phone' : '_'}${token ? ', result' : ''})` : '()';
    out.push(`renderVerify={(onChange) => <${usePart(e, part)} onVerified={${args} => onChange({ ${[checks.verify.phone ? 'phone' : '', token ? `token: ${get}` : ''].filter(Boolean).join(', ')} })} onReset={() => onChange(null)} />}`);
  }
  return out;
}
