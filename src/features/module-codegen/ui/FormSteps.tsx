import { type ApiInput, fieldInfos } from '@/entities/api';
import { Input, RowActions, SelectBox, ToolButton } from '@/shared/ui';
import { baseScreen, stepsFor } from '../lib/screens';
import { replaced, without } from '../model/edit';
import type { ModuleItem } from '../model/types';

type Step = { title: string; keys: string[] };

/** 단계 입력 — 단계 제목과 입력칸마다 놓일 단계 */
export function FormSteps({ item: m, api, onChange }: { item: ModuleItem; api: ApiInput; onChange: (steps: Step[]) => void }) {
  const screen = baseScreen(api, m, []);
  const steps = stepsFor(m, screen);
  const fields = screen.form ? fieldInfos(screen.form) : [];
  /** 어느 단계에도 없는 칸은 마지막 단계에 나온다 */
  const at = (key: string) => { const i = steps.findIndex((s) => s.keys.includes(key)); return i < 0 ? steps.length - 1 : i; };
  const move = (key: string, to: number) => onChange(steps.map((s, i) => ({ ...s, keys: fields.map((f) => f.key).filter((k) => (k === key ? i === to : at(k) === i)) })));
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm">단계 (2 ~ 5개)</span>
      {steps.map((s, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="w-4 shrink-0 text-2xs text-gray-500">{i + 1}</span>
          <Input value={s.title} onChange={(e) => onChange(replaced(steps, i, { ...s, title: e.target.value }))} placeholder="단계 제목" aria-label={`${i + 1}단계 제목`} />
          {steps.length > 2 && <RowActions first last name={`${i + 1}단계`} onRemove={() => onChange(without(steps, i))} />}
        </div>
      ))}
      {steps.length < 5 && (
        <ToolButton mode="tertiary" addClass="self-start" onClick={() => onChange([...steps, { title: `${steps.length + 1}단계`, keys: [] }])}>
          단계 추가
        </ToolButton>
      )}
      <span className="text-sm">입력칸마다 놓을 단계</span>
      {fields.map((f) => (
        <div key={f.key} className="grid grid-cols-2 items-center gap-2">
          <span className="truncate text-xs" title={f.key}>{f.label}</span>
          <SelectBox name={`${f.label} 단계`} value={String(at(f.key))} options={steps.map((s, i) => ({ value: String(i), label: `${i + 1}. ${s.title}` }))} onChange={(x) => move(f.key, Number(x))} />
        </div>
      ))}
    </div>
  );
}
