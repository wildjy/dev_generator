import { analyzeScreen, type ApiInput, type ComponentInput, ControlEditor, type ControlOption } from '@/entities/api';
import { ChipChecks, Field, Input, Toggle } from '@/shared/ui';
import { featureState, LIST_FEATURES, type ListFeature, patchField, searchFields, setFeature, sortChoices, toggleField, toggleSort } from '../lib/features';

const optionKey = (o: ControlOption) => `${o.value}|${o.dir ?? ''}`;

/** 목록에 붙일 기능을 넣고 뺀다 — 검색 조건은 요청 값마다 */
export function ListFeatures({ api, value: s, only, byPath, onChange }: { api: ApiInput; value: ComponentInput; /** 이 모듈에서 고를 수 있는 기능 (비면 전부) */ only?: ListFeature[]; byPath?: string; onChange: (n: ComponentInput) => void }) {
  const { on, why } = featureState(api, s, byPath);
  const all = only ?? (Object.keys(LIST_FEATURES) as ListFeature[]);
  const off = all.filter((f) => why[f]);
  const fields = byPath || !all.includes('filter') ? [] : searchFields(api, s);
  const sorts = all.includes('sort') ? (analyzeScreen(api).sortParams ?? []) : [];
  const choices = sortChoices(api, s);
  const check = (next: string[]) => {
    const f = all.find((x) => next.includes(x) !== on.includes(x));
    if (f) onChange(setFeature(api, s, f, next.includes(f)));
  };
  return (
    <>
      <Field label="붙일 기능">
        <ChipChecks label="붙일 기능" options={all.map((f) => ({ value: f, label: LIST_FEATURES[f], disabled: !!why[f] }))} values={on.filter((f) => all.includes(f))} onChange={check} />
        {off.length > 0 && (
          <ul className="mt-1 text-2xs text-gray-500">
            {off.map((f) => (
              <li key={f}>
                {LIST_FEATURES[f]}: {why[f]}
              </li>
            ))}
          </ul>
        )}
      </Field>
      {(fields.length > 0 || (sorts.length > 0 && (!why.sort || !!s.sort))) && (
        <Field label={fields.length ? '검색 · 필터 · 정렬에 놓을 값' : '정렬에 놓을 옵션'} hint="값마다의 설명 · 예시는 위 API 상자 오른쪽의 ? 에 있습니다.">
          <ul data-search-fields className="flex flex-col divide-y divide-gray-200 rounded-lg border border-grayBlue-100 px-3">
            {fields.map(({ field: f, kind, on: shown }) => (
              <li key={`${f.in}:${f.name}`} className="flex min-w-0 flex-col gap-1 py-2">
                <label className="flex min-w-0 items-center gap-2 text-sm">
                  <Toggle size="sm" checked={shown} disabled={f.required && shown} onChange={(e) => onChange(toggleField(api, s, f, e.target.checked))} aria-label={`${f.label} 놓기`} />
                  <span className="min-w-0 break-words">
                    {f.label} <span className="font-mono text-2xs text-gray-500">{f.name}</span>
                  </span>
                  <span className="shrink-0 text-2xs text-gray-500">{f.required ? '꼭 필요한 값' : LIST_FEATURES[kind]}</span>
                </label>
                {shown && <Input value={f.hint ?? ''} onChange={(e) => onChange(patchField(api, s, f, { hint: e.target.value }))} placeholder="입력칸 아래 안내 글 (비우면 없음)" aria-label={`${f.label} 안내 글`} />}
              </li>
            ))}
            {sorts.length > 0 && (!why.sort || !!s.sort) && (
              <li data-sort-field className="flex min-w-0 flex-col gap-2 py-2">
                <label className="flex min-w-0 items-center gap-2 text-sm">
                  <Toggle size="sm" checked={!!s.sort} onChange={(e) => onChange(setFeature(api, s, 'sort', e.target.checked))} aria-label="정렬 놓기" />
                  <span className="min-w-0 break-words">
                    정렬 <span className="font-mono text-2xs text-gray-500">{s.sort?.param ?? sorts[0].param.name}</span>
                  </span>
                  <span className="shrink-0 text-2xs text-gray-500">선택 상자</span>
                </label>
                {s.sort && (
                  <>
                    {choices.length > 0 && (
                      <ChipChecks
                        label="정렬 옵션"
                        options={choices.map(({ option: o }) => ({ value: optionKey(o), label: o.label || o.value }))}
                        values={choices.filter((c) => c.on).map((c) => optionKey(c.option))}
                        onChange={(next) => {
                          const c = choices.find((x) => next.includes(optionKey(x.option)) !== x.on);
                          if (c) onChange(toggleSort(s, c.option, !c.on));
                        }}
                      />
                    )}
                    <details className="text-2xs text-gray-500">
                      <summary className="cursor-pointer">글자 · 순서 바꾸기, 직접 추가 (첫째가 처음 값)</summary>
                      <div className="mt-2">
                        <ControlEditor bare title="정렬" plan={s.sort} hints={sorts} columns={[]} onChange={(sort) => onChange({ ...s, sort })} />
                      </div>
                    </details>
                  </>
                )}
              </li>
            )}
          </ul>
        </Field>
      )}
    </>
  );
}
