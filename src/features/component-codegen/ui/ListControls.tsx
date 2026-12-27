import { analyzeScreen, type ApiInput, apiItemKey, bulkActions, type ControlHint } from '@/entities/api';
import { Field, Input, RowActions, SelectBox, Toggle, ToolButton } from '@/shared/ui';
import { controlPlan, hasSearchFields } from '../model/defaults';
import type { ComponentInput, ControlPlan } from '../model/types';

/** 탭 · 정렬 하나 — 켜기 · 파라미터 · 선택지(값 · 라벨 · 순서) */
function ControlEditor({ title, note, plan, hints, columns, onChange }: { title: string; note: string; plan: ControlPlan | null; hints: ControlHint[]; columns: ComponentInput['columns']; onChange: (p: ControlPlan | null) => void }) {
  const first = hints[0];
  const setOptions = (options: ControlPlan['options']) => plan && onChange({ ...plan, options });
  /** 선택지를 모르는 파라미터는 빈 줄 두 개로 시작 */
  const start = (h: ControlHint): ControlPlan => {
    const p = controlPlan(h, columns);
    return p.options.length ? p : { ...p, options: [{ value: '', label: '' }, { value: '', label: '' }] };
  };
  const move = (i: number, d: -1 | 1) => {
    if (!plan) return;
    const next = [...plan.options];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setOptions(next);
  };
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <Toggle size="sm" checked={!!plan} disabled={!first} onChange={(e) => onChange(e.target.checked && first ? start(first) : null)} aria-label={title} />
        {title}
        <span className="text-2xs text-gray-500">{first ? note : '이 API 에는 쓸 수 있는 파라미터가 없습니다.'}</span>
      </label>
      {plan && (
        <div className="flex flex-col gap-1.5">
          {hints.length > 1 && (
            <Field label="파라미터">
              <SelectBox
                name={`control-${title}`}
                value={plan.param}
                options={hints.map((h) => ({ value: h.param.name, label: h.param.name }))}
                onChange={(name) => {
                  const h = hints.find((x) => x.param.name === name);
                  if (h) onChange(start(h));
                }}
              />
            </Field>
          )}
          {plan.options.map((o, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-1.5">
              <Input mono value={o.value} onChange={(e) => setOptions(plan.options.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} placeholder={`${plan.param} 값`} aria-label={`${title} ${i + 1} 값`} />
              <Input value={o.label} onChange={(e) => setOptions(plan.options.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="화면 글자" aria-label={`${title} ${i + 1} 화면 글자`} />
              <RowActions first={i === 0} last={i === plan.options.length - 1} onMove={(d) => move(i, d)} onRemove={() => setOptions(plan.options.filter((_, j) => j !== i))} name={o.label || o.value || `${i + 1}번째`} />
            </div>
          ))}
          <ToolButton mode="tertiary" addClass="self-start" onClick={() => setOptions([...plan.options, { value: '', label: '' }])}>
            선택지 추가
          </ToolButton>
        </div>
      )}
    </div>
  );
}

/** 목록 위에서 고르는 값 — 탭 · 정렬, 그리고 페이지 번호 / 더 보기 */
export function ListControls({ value: v, api, stack, onChange }: { value: ComponentInput; api: ApiInput; /** 1단계에 쌓인 API — 일괄 처리에 쓸 변경 API 를 찾는다 */ stack: ApiInput[]; onChange: (next: ComponentInput) => void }) {
  const a = analyzeScreen(api);
  // 고른 것이 쌓인 목록에서 빠졌어도(예시) 고를 수 있게 함께 본다
  const bulks = bulkActions(api, [...stack, ...(v.bulk && !stack.some((x) => apiItemKey(x) === apiItemKey(v.bulk!)) ? [v.bulk] : [])]);
  // 탭 · 정렬로 고르는 값은 검색 조건에서 빠진다 — 남는 입력칸이 없으면 검색 조건을 끈다
  const change = (p: Partial<ComponentInput>) => {
    const next = { ...v, ...p };
    onChange({ ...next, withSearch: next.withSearch && hasSearchFields(api, next.form, [next.tabs?.param, next.sort?.param]) });
  };
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-grayBlue-100 p-3">
      <ControlEditor title="목록 위에 탭" note={'고른 값을 요청에 보냅니다. 선택 파라미터면 맨 앞에 "전체" 가 붙습니다.'} plan={v.tabs ?? null} hints={a.tabParams ?? []} columns={v.columns} onChange={(tabs) => change({ tabs })} />
      <ControlEditor title="정렬 선택 상자" note="서버에 정렬 값을 보냅니다. 첫째가 처음 값입니다." plan={v.sort ?? null} hints={a.sortParams ?? []} columns={[]} onChange={(sort) => change({ sort })} />
      <div className="flex flex-col gap-2">
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <Toggle size="sm" checked={!!v.bulk} disabled={!v.bulk && !bulks.length} onChange={(e) => change({ bulk: e.target.checked ? (bulks[0]?.api ?? null) : null })} aria-label="체크박스 · 일괄 처리" />
          체크박스 · 일괄 처리
          <span className="text-2xs text-gray-500">{bulks.length ? '고른 행을 확인 창을 거쳐 한꺼번에 처리하고 목록을 다시 불러옵니다.' : '행 ID 로 지우거나 상태를 바꾸는 변경 API 를 1단계에 함께 쌓으면 켤 수 있습니다.'}</span>
        </label>
        {v.bulk && bulks.length > 0 && (
          <Field label="처리할 API">
            <SelectBox
              name="bulk-api"
              value={apiItemKey(v.bulk)}
              options={bulks.map((b) => ({ value: apiItemKey(b.api), label: `${b.api.fnName} — ${b.many ? '한 번에' : '행마다 한 번씩'}` }))}
              onChange={(key) => change({ bulk: bulks.find((b) => apiItemKey(b.api) === key)?.api ?? null })}
            />
          </Field>
        )}
      </div>
      {a.more && (
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <Toggle size="sm" checked={!!v.more} onChange={(e) => change({ more: e.target.checked })} aria-label="더 보기" />
          더 보기
          <span className="text-2xs text-gray-500">1단계 무한 스크롤 훅으로 이어 붙입니다 (L2 부터). 끄면 {a.paging === 'pages' ? '페이지 번호' : '첫 페이지만'}.</span>
        </label>
      )}
    </div>
  );
}
