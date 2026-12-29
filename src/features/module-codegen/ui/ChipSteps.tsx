import { analyzeScreen, type ApiInput, apiItemKey } from '@/entities/api';
import { Field, Input, RowActions, SelectBox, ToolButton } from '@/shared/ui';
import { plainFields } from '../lib/api';
import { apiOf } from '../lib/bind';
import { apiChoices } from '../lib/choices';
import { rankBy } from '../lib/recommend';
import { chipParams, optionParams, optionReason } from '../lib/validate';
import { moved, replaced, without } from '../model/edit';
import { newStep } from '../model/modules';
import type { ChipOption, ChipStep, ModuleInput, ModuleItem } from '../model/types';
import { ApiPick } from './ApiPick';
import { Choice } from './ContentEditor';
import { Check } from './PageSection';

/** 직접 적는 선택지 — 한 줄에 "값 = 글자" */
const toText = (list: ChipOption[]) => list.map((o) => (o.label && o.label !== o.value ? `${o.value} = ${o.label}` : o.value)).join('\n');
const fromText = (text: string, when?: Record<string, string>): ChipOption[] =>
  text.split('\n').filter((l) => l.trim()).map((l) => {
    const [value, ...rest] = l.split('=');
    return { value: value.trim(), label: rest.join('=').trim() || value.trim(), ...(when ? { when } : {}) };
  });

function OptionText({ label, value, onChange }: { label: string; value: string; onChange: (t: string) => void }) {
  // 적는 동안의 빈 줄 · 등호가 지워지지 않게 적은 글자는 칸이 들고 있는다
  return (
    <Field label={label}>
      <textarea key={label} rows={3} defaultValue={value} onChange={(e) => onChange(e.target.value)} placeholder={'SEOUL = 서울\nBUSAN = 부산'} aria-label={label} className="scrollbar-thin w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-mono text-xs text-gray-900" />
    </Field>
  );
}

/** 조건 칩의 조건 1 ~ 5개 */
export function ChipSteps({ item: m, value: v, onChange }: { item: ModuleItem; value: ModuleInput; onChange: (steps: ChipStep[], apis?: ApiInput[]) => void }) {
  const steps = m.steps ?? [];
  const main = apiOf(v, m);
  const params = main ? chipParams(v, m, main) : [];
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm">조건 (다섯 개까지)</span>
      {steps.map((s, i) => {
        const set = (n: Partial<ChipStep>, apis?: ApiInput[]) => onChange(replaced(steps, i, { ...s, ...n }), apis);
        const name = `조건 ${i + 1}`;
        const api = s.api ? v.apis[s.api] : undefined;
        const fields = api ? plainFields(analyzeScreen(api)).map((f) => ({ value: f.key, label: f.key })) : [];
        const slots = api ? optionParams(api) : [];
        const before = steps.slice(0, i);
        // 직접 적은 선택지는 앞 조건 하나에만 잇는다
        const parent = !s.api ? before.find((x) => x.id === s.parents[0]?.step) : undefined;
        /** 보낼 값과 이름이 맞는 목록 — regionId 의 지역 목록 */
        const stem = s.param.replace(/(id|ids|code|cd|key|no)$/i, '').toLowerCase();
        const forParam = (a: ApiInput) => (stem.length > 1 && `${a.fnName} ${a.url}`.toLowerCase().includes(stem) ? 1 : 0);
        const pickApi = (a: ApiInput) => {
          const keys = plainFields(analyzeScreen(a)).map((f) => f.key);
          const valueKey = keys.find((k) => k === s.param) ?? keys.find((k) => /(id|code|cd|key|no)$/i.test(k)) ?? keys[0] ?? '';
          const labelKey = keys.find((k) => /(name|label|title|nm)$/i.test(k)) ?? valueKey;
          // 앞 조건과 이름이 같은 요청 값은 스스로 잇는다
          const parents = optionParams(a).flatMap((r) => { const p = before.find((x) => x.param === r.name); return p ? [{ step: p.id, param: r.name }] : []; });
          set({ api: apiItemKey(a), valueKey, labelKey, parents, options: [] }, [a]);
        };
        return (
          <div key={s.id} className="flex min-w-0 flex-col gap-2 rounded-lg border border-gray-200 p-2">
            <div className="flex items-center gap-1.5">
              <Input value={s.label} onChange={(e) => set({ label: e.target.value })} placeholder="조건 이름 (지역)" aria-label={`${name} 이름`} />
              <RowActions
                first={i === 0}
                last={i === steps.length - 1}
                name={name}
                onMove={(d) => onChange(moved(steps, i, d))}
                onRemove={() => onChange(without(steps, i).map((x) => ({ ...x, parents: x.parents.filter((p) => p.step !== s.id), options: x.options.map((o) => ({ ...o, when: o.when && Object.fromEntries(Object.entries(o.when).filter(([k]) => k !== s.id)) })) })))}
              />
            </div>
            <SelectBox name={`${name} 보낼 요청 값`} value={s.param} options={[{ value: '', label: '결과 API 로 보낼 요청 값' }, ...params.map((r) => ({ value: r.name, label: `${r.name}${r.required ? ' *' : ''}${r.desc ? ` · ${r.desc}` : ''}` }))]} onChange={(param) => set({ param, ...(params.find((r) => r.name === param)?.required ? { required: true } : {}), ...(params.find((r) => r.name === param)?.type.endsWith('[]') ? { multi: true } : {}) })} />
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <Check label="꼭 골라야 함" checked={s.required} onChange={(required) => set({ required })} />
              <Check label="여러 개 고르기" checked={s.multi} onChange={(multi) => set({ multi })} />
            </div>
            {!s.multi && <Choice label="모양" value={s.look} options={[['chip', '칩'], ['select', '선택 상자']]} onChange={(look) => set({ look: look as ChipStep['look'] })} />}
            <ApiPick label="선택지 API" hint="비우면 아래에 직접 적은 선택지를 씁니다." value={s.api} rank={() => rankBy(apiChoices(v.apis), optionReason, forParam)} by={JSON.stringify([s.param, Object.keys(v.apis)])} onPick={pickApi} onClear={() => set({ api: '', valueKey: '', labelKey: '', parents: [] })} />
            {api ? (
              <>
                <SelectBox name={`${name} 값 필드`} value={s.valueKey} options={fields.map((f) => ({ ...f, label: `보낼 값: ${f.label}` }))} onChange={(valueKey) => set({ valueKey })} />
                <SelectBox name={`${name} 글자 필드`} value={s.labelKey} options={fields.map((f) => ({ ...f, label: `보일 글자: ${f.label}` }))} onChange={(labelKey) => set({ labelKey })} />
                {slots.map((r) => (
                  <SelectBox
                    key={r.name}
                    name={`${name} ${r.name} 에 넣을 앞 조건`}
                    value={s.parents.find((p) => p.param === r.name)?.step ?? ''}
                    options={[{ value: '', label: `${r.name}${r.required ? ' *' : ''} ← 잇지 않음` }, ...before.map((x, k) => ({ value: x.id, label: `${r.name} ← ${x.label || `조건 ${k + 1}`}` }))]}
                    onChange={(step) => set({ parents: [...s.parents.filter((p) => p.param !== r.name), ...(step ? [{ step, param: r.name }] : [])] })}
                  />
                ))}
              </>
            ) : (
              <>
                {before.some((x) => !x.api) && (
                  <SelectBox name={`${name} 기댈 앞 조건`} value={parent?.id ?? ''} options={[{ value: '', label: '앞 조건과 상관없이' }, ...before.filter((x) => !x.api).map((x, k) => ({ value: x.id, label: `"${x.label || `조건 ${k + 1}`}" 에 따라 다르게` }))]} onChange={(step) => set({ parents: step ? [{ step, param: '' }] : [], options: s.options.map(({ value, label }) => ({ value, label })) })} />
                )}
                {parent ? (
                  parent.options.map((o) => (
                    <OptionText key={o.value} label={`${o.label || o.value} 의 선택지`} value={toText(s.options.filter((x) => x.when?.[parent.id] === o.value))} onChange={(t) => set({ options: [...s.options.filter((x) => x.when?.[parent.id] !== o.value && x.when?.[parent.id]), ...fromText(t, { [parent.id]: o.value })] })} />
                  ))
                ) : (
                  <OptionText key={s.id} label="선택지 (한 줄에 하나, 값 = 글자)" value={toText(s.options)} onChange={(t) => set({ options: fromText(t) })} />
                )}
              </>
            )}
          </div>
        );
      })}
      {steps.length < 5 && (
        <ToolButton mode="tertiary" addClass="self-start" onClick={() => onChange([...steps, newStep({ label: `조건 ${steps.length + 1}` })])}>
          조건 추가
        </ToolButton>
      )}
    </div>
  );
}
