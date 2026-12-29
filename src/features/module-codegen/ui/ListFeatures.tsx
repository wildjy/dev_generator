import { type ApiInput, type ComponentInput } from '@/entities/api';
import { ChipChecks, Field, Input, Toggle } from '@/shared/ui';
import { featureState, LIST_FEATURES, type ListFeature, patchField, searchFields, setFeature, toggleField } from '../lib/features';
import { apiTitle, docOf, exampleOf, whereFrom } from '../lib/values';

/** 요청 값 하나의 설명 — 문서 설명 · 선택지 · 예시 · 어디서 보는 값인지 */
export function ValueNote({ name, label, options, api, apis }: { name: string; label?: string; options?: string; api: ApiInput; apis: ApiInput[] }) {
  const doc = docOf(name, api, label);
  const from = whereFrom(name, api, apis);
  const example = options ? '' : exampleOf(name, api, apis);
  const lines = [doc, options && `고를 수 있는 값: ${options}`, example && `예: ${example}`, from && `${from.api === api ? '이 목록' : `"${apiTitle(from.api)}"`} 응답의 ${from.field} 값입니다.`].filter(Boolean);
  return (
    <span className="break-keep text-2xs text-gray-500">
      <span className="font-mono">{name}</span>
      {lines.length ? ` — ${lines.join(' · ')}` : ''}
    </span>
  );
}

/** 목록에 붙일 기능을 넣고 뺀다 — 검색 조건은 요청 값마다 */
export function ListFeatures({ api, apis, value: s, only, byPath, onChange }: { api: ApiInput; /** 값이 어디서 오는지 찾아볼 API */ apis: ApiInput[]; value: ComponentInput; /** 이 모듈에서 고를 수 있는 기능 (비면 전부) */ only?: ListFeature[]; byPath?: string; onChange: (n: ComponentInput) => void }) {
  const { on, why } = featureState(api, s, byPath);
  const all = only ?? (Object.keys(LIST_FEATURES) as ListFeature[]);
  const off = all.filter((f) => why[f]);
  const fields = byPath || !all.includes('filter') ? [] : searchFields(api, s);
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
      {fields.length > 0 && (
        <Field label="검색 · 필터에 놓을 값">
          <ul data-search-fields className="flex flex-col divide-y divide-gray-200 rounded-lg border border-grayBlue-100 px-3">
            {fields.map(({ field: f, kind, on: shown }) => (
              <li key={`${f.in}:${f.name}`} className="flex min-w-0 flex-col gap-1 py-2">
                <label className="flex min-w-0 items-center gap-2 text-sm">
                  <Toggle size="sm" checked={shown} disabled={f.required && shown} onChange={(e) => onChange(toggleField(api, s, f, e.target.checked))} aria-label={`${f.label} 놓기`} />
                  <span className="min-w-0 break-words">{f.label}</span>
                  <span className="shrink-0 text-2xs text-gray-500">{f.required ? '꼭 필요한 값' : LIST_FEATURES[kind]}</span>
                </label>
                <ValueNote name={f.name} label={f.label} options={f.options} api={api} apis={apis} />
                {shown && <Input value={f.hint ?? ''} onChange={(e) => onChange(patchField(api, s, f, { hint: e.target.value }))} placeholder="입력칸 아래 안내 글 (비우면 없음)" aria-label={`${f.label} 안내 글`} />}
              </li>
            ))}
          </ul>
        </Field>
      )}
    </>
  );
}
