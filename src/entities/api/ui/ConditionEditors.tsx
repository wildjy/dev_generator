import { ChipChecks, ChipGroup, Field, Input, Notice, RowActions, SelectBox, Toggle, ToolButton } from '@/shared/ui';
import { BUTTON_LABEL, canGoBack, DEFAULT_REASON, ERROR_PRESETS, type MatchField, matchFields, matchValues, readApi } from '../lib/conditions';
import { analyzeScreen } from '../lib/uiPlan';
import type { ButtonKey, ButtonRule, ComponentInput, ErrorPlan, FieldMatch, StatusNotice } from '../model/screen.types';

interface EditorProps {
  value: ComponentInput;
  onChange: (next: ComponentInput) => void;
}

const fieldsOf = (v: ComponentInput) => (v.api ? matchFields(analyzeScreen(v.api), v.columns) : []);
const fieldOptions = (fields: MatchField[], cur: string) => [
  ...fields.map((f) => ({ value: f.key, label: f.label === f.key ? f.key : `${f.label} (${f.key})` })),
  // 응답에서 사라진 필드도 보이게 — 검증이 이유를 알린다
  ...(cur && !fields.some((f) => f.key === cur) ? [{ value: cur, label: `${cur} — 응답에 없음` }] : []),
];

/** 조건 고르기 (공통) — 응답의 필드 하나가 어떤 값일 때. 선택지를 알면 누르고, 모르면 쉼표로 적는다 */
export function MatchPicker<T extends FieldMatch>({ name, fields, value, onChange }: { name: string; fields: MatchField[]; value: T; onChange: (next: T) => void }) {
  const field = fields.find((f) => f.key === value.field);
  const picked = matchValues(value);
  // 선택지에서 사라진 값도 보이게 — 눌러서 뺄 수 있어야 한다
  const lost = field?.options.length ? picked.filter((x) => !field.options.some((o) => o.value === x)) : [];
  return (
    <div className="grid grid-cols-1 gap-2 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:items-center">
      <SelectBox name={`${name}-field`} value={value.field} options={fieldOptions(fields, value.field)} onChange={(key) => onChange({ ...value, field: key, values: '' })} />
      {field?.options.length ? (
        <ChipChecks label={`${name} 값`} options={[...field.options, ...lost.map((x) => ({ value: x, label: `${x} — 선택지에 없음` }))]} values={picked} onChange={(next) => onChange({ ...value, values: next.join(', ') })} />
      ) : (
        <Input mono value={value.values} onChange={(e) => onChange({ ...value, values: e.target.value })} placeholder="값 (여러 개는 쉼표로)" aria-label={`${name} 값`} />
      )}
    </div>
  );
}

const RULE_NOTE: Record<ButtonKey, string> = {
  edit: '상세의 상태가 고른 값이면 수정 버튼을 막습니다.',
  remove: '상세의 상태가 고른 값이면 삭제 버튼을 막습니다.',
  bulk: '행의 상태가 고른 값이면 체크할 수 없게 합니다 ("모두 선택" 에서도 빠집니다).',
};

/** 버튼 조건 하나 — 3단계 ② 와 4단계 "연결" · "목록 기능" 이 같이 쓴다 */
export function ButtonRuleEditor({ value: v, on, onChange }: EditorProps & { on: ButtonKey }) {
  const fields = fieldsOf(v);
  const rule = v.rules?.[on];
  const what = on === 'bulk' ? '체크박스' : `${BUTTON_LABEL[on]} 버튼`;
  const set = (next: ButtonRule | undefined) => onChange({ ...v, rules: { ...v.rules, [on]: next } });
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <Toggle size="sm" checked={!!rule} disabled={!rule && !fields.length} onChange={(e) => set(e.target.checked ? { field: fields[0].key, values: '', reason: '' } : undefined)} aria-label={`상태에 따라 ${what} 막기`} />
        상태에 따라 {what} 막기
        <span className="text-2xs text-gray-500">{fields.length ? RULE_NOTE[on] : '응답에 조건으로 쓸 단순 값이 없습니다.'}</span>
      </label>
      {rule && (
        <div className="flex flex-col gap-2 rounded-lg border border-grayBlue-100 p-3">
          <MatchPicker name={`${what} 조건`} fields={fields} value={rule} onChange={set} />
          <ChipGroup
            options={[
              { value: 'off', label: '끄고 이유 보이기' },
              { value: 'hide', label: '숨기기' },
            ]}
            value={rule.hide ? 'hide' : 'off'}
            onChange={(x) => set({ ...rule, hide: x === 'hide' })}
          />
          {!rule.hide && <Input value={rule.reason} onChange={(e) => set({ ...rule, reason: e.target.value })} placeholder={DEFAULT_REASON[on]} aria-label={`${what}을 막는 이유`} />}
          <span className="text-2xs text-gray-500">화면의 버튼만 막습니다{on === 'edit' ? ' (수정 페이지 주소로 바로 들어오는 것은 막지 못합니다)' : ''} — 요청은 서버도 거절해야 합니다. 고르지 않은 값 · 새로 생긴 값은 막지 않습니다.</span>
        </div>
      )}
    </div>
  );
}

const NOTICE_TONES: { value: StatusNotice['items'][number]['tone']; label: string }[] = [
  { value: 'info', label: '안내' },
  { value: 'warn', label: '주의' },
  { value: 'error', label: '경고' },
];

/** 상태별 안내 문구 (상세) — 값마다 한 줄. 비운 줄은 안내가 없다 */
export function NoticeEditor({ value: v, onChange }: EditorProps) {
  const fields = fieldsOf(v);
  const notice = v.notice;
  const known = fields.find((f) => f.key === notice?.field)?.options ?? [];
  const start = (f: MatchField): StatusNotice => ({ field: f.key, items: (f.options.length ? f.options.map((o) => o.value) : ['']).map((value) => ({ value, text: '', tone: 'info' })) });
  const setItems = (items: StatusNotice['items']) => notice && onChange({ ...v, notice: { ...notice, items } });
  const patch = (i: number, p: Partial<StatusNotice['items'][number]>) => notice && setItems(notice.items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <Toggle size="sm" checked={!!notice} disabled={!notice && !fields.length} onChange={(e) => onChange({ ...v, notice: e.target.checked ? start(fields[0]) : undefined })} aria-label="상태별 안내 문구" />
        상태별 안내 문구
        <span className="text-2xs text-gray-500">{fields.length ? '상태 값마다 상세 위에 다른 안내를 보입니다. 비운 값은 안내가 없습니다.' : '응답에 조건으로 쓸 단순 값이 없습니다.'}</span>
      </label>
      {notice && (
        <div className="flex flex-col gap-2 rounded-lg border border-grayBlue-100 p-3">
          <Field label="필드">
            <SelectBox
              name="notice-field"
              value={notice.field}
              options={fieldOptions(fields, notice.field)}
              onChange={(key) => {
                const f = fields.find((x) => x.key === key);
                if (f) onChange({ ...v, notice: start(f) });
              }}
            />
          </Field>
          {notice.items.map((x, i) => {
            const label = known.find((o) => o.value === x.value)?.label;
            return (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-1.5 md:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_6rem_auto]">
                {label ? (
                  <span className="truncate text-xs text-gray-700" title={x.value}>
                    {label === x.value ? label : `${label} (${x.value})`}
                  </span>
                ) : (
                  <Input mono value={x.value} onChange={(e) => patch(i, { value: e.target.value })} placeholder="값" aria-label={`안내 ${i + 1} 값`} />
                )}
                <div className="order-last col-span-3 md:order-none md:col-span-1">
                  <Input value={x.text} onChange={(e) => patch(i, { text: e.target.value })} placeholder="안내 문구 (비우면 없음)" aria-label={`${label ?? `안내 ${i + 1}`} 문구`} />
                </div>
                <SelectBox name={`notice-tone-${i}`} value={x.tone} options={NOTICE_TONES} onChange={(tone) => patch(i, { tone })} />
                {label ? <span /> : <RowActions first last onRemove={() => setItems(notice.items.filter((_, j) => j !== i))} name={x.value || `${i + 1}번째`} />}
              </div>
            );
          })}
          {!known.length && (
            <ToolButton mode="tertiary" addClass="self-start" onClick={() => setItems([...notice.items, { value: '', text: '', tone: 'info' }])}>
              값 추가
            </ToolButton>
          )}
        </div>
      )}
    </div>
  );
}

/** 조회 오류의 번호별 안내 — 적지 않은 번호는 지금처럼 메시지와 "다시 시도" */
export function ErrorEditor({ value: v, onChange }: EditorProps) {
  if (!readApi(v)) return null;
  const back = canGoBack(v);
  const errors = v.errors;
  const acts: { value: ErrorPlan['act']; label: string }[] = [...(back ? [{ value: 'back' as const, label: '목록으로' }] : []), { value: 'retry', label: '다시 시도' }, { value: 'none', label: '버튼 없음' }];
  const set = (next: ErrorPlan[] | undefined) => onChange({ ...v, errors: next?.length ? next : undefined });
  const patch = (i: number, p: Partial<ErrorPlan>) => set(errors!.map((e, j) => (j === i ? { ...e, ...p } : e)));
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <Toggle size="sm" checked={!!errors} onChange={(e) => set(e.target.checked ? ERROR_PRESETS.map((x) => ({ ...x, act: x.act === 'back' && !back ? 'none' : x.act })) : undefined)} aria-label="오류 번호별 안내" />
        오류 번호별 안내
        <span className="text-2xs text-gray-500">조회가 실패하면 HTTP 번호(error.response.status)마다 다른 글 · 버튼을 보입니다. 적지 않은 번호는 "다시 시도" 그대로입니다.</span>
      </label>
      {errors && (
        <div className="flex flex-col gap-3 rounded-lg border border-grayBlue-100 p-3">
          {errors.map((e, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-1.5 md:grid-cols-[4.5rem_minmax(0,1fr)_8rem_auto]">
                <Input mono inputMode="numeric" value={e.status ? String(e.status) : ''} onChange={(x) => patch(i, { status: Number(x.target.value.replace(/\D/g, '').slice(0, 3)) })} placeholder="번호" aria-label={`오류 ${i + 1} 번호`} />
                <div className="order-last col-span-3 md:order-none md:col-span-1">
                  <Input value={e.text} onChange={(x) => patch(i, { text: x.target.value })} placeholder={e.server ? '서버 메시지가 비었을 때 보일 글' : '보일 글'} aria-label={`${e.status || i + 1} 안내`} />
                </div>
                <SelectBox name={`error-act-${i}`} value={e.act === 'back' && !back ? 'none' : e.act} options={acts} onChange={(act) => patch(i, { act })} />
                <RowActions first last onRemove={() => set(errors.filter((_, j) => j !== i))} name={String(e.status || i + 1)} />
              </div>
              <label className="flex items-center gap-2 text-2xs text-gray-600">
                <Toggle size="sm" checked={e.server} onChange={(x) => patch(i, { server: x.target.checked })} aria-label={`${e.status || i + 1} 서버 메시지 보이기`} />
                서버 메시지(error.message)를 보이고, 비어 있으면 위 글을 씁니다
              </label>
            </div>
          ))}
          <ToolButton mode="tertiary" addClass="self-start" onClick={() => set([...errors, { status: 0, text: '', server: false, act: 'retry' }])}>
            번호 추가
          </ToolButton>
          <Notice
            items={[
              '422 는 서버가 "지금은 볼 수 없는 상태" 를 알려 줄 때 쓰는 번호로 넣어 두었습니다. 서버 메시지를 보이려면 apiClient 가 그 글을 error.message 에 넣어야 합니다 (넣지 않으면 ky 의 영어 메시지가, fetch 를 쓰는 L1 은 "요청 실패: 422" 가 보입니다). 미리 보기는 넣어 주는 apiClient 로 봅니다.',
              '번호는 HTTP 상태로만 알 수 있습니다 — HTTP 200 으로 답하고 본문의 code 에만 422 를 넣는 서버면 apiClient 가 오류로 바꿔 던져야 합니다 (error.status 에 번호를 넣으면 읽습니다).',
              'React Query 는 기본으로 세 번 더 시도한 뒤 오류를 보여 안내가 몇 초 늦습니다 — 1단계 조회 옵션의 재시도(retry)를 끄면 바로 보입니다.',
            ]}
          />
        </div>
      )}
    </div>
  );
}
