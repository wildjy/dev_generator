import { Field, Input, NumberInput, SelectBox } from '@/shared/ui';
import { accountFields, phonePlan, resultFields } from '../lib/account';
import { apiOf } from '../lib/bind';
import { baseScreen } from '../lib/screens';
import type { ModuleInput, ModuleItem } from '../model/types';
import { Choice } from './ContentEditor';
import { Check } from './PageSection';

/** 휴대폰 인증 · 회원가입 · 비밀번호 — 정해서 보낼 값과 입력칸의 자리 */
export function AccountSettings({ item: m, value: v, opt }: { item: ModuleItem; value: ModuleInput; opt: (k: string, x: string | boolean) => void }) {
  const text = (k: string, basic = '') => String(m.options[k] ?? basic);
  const plan = phonePlan(v, m);
  const main = m.def === 'phone' ? null : apiOf(v, m);
  const f = main ? accountFields(m, baseScreen(main, m, [])) : null;
  const unique = m.def === 'signup' ? apiOf(v, m, 'unique') : null;
  const flags = unique ? resultFields(unique).filter((x) => x.shape.kind === 'prim' && x.shape.t === 'boolean') : [];
  const spot = (k: string, label: string, auto: string | undefined) =>
    f && (
      <SelectBox
        key={k}
        name={label}
        value={text(`f_${k}`)}
        options={[{ value: '', label: `${label}: 자동 (${auto ?? '없음'})` }, ...f.all.map((i) => ({ value: i.key, label: `${label}: ${i.label}` })), { value: '-', label: `${label}: 쓰지 않음` }]}
        onChange={(x) => opt(`f_${k}`, x)}
      />
    );
  return (
    <>
      {f && (
        <div className="flex flex-col gap-2">
          <span className="text-sm">입력칸의 자리</span>
          {spot('secret', '한 번 더 적을 비밀번호', f.secret?.label)}
          {unique && spot('unique', '중복 확인할 칸', f.unique?.label)}
          {plan && spot('phone', '인증한 번호', f.phone?.label)}
          {plan && spot('token', '인증 결과', f.token?.label)}
        </div>
      )}
      {flags.length > 0 && (
        <SelectBox
          name="쓸 수 있는 때"
          value={text('uniqueWhen')}
          options={[{ value: '', label: '쓸 수 있는 때: 이름으로 자동' }, ...flags.flatMap((x) => [{ value: `${x.key}:true`, label: `${x.key} 가 true 일 때` }, { value: `${x.key}:false`, label: `${x.key} 가 false 일 때` }]), { value: '-', label: '오류가 없을 때' }]}
          onChange={(x) => opt('uniqueWhen', x)}
        />
      )}
      {m.def === 'signup' && <Check label="약관 동의" checked={m.options.terms !== false} onChange={(x) => opt('terms', x)} />}
      {plan && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Field label="인증 시간(초)">
              <NumberInput value={Number(text('seconds', '180'))} min={30} max={1800} onChange={(n) => opt('seconds', String(n))} aria-label="인증 시간(초)" />
            </Field>
            <Field label="인증번호 자릿수">
              <NumberInput value={plan.digits} min={4} max={8} onChange={(n) => opt('digits', String(n))} aria-label="인증번호 자릿수" />
            </Field>
          </div>
          <Choice label="번호를 보내는 모양" value={plan.dash ? 'dash' : 'digits'} options={[['digits', '숫자만'], ['dash', '하이픈 넣어']]} onChange={(x) => opt('phoneLook', x)} />
          {plan.rest.filter((r) => !r.from).map((r) => {
            const key = `x_${r.slot}_${r.need.name}`;
            const label = `${r.slot === 'send' ? '발송' : '확인'} 때 보낼 ${r.need.desc || r.need.name}`;
            return (
              <Field key={key} label={label}>
                {r.need.options.length ? (
                  <SelectBox name={label} value={r.value} options={r.need.options.map((o) => ({ value: o, label: o }))} onChange={(x) => opt(key, x)} />
                ) : (
                  <Input value={r.value} onChange={(e) => opt(key, e.target.value)} placeholder={r.need.required ? '꼭 보내야 하는 값' : '비우면 보내지 않음'} aria-label={label} />
                )}
              </Field>
            );
          })}
        </>
      )}
    </>
  );
}
