import { ChipGroup, Field, Input, NumberInput, RowActions, SelectBox, Toggle, ToolButton } from '@/shared/ui';
import { bulkActions } from '../lib/bulk';
import { apiItemKey } from '../lib/item';
import { controlPlan, hasSearchFields } from '../lib/screen/fromApi';
import { analyzeScreen, type ControlHint } from '../lib/uiPlan';
import type { ComponentInput, ControlPlan } from '../model/screen.types';
import type { ApiInput } from '../model/types';
import { ButtonRuleEditor } from './ConditionEditors';

/** 탭 · 정렬 하나 — 켜기 · 파라미터 · 선택지(값 · 라벨 · 순서) */
function ControlEditor({ title, note, plan, hints, columns, onChange }: { title: string; note: string; plan: ControlPlan | null; hints: ControlHint[]; columns: ComponentInput['columns']; onChange: (p: ControlPlan | null) => void }) {
  const first = hints[0];
  const setOptions = (options: ControlPlan['options']) => plan && onChange({ ...plan, options });
  /** 선택지를 모르는 파라미터는 빈 줄 두 개로 시작 */
  const start = (h: ControlHint): ControlPlan => {
    const p = controlPlan(h, columns);
    if (!p.options.length && h.suggest && h.suggest.length > 1) return { ...p, options: h.suggest };
    return p.options.length ? p : { ...p, options: [{ value: '', label: '' }, { value: '', label: '' }] };
  };
  const dir = hints.find((h) => h.param.name === plan?.param)?.dir;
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
          {dir && <span className="text-2xs text-gray-500">필드는 {plan.param}, 방향은 {dir.param.name} 로 나눠 보냅니다. 서버가 받는 필드 이름인지 확인하세요.</span>}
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
            <div key={i} className={dir ? 'grid grid-cols-2 items-center gap-1.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7.5rem_auto]' : 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-1.5'}>
              <Input mono value={o.value} onChange={(e) => setOptions(plan.options.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} placeholder={`${plan.param} 값`} aria-label={`${title} ${i + 1} 값`} />
              <Input value={o.label} onChange={(e) => setOptions(plan.options.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="화면 글자" aria-label={`${title} ${i + 1} 화면 글자`} />
              {dir && (
                <SelectBox
                  name={`control-${title}-dir-${i}`}
                  value={o.dir || dir.asc}
                  options={[{ value: dir.asc, label: `${dir.asc} (오름)` }, { value: dir.desc, label: `${dir.desc} (내림)` }]}
                  onChange={(d) => setOptions(plan.options.map((x, j) => (j === i ? { ...x, dir: d } : x)))}
                />
              )}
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

/** 목록의 기능 — 탭 · 정렬 · 일괄 처리 · 페이지 번호 / 더 보기. 3단계 ② 와 4단계 "목록 기능" 이 같이 쓴다 */
export function ListControls({ value: v, api, stack, onChange }: { value: ComponentInput; api: ApiInput; /** 1단계에 쌓인 API — 일괄 처리에 쓸 변경 API 를 찾는다 */ stack: ApiInput[]; onChange: (next: ComponentInput) => void }) {
  const a = analyzeScreen(api);
  const can = { pages: a.paging === 'pages' || !!a.whole, more: !!a.more };
  // 고른 것이 쌓인 목록에서 빠졌어도(예시) 고를 수 있게 함께 본다
  const bulks = bulkActions(api, [...stack, ...(v.bulk && !stack.some((x) => apiItemKey(x) === apiItemKey(v.bulk!)) ? [v.bulk] : [])]);
  /** 페이지 번호를 둔다 — 서버가 나눠 주면 그대로, 전부 주는 API 는 화면에서 나눈다 */
  const paged = a.whole ? !!v.clientPages : can.pages && !v.noPages;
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
        {v.bulk && <ButtonRuleEditor on="bulk" value={v} onChange={onChange} />}
      </div>
      {a.whole && (
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <Toggle size="sm" checked={!!v.clientSearch} onChange={(e) => change({ clientSearch: e.target.checked })} aria-label="받은 목록 안에서 찾기" />
          받은 목록 안에서 찾기
          <span className="text-2xs text-gray-500">이 API 는 목록을 전부 돌려주므로 화면에서 검색어 · 상태로 거릅니다. 요청은 다시 보내지 않습니다.</span>
        </label>
      )}
      <div className="flex flex-col gap-1.5">
        <span className="text-sm">목록 아래</span>
        {(can.pages || can.more) && (
          <ChipGroup
            options={[
              { value: 'pages', label: '페이지 번호', disabled: !can.pages },
              { value: 'more', label: '더 보기', disabled: !can.more },
              { value: 'none', label: '없음' },
            ]}
            value={v.more && can.more ? 'more' : paged ? 'pages' : 'none'}
            onChange={(x) => change({ more: x === 'more', ...(a.whole ? { clientPages: x === 'pages' } : { noPages: x === 'none' && can.pages }) })}
          />
        )}
        <span className="text-2xs text-gray-500">
          {!can.pages && !can.more
            ? '요청이 페이지 · 개수를 정하는데 페이지 파라미터나 응답의 전체 개수(totalCount 등)가 없어 페이지 번호를 만들 수 없습니다 — 첫 페이지만 보입니다.'
            : v.more && can.more
              ? `1단계 무한 스크롤 훅으로 이어 붙입니다 (L2 부터. L1 은 ${can.pages ? '페이지 번호' : '첫 페이지만'}).`
              : paged
                ? a.whole
                  ? '이 API 는 목록을 전부 돌려주므로 화면에서 나눠 보입니다 (한 페이지보다 많을 때만 번호가 나옵니다).'
                  : a.openEnd
                    ? '번호를 누르면 그 페이지를 요청합니다. 응답에 전체 개수가 없어 다음 페이지가 있을 때만 다음 번호가 하나씩 열립니다.'
                    : '번호를 누르면 그 페이지를 요청합니다.'
                : a.whole
                  ? '받은 목록을 전부 한 번에 보입니다.'
                  : '첫 페이지만 보입니다 — 짧은 목록에만 쓰세요.'}
        </span>
        {v.more && can.more && (
          <label className="flex flex-wrap items-center gap-2 text-sm">
            <Toggle size="sm" checked={!!v.autoMore} onChange={(e) => change({ autoMore: e.target.checked })} aria-label="스크롤하면 자동으로 더 보기" />
            스크롤하면 자동으로 더 보기
            <span className="text-2xs text-gray-500">목록 끝이 보이면 다음을 불러옵니다. 버튼은 키보드 사용 · 오류 뒤 다시 시도를 위해 남습니다. 목록 아래에 푸터처럼 꼭 봐야 할 내용이 있으면 끄세요.</span>
          </label>
        )}
        {(((a.whole || a.manualSize) && paged && !(v.more && can.more)) || a.sizeParam) && (
          <Field label={a.sizeParam ? `한 페이지 개수 (요청의 ${a.sizeParam.name})` : '한 페이지 개수'} hint={a.manualSize ? '요청 · 응답에 크기가 없는 API 입니다. 서버가 한 페이지에 주는 개수와 같게 적으세요 — 전체 페이지 수 계산에만 쓰고 요청에는 보내지 않습니다.' : undefined}>
            <NumberInput value={v.pageSize} onChange={(pageSize) => change({ pageSize })} addClass="md:w-32" aria-label="한 페이지 개수" />
          </Field>
        )}
      </div>
    </div>
  );
}
