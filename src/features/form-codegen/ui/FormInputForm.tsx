import { useEffect, useMemo, useRef, useState } from 'react';
import { controlFor, isFileType, isPropField, type ApiInput, ApiGuideModal, apiItemKey, type GuideOverride, buildSpec, defaultApiSettings, loadApiStack, loadSavedTestValues, paramInOptions } from '@/entities/api';
import { withTestValues } from '../model/testValues';
import { loadRaw, onSaved, remove } from '@/shared/lib/io';
import { readDraft, stashDraft } from '@/shared/lib/drafts';
import { stripOrigin } from '@/shared/lib/url';
import { type FormField, type FormInput, type FormSettings, emptyField, formBaseName, formFromApi, mergeFormApi } from '../model/form';
import { STATE_FORM_ID, STORAGE_KEY, workspaceKeys } from '@/shared/config/storage';
import { ApiSelect, ChipGroup, cn, Field, Input, MethodPill, Notice, RemoveButton, RowActions, Section, SelectBox, Toggle, ToolButton } from '@/shared/ui';
import { CONTROL_OPTIONS, KIND_OPTIONS, SEND_AS_OPTIONS, TYPE_OPTIONS } from '../model/constants';
import { rulesToText, textToRules } from '../model/rulesText';
import { FieldWhenEditor } from './FieldWhenEditor';

/** API 별 입력 보관 자리 */
const DRAFTS = workspaceKeys(STATE_FORM_ID).drafts;

const IN_OPTIONS = paramInOptions();

/** API 선택 목록에 보이는 주소 (메서드 · 호스트 뺀 경로) */
const apiPath = (a: ApiInput) => stripOrigin(a.url.replace(/^[A-Z]+\s+/, ''));

/** 규칙 입력칸 — 고치는 동안은 글자 그대로, 벗어나면 규칙으로 */
function RulesInput({ field, onChange }: { field: FormField; onChange: (p: Partial<FormField>) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      mono
      value={draft ?? rulesToText(field.rules)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== null) onChange({ rules: textToRules(draft) });
        setDraft(null);
      }}
      placeholder={isFileType(field.type) ? '규칙 — accept=.png,.jpg maxMb=5' : '규칙 — min=0 max=100 int maxLength=50'}
      aria-label={`${field.name || '입력칸'} 규칙`}
    />
  );
}

/** 상태 · 폼 입력 — ① API 가져오기 ② 종류 · 이름 ③ 입력칸 ④ 입력칸 없는 값 */
/** 1단계 정보가 바뀌었거나, 입력 폼이 통째로 비어 있어 다시 채울 때 */
const needsMerge = (cur: FormInput, api: ApiInput) => JSON.stringify(api) !== JSON.stringify(cur.api) || (cur.kind === 'form' && !cur.fields.length && !cur.fixed.length);

export function FormInputForm({ value: v, onChange }: { value: FormInput; onChange: (next: FormInput) => void; settings: FormSettings }) {
  const [stack, setStack] = useState<ApiInput[]>(loadApiStack);
  const [picked, setPicked] = useState('');
  /** 사용 가이드 팝업 — 가져온 API 의 필수 · 선택 값 · 규칙 · 응답 */
  const [guideOpen, setGuideOpen] = useState(false);
  const guideSpec = useMemo(() => (v.api ? buildSpec(v.api, defaultApiSettings(), 2) : null), [v.api]);
  // ③ 입력칸 설정을 가이드에 덮어쓴다 — 이 값들이 실제 입력칸 · 검증 규칙이 된다
  const guideOverrides = useMemo(
    () =>
      Object.fromEntries(
        v.fields
          .filter((f) => f.name.trim())
          .map((f) => [f.name.trim(), { required: f.required, rules: f.rules, label: f.label, ...(f.options.trim() ? { options: f.options.split(',').map((o) => o.trim()).filter(Boolean) } : {}) }] as [string, GuideOverride])
          // ④ 입력칸이 없는 값 — 예시 값 그대로 보낸다
          .concat(v.fixed.map((x) => [x.name, { label: '입력칸 없음 — ④ 의 예시 값 그대로 보냄' }] as [string, GuideOverride])),
      ),
    [v.fields, v.fixed],
  );
  const inputCount = v.fields.filter((f) => !isPropField(v, f)).length;
  const propCount = v.fields.length - inputCount;
  const set = <K extends keyof FormInput>(k: K, val: FormInput[K]) => onChange({ ...v, [k]: val });
  const setField = (id: string, p: Partial<FormField>) => set('fields', v.fields.map((f) => (f.id === id ? { ...f, ...p } : f)));
  const move = (id: string, d: -1 | 1) => {
    const i = v.fields.findIndex((f) => f.id === id);
    const j = i + d;
    if (j < 0 || j >= v.fields.length) return;
    const next = [...v.fields];
    [next[i], next[j]] = [next[j], next[i]];
    set('fields', next);
  };
  const importApi = () => {
    const api = stack[Number(picked)];
    if (!api) return;
    if (v.api && apiItemKey(v.api) !== apiItemKey(api)) stashDraft(DRAFTS, apiItemKey(v.api), v);
    onChange({ ...v, ...formFromApi(api) });
  };
  // 가져온 API 는 복사본(v.api)이라, 쌓기 목록의 같은 API(도메인 + 함수명)가 바뀌면 — API 테스트의 "받은 응답을 응답 예시로 저장" 등 —
  // 그 최신 정보로 맞춘다 (다듬은 입력칸은 그대로, 새 값은 더하고 없어진 값은 뺀다 — mergeFormApi). 맞추지 않으면 미리 보기가 예전 응답 예시(Swagger 예시는 배열마다 1건)로 그린다.
  // 다른 단계에서 API 를 들고 왔으면 그 API 를 가져온다 (이미 같은 API 면 입력칸은 지키고 API 정보만 최신으로)
  const latest = useRef({ v, onChange });
  latest.current = { v, onChange };
  useEffect(() => {
    const sync = () => {
      const list = loadApiStack();
      setStack(list);
      const { v: cur, onChange: change } = latest.current;
      if (!cur.api) return;
      const fresh = list.find((a) => apiItemKey(a) === apiItemKey(cur.api!));
      if (fresh && needsMerge(cur, fresh)) change(mergeFormApi(cur, fresh));
    };
    const take = () => {
      const key = loadRaw<string>(STORAGE_KEY.form.pick, '');
      if (!key) return;
      remove(STORAGE_KEY.form.pick);
      const list = loadApiStack();
      setStack(list);
      const i = list.findIndex((a) => apiItemKey(a) === key);
      if (i < 0) return;
      setPicked(String(i));
      const { v: cur, onChange: change } = latest.current;
      if (!cur.api || apiItemKey(cur.api) !== key) {
        // 하던 입력은 API 별로 보관하고, 들고 온 API 를 전에 다듬었으면 그 입력을 되살린다
        if (cur.api) stashDraft(DRAFTS, apiItemKey(cur.api), cur);
        const kept = readDraft<FormInput>(DRAFTS, key);
        change(kept ? mergeFormApi(kept, list[i]) : { ...cur, ...formFromApi(list[i]) });
      }
      else if (needsMerge(cur, list[i])) change(mergeFormApi(cur, list[i]));
    };
    if (loadRaw<string>(STORAGE_KEY.form.pick, '')) take();
    else sync();
    const offPick = onSaved(STORAGE_KEY.form.pick, take);
    const offStack = onSaved(STORAGE_KEY.apiQuery.stack, sync);
    return () => {
      offPick();
      offStack();
    };
  }, []);
  /** API 테스트 저장값 중 입력칸 기본값과 다른 것 — "기본값으로 넣기" (출력 코드에도 들어감) */
  const testFill = v.api ? withTestValues(v, loadSavedTestValues(v.api)) : null;
  const kindMismatch = v.api && ((v.kind === 'form') !== (v.api.purpose === 'mutation'));

  return (
    <div className="flex flex-col gap-4">
      <Section
        step={1}
        tone="blue"
        title="API 가져오기"
        desc="1단계 API 연동에 쌓은 API 를 고릅니다"
        aside={
          <ToolButton mode="tertiary" onClick={() => setStack(loadApiStack())}>
            목록 새로 읽기
          </ToolButton>
        }
      >
        {stack.length === 0 ? (
          <Notice tone="warn" items={['쌓인 API 가 없습니다. 맨 위 단계 줄의 "1 API 연동" 에서 API 를 출력(쌓기)한 뒤 다시 오세요.', '위 "예시" 에서 상품 등록 · 상품 검색 예시를 불러와 볼 수도 있습니다.']} />
        ) : (
          <div className="flex flex-col md:flex-row md:items-start gap-2">
            <ApiSelect value={picked} placeholder="API 선택" options={stack.map((a, i) => ({ value: String(i), method: a.method, path: apiPath(a) }))} onChange={setPicked} addClass="md:flex-1" />
            <ToolButton addClass="shrink-0 whitespace-nowrap h-10 md:h-10 lg:h-10" disabled={picked === ''} onClick={importApi}>
              가져오기
            </ToolButton>
          </div>
        )}
        {v.api && (
          <div className="flex flex-col gap-0.5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-gray-500">가져온 API</span>
              <MethodPill method={v.api.method} />
              <span className="font-mono break-all">{apiPath(v.api)}</span>
              <span className="text-2xs text-gray-500">({v.api.purpose === 'mutation' ? '변경 · useMutation' : '조회 · useQuery'})</span>
              <ToolButton mode="tertiary" addClass="ml-auto h-8 text-xs" onClick={() => setGuideOpen(true)}>
                사용 가이드
              </ToolButton>
            </div>
            {v.api.description && <span className="text-2xs text-gray-500 break-words">{v.api.description}</span>}
            {v.api.purpose === 'query' && v.api.enabledBy.trim() && (
              <span className="text-2xs text-gray-500 break-words">
                enabled 조건 <span className="font-mono">{v.api.enabledBy.trim()}</span> — 화면(…View)이 props 로 받아 조회 훅에 넘깁니다. {v.api.enabledByType === 'boolean' ? 'false 면' : '비어 있으면'} 요청하지 않습니다.
              </span>
            )}
          </div>
        )}
        {v.api && guideSpec && <ApiGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} input={v.api} spec={guideSpec} context="state-form" overrides={guideOverrides} />}
        <span className="text-2xs text-gray-400">가져오면 파라미터 · 본문 필드가 입력칸으로, Swagger 의 값 제약 · 선택지가 규칙으로 채워집니다. 다시 가져오면 ③ 이 바뀝니다.</span>
      </Section>

      <Section step={2} tone="gray" title="종류 · 이름">
        <div className="flex flex-col gap-3">
          <ChipGroup options={KIND_OPTIONS} value={v.kind} onChange={(k) => onChange({ ...v, kind: k, name: v.api && (!v.name || v.name === formBaseName(v.api, v.kind)) ? formBaseName(v.api, k) : v.name })} />
          {kindMismatch && <Notice tone="warn" items={[v.kind === 'form' ? '이 API 는 조회용입니다 — "검색 조건" 을 고르세요.' : '이 API 는 변경용입니다 — "입력 폼" 을 고르세요.']} />}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="이름 (영문 PascalCase)" hint={v.name ? (v.kind === 'search' && !v.fields.length ? <>→ use{v.name}Screen · {v.name}View (목록)</> : <>→ use{v.name}Form · {v.name}FormValues · {v.name}View</>) : undefined}>
              <Input mono value={v.name} onChange={(e) => set('name', e.target.value.replace(/[^A-Za-z0-9]/g, ''))} placeholder="CreateProduct" />
            </Field>
            <Field label="설명 (주석에 들어감)">
              <Input value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="상품 등록" />
            </Field>
          </div>
          {v.kind === 'form' && (
            <label className="flex items-center gap-2 text-sm">
              <Toggle size="sm" checked={v.resetAfterSubmit} onChange={(e) => set('resetAfterSubmit', e.target.checked)} aria-label="저장 후 입력 비우기" />
              저장에 성공하면 입력을 기본값으로 비웁니다
            </label>
          )}
          {v.kind === 'search' && inputCount > 0 && (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <Toggle size="sm" checked={!!v.autoSearch} onChange={(e) => set('autoSearch', e.target.checked)} aria-label="입력을 멈추면 바로 검색" />
              입력을 멈추면 바로 검색 (디바운스 0.4초)
              <span className="text-2xs text-gray-500">검색 버튼은 그대로 있습니다. 값이 규칙에 맞지 않으면 기다리고, 버튼을 누르면 이유를 보여 줍니다. 조회할 때마다 기록이 남거나 무거운 API 에는 켜지 마세요.</span>
            </label>
          )}
        </div>
      </Section>

      <Section
        step={3}
        tone="violet"
        title="입력칸"
        sub={`${inputCount}개${propCount ? ` · props ${propCount}개` : ''}`}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            {testFill && testFill.applied.length > 0 && (
              <ToolButton mode="tertiary" title={testFill.applied.map((a) => `${a.name} = ${a.value}`).join('\n')} onClick={() => onChange(testFill.input)}>
                API 테스트 저장값을 기본값으로
              </ToolButton>
            )}
            <ToolButton mode="tertiary" onClick={() => set('fields', [...v.fields, emptyField({ in: v.kind === 'search' ? 'query' : 'body' })])}>
              + 추가
            </ToolButton>
          </div>
        }
      >
        {v.fields.length === 0 ? (
          v.api && v.kind === 'search' ? (
            <Notice
              items={[
                '조건이 없는 조회입니다 — 목록 화면을 만듭니다: 들어오면 바로 불러와 목록을 보여 주고, 하나를 고르면 화면 상태(selectedKey)에 담습니다.',
                '폼 모델 · 폼 훅은 만들지 않습니다 (폼 방식 선택은 쓰지 않음). 조건을 넣으려면 + 추가 로 입력칸을 만드세요.',
              ]}
            />
          ) : (
            <Notice items={['① 에서 API 를 가져오면 채워집니다.', '본문 중첩 값은 이름에 점 하나로 (address.city).']} />
          )
        ) : (
          <div className="flex flex-col gap-2">
            {v.fields.map((f, i) => (
              <div key={f.id} className={cn('flex flex-col gap-2 p-2.5 rounded-lg border border-grayBlue-100 bg-grayBlue-50/40')}>
                <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-2 items-center">
                  <Input mono value={f.name} onChange={(e) => setField(f.id, { name: e.target.value })} placeholder="name" aria-label="요청 키" />
                  <Input value={f.label} onChange={(e) => setField(f.id, { label: e.target.value })} placeholder="라벨 (화면 · 오류 문구)" aria-label="라벨" />
                  <label className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                    <Toggle size="sm" checked={f.required} disabled={f.type === 'boolean' || f.when?.act === 'require'} onChange={(e) => setField(f.id, { required: e.target.checked })} aria-label={`${f.name || '입력칸'} 필수`} />
                    필수
                  </label>
                  <RowActions first={i === 0} last={i === v.fields.length - 1} onMove={(d) => move(f.id, d)} onRemove={() => set('fields', v.fields.filter((x) => x.id !== f.id))} />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-[0.9fr_1fr_0.8fr_1.3fr] gap-2">
                  <SelectBox name={`ftype-${f.id}`} value={f.type} options={f.in === 'body' && v.kind === 'form' ? TYPE_OPTIONS : TYPE_OPTIONS.filter((o) => !isFileType(o.value))} onChange={(t) => setField(f.id, { type: t, ...(isFileType(t) !== isFileType(f.type) ? { control: controlFor(t, f.name, [], {}), rules: {}, options: '', defaultValue: '' } : {}) })} />
                  {!isPropField(v, f) && <SelectBox name={`fctl-${f.id}`} value={f.control} options={CONTROL_OPTIONS.filter((o) => (o.value === 'file') === isFileType(f.type))} onChange={(c) => setField(f.id, { control: c })} />}
                  <SelectBox name={`fin-${f.id}`} value={f.in} options={IN_OPTIONS} onChange={(w) => setField(f.id, { in: w })} />
                  {!isPropField(v, f) && !isFileType(f.type) && <Input value={f.options} onChange={(e) => setField(f.id, { options: e.target.value })} placeholder="선택지 (쉼표 구분)" aria-label="선택지" />}
                </div>
                {v.kind === 'search' && f.control === 'date' && f.type === 'string' && (
                  <Field label="보내는 값">
                    <SelectBox name={`fday-${f.id}`} value={f.sendAs ?? 'date'} options={SEND_AS_OPTIONS} onChange={(s) => setField(f.id, { sendAs: s === 'date' ? undefined : s })} />
                  </Field>
                )}
                {v.kind === 'form' && f.in === 'path' && (
                  <label className="flex items-center gap-2 text-xs">
                    <Toggle size="sm" checked={!!f.fromProps} onChange={(e) => setField(f.id, { fromProps: e.target.checked })} aria-label={`${f.name || '경로 값'} 화면이 props 로 받기`} />
                    입력칸 대신 화면이 props 로 받기
                  </label>
                )}
                <FieldWhenEditor input={v} field={f} onChange={(p) => setField(f.id, p)} />
                <div className={cn('grid grid-cols-1 md:grid-cols-[0.8fr_1.8fr_1.2fr] gap-2', isPropField(v, f) && 'hidden')}>
                  <Input value={f.defaultValue} disabled={isFileType(f.type)} onChange={(e) => setField(f.id, { defaultValue: e.target.value })} placeholder="기본값" aria-label="기본값" />
                  <RulesInput field={f} onChange={(p) => setField(f.id, p)} />
                  <Input value={f.message} onChange={(e) => setField(f.id, { message: e.target.value })} placeholder="오류 문구 (비우면 자동)" aria-label="오류 문구" />
                </div>
              </div>
            ))}
            <ul className="flex flex-col gap-0.5 text-2xs text-gray-500">
              <li>※ 규칙: min · max · int · minLength · maxLength · minItems · maxItems · format=email|url|uuid|date · pattern=정규식 (공백으로 구분)</li>
              {v.fields.some((f) => isFileType(f.type)) && <li>※ 파일 규칙: accept=.png,.jpg 또는 accept=image/* · maxMb=5 (파일 하나의 크기) · minItems · maxItems (여러 개일 때)</li>}
              {v.kind === 'form' && v.fields.some((f) => f.in === 'path') && <li>※ 경로 값(상품 ID 등)은 화면이 props 로 받습니다 — 입력칸으로 두려면 끄세요. 경로 값만 있는 API 는 입력칸 없이 버튼만 만듭니다.</li>}
              <li>※ 필수가 꺼진 입력칸은 비우면 요청에서 뺍니다. 체크박스(boolean)는 늘 true / false 를 보냅니다.</li>
            </ul>
          </div>
        )}
      </Section>

      {v.fixed.length > 0 && (
        <Section step={4} tone="amber" title="입력칸이 없는 값" sub={`${v.fixed.length}개 — 예시 값 그대로 보냄`}>
          <div className="flex flex-col gap-2">
            {v.fixed.map((x) => (
              <div key={x.name} className="flex items-start gap-2 text-sm">
                <span className="font-mono font-semi shrink-0">{x.name}</span>
                <code className="text-2xs text-gray-600 break-all">{x.json.length > 160 ? `${x.json.slice(0, 160)}…` : x.json}</code>
                <RemoveButton title="빼기" addClass="ml-auto" onClick={() => set('fixed', v.fixed.filter((y) => y.name !== x.name))} />
              </div>
            ))}
            <span className="text-2xs text-gray-400">객체 배열 · 깊은 중첩 값은 입력칸으로 만들지 않습니다. 생성 코드의 요청 값 변환(toXxxArgs)에 예시 값으로 들어가니 화면에 맞게 바꾸세요.</span>
          </div>
        </Section>
      )}
    </div>
  );
}
