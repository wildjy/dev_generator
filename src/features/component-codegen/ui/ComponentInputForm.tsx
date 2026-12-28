import { useEffect, useMemo, useRef, useState } from 'react';
import { analyzeScreen, type ApiInput, apiItemKey, ButtonRuleEditor, type ColumnPlan, ErrorEditor, FIELD_ROLES, isStat, NoticeEditor, ListControls, loadApiStack, mergeColumns, refreshScreenLabels, mergeFormApi, savedForm, savedVariants, TONES, type Tone } from '@/entities/api';
import { COMPONENT_ID, STATE_FORM_ID, STORAGE_KEY, workspaceKeys } from '@/shared/config/storage';
import { loadRaw, onSaved, remove } from '@/shared/lib/io';
import { readDraft, stashDraft } from '@/shared/lib/drafts';
import { stripOrigin } from '@/shared/lib/url';
import { ApiSelect, cn, Field, Input, MethodPill, Notice, RowActions, Section, SelectBox, Toggle, ToolButton } from '@/shared/ui';
import { componentFromApi, formFor, hasSearchFields, rowPlan, screenName } from '../model/defaults';
import { FormSource } from './FormSource';
import type { ComponentInput, ComponentSettings } from '../model/types';

const apiPath = (a: ApiInput) => stripOrigin(a.url.replace(/^[A-Z]+\s+/, ''));
const ROLE_OPTIONS = FIELD_ROLES.map((r) => ({ value: r.value, label: r.label }));
const KIND_LABEL = { list: '목록 화면', detail: '상세 화면', form: '입력 화면', file: '이미지 · 파일 화면', none: '그릴 수 없음' } as const;

/** API 별 입력 보관 자리 */
const DRAFTS = workspaceKeys(COMPONENT_ID).drafts;
/** 1단계 쌓기 목록의 최신 정보 · 2단계 입력에 맞춘다 — 설계표는 지키고 새 필드만 더한다 (바뀐 것이 없으면 그대로) */
function freshen(saved: ComponentInput, list: ApiInput[]): ComponentInput {
  if (!saved.api) return saved;
  const first = refreshScreenLabels(saved);
  const act = first.bulk && list.find((a) => apiItemKey(a) === apiItemKey(first.bulk!));
  const cur0 = act && JSON.stringify(act) !== JSON.stringify(first.bulk) ? { ...first, bulk: act } : first;
  // 지금 값을 주는 상세 조회도 최신 정보로 (목록에서 빠졌으면 가진 것 그대로)
  const src = cur0.source && list.find((a) => apiItemKey(a) === apiItemKey(cur0.source!));
  const cur = src && JSON.stringify(src) !== JSON.stringify(cur0.source) ? { ...cur0, source: src } : cur0;
  const fresh = list.find((a) => apiItemKey(a) === apiItemKey(cur.api!));
  const next = fresh && JSON.stringify(fresh) !== JSON.stringify(cur.api) ? { ...cur, api: fresh, columns: mergeColumns(cur.columns, analyzeScreen(fresh, list).columns), form: cur.form ? mergeFormApi(cur.form, fresh) : null } : cur;
  return followSaved(next);
}

/** 입력칸이 2단계 저장 입력에서 왔는지 */
const fromSaved = (v: ComponentInput) => {
  const s = v.form?.api ? savedForm(v.form.api) : null;
  return !!(s?.api && v.form?.api && apiItemKey(s.api) === apiItemKey(v.form.api) && s.kind === v.form.kind);
};
/** 2단계에 이 API(같은 종류)의 입력이 저장돼 있는지 — formFor 가 저장 입력을 쓰는 조건과 같다 */
const hasSavedFor = (api: ApiInput) => {
  const s = savedForm(api);
  return !!(s?.api && apiItemKey(s.api) === apiItemKey(api) && s.kind === (api.purpose === 'query' ? 'search' : 'form'));
};
/** 2단계 저장 입력 · 출력 방식으로 입력칸을 다시 채운다 (저장된 것이 이 API 것이 아니면 처음 분석대로) */
function withSavedForm(v: ComponentInput): ComponentInput {
  if (!v.api) return v;
  const form = formFor(v.api, savedForm(v.api));
  return { ...v, form, withSearch: v.api.purpose === 'query' ? v.withSearch && hasSearchFields(v.api, form, [v.tabs?.param, v.sort?.param]) : false, ...savedVariants() };
}
/** 2단계 입력을 따라간다 — 입력칸은 여기서 고치지 않으므로, 2단계에 이 API 입력이 있으면 늘 그 값으로 (바뀐 것이 없으면 그대로) */
function followSaved(v: ComponentInput): ComponentInput {
  if (!v.api || !v.form || !hasSavedFor(v.api)) return v;
  const next = withSavedForm(v);
  return JSON.stringify(next) === JSON.stringify(v) ? v : next;
}

/** 선택지 라벨 · 배지 색 (상태 · 코드 열) */
function OptionsEditor({ col, onChange }: { col: ColumnPlan; onChange: (options: ColumnPlan['options']) => void }) {
  return (
    <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
      {col.options.map((o, i) => (
        <div key={String(o.value)} className="grid grid-cols-[minmax(0,4.5rem)_minmax(0,1fr)_6rem] md:grid-cols-[minmax(0,6rem)_minmax(0,1fr)_6.5rem] items-center gap-1.5">
          <span className="truncate font-mono text-2xs text-gray-600" title={String(o.value)}>
            {String(o.value)}
          </span>
          <Input value={o.label} onChange={(e) => onChange(col.options.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label={`${o.value} 라벨`} />
          <SelectBox name={`tone-${col.key}-${i}`} value={o.tone} options={TONES} onChange={(t: Tone) => onChange(col.options.map((x, j) => (j === i ? { ...x, tone: t } : x)))} />
        </div>
      ))}
    </div>
  );
}

/** UI 컴포넌트 입력 — ① API 가져오기 ② 분석 결과 · 이름 ③ 화면 설계표 */
export function ComponentInputForm({ value: v, onChange }: { value: ComponentInput; onChange: (next: ComponentInput) => void; settings: ComponentSettings }) {
  const [stack, setStack] = useState<ApiInput[]>(loadApiStack);
  // 조회 = 목록 · 상세, 변경 = 입력 화면
  const queries = stack;
  const [picked, setPicked] = useState('');
  const analysis = useMemo(() => (v.api ? analyzeScreen(v.api, stack) : null), [v.api, stack]);
  const set = <K extends keyof ComponentInput>(k: K, val: ComponentInput[K]) => onChange({ ...v, [k]: val });
  const setCol = (key: string, p: Partial<ColumnPlan>) => set('columns', v.columns.map((c) => (c.key === key ? { ...c, ...p } : c)));
  const move = (key: string, d: -1 | 1) => {
    const i = v.columns.findIndex((c) => c.key === key);
    const j = i + d;
    if (j < 0 || j >= v.columns.length) return;
    const next = [...v.columns];
    [next[i], next[j]] = [next[j], next[i]];
    set('columns', next);
  };
  const importApi = () => {
    const api = queries[Number(picked)];
    if (!api) return;
    if (v.api && apiItemKey(v.api) !== apiItemKey(api)) stashDraft(DRAFTS, apiItemKey(v.api), v);
    onChange({ ...v, ...componentFromApi(api, stack, savedForm(api)), ...savedVariants() });
  };

  // 쌓기 목록의 같은 API 가 바뀌면 (응답 예시를 고치는 등) 그 최신 정보로 — 설계표는 지키고 새 필드만 숨김으로 더한다
  // 2단계 상태 · 폼의 입력 · 출력 방식이 바뀌면 입력칸도 따라간다. 다른 단계에서 API 를 들고 왔으면 그 API 를 가져온다
  const latest = useRef({ v, onChange });
  latest.current = { v, onChange };
  useEffect(() => {
    const refresh = () => {
      const list = loadApiStack();
      setStack(list);
      const { v: cur, onChange: change } = latest.current;
      const next = freshen(cur, list);
      if (next !== cur) change(next);
    };
    const take = () => {
      const key = loadRaw<string>(STORAGE_KEY.component.pick, '');
      if (!key) return;
      remove(STORAGE_KEY.component.pick);
      const list = loadApiStack();
      const i = list.findIndex((a) => apiItemKey(a) === key);
      const { v: cur, onChange: change } = latest.current;
      if (i < 0 || (cur.api && apiItemKey(cur.api) === key)) {
        if (i >= 0) setPicked(String(i));
        refresh();
        return;
      }
      setStack(list);
      setPicked(String(i));
      // 하던 입력은 API 별로 보관하고, 들고 온 API 를 전에 다듬었으면 그 설계표를 되살린다
      if (cur.api) stashDraft(DRAFTS, apiItemKey(cur.api), cur);
      const kept = readDraft<ComponentInput>(DRAFTS, key);
      change(kept ? freshen(kept, list) : { ...cur, ...componentFromApi(list[i], list, savedForm(list[i])), ...savedVariants() });
    };
    if (loadRaw<string>(STORAGE_KEY.component.pick, '')) take();
    else refresh();
    const offs = [
      onSaved(STORAGE_KEY.component.pick, take),
      onSaved(STORAGE_KEY.apiQuery.stack, refresh),
      onSaved(workspaceKeys(STATE_FORM_ID).input, refresh),
      onSaved(workspaceKeys(STATE_FORM_ID).variants, refresh),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  /** 설계표에 놓을 열 — 켜진 객체 안에서 이미 그려지는 조각(delivery.status)은 뺀다 */
  const listed = v.fullRows ? v.columns.filter((c) => c.show || !v.columns.some((p) => p.show && c.key.startsWith(`${p.key}.`))) : v.columns;
  const shown = listed.filter((c) => c.show).length;
  /** 모두 보이기 ↔ 줄인 열 — 켜짐 · 순서만 바꾸고 고친 라벨 · 역할 · 선택지는 지킨다 */
  const setFull = (full: boolean) => {
    const plan = rowPlan(analysis!, full);
    onChange({ ...v, ...plan, columns: plan.columns.map((p) => ({ ...(v.columns.find((c) => c.key === p.key) ?? p), show: p.show })) });
  };
  const kind = analysis?.kind ?? 'none';
  /** 요약 카드로 보일 항목이 있는지 (역할은 ③ 에서 고친 값으로) */
  const statShown = v.columns.some((c) => c.show && analysis?.fields.some((f) => f.key === c.key && isStat(c.role, f)));

  return (
    <div className="flex flex-col gap-4">
      <Section
        step={1}
        tone="blue"
        title="API 가져오기"
        desc="1단계 API 연동에 쌓은 API 를 고릅니다 — 조회는 목록 · 상세, 변경은 입력 화면"
        aside={
          <ToolButton mode="tertiary" onClick={() => setStack(loadApiStack())}>
            목록 새로 읽기
          </ToolButton>
        }
      >
        {queries.length === 0 ? (
          <Notice tone="warn" items={['쌓인 API 가 없습니다. 맨 위 단계 줄의 "1 API 연동" 에서 API 를 출력(쌓기)한 뒤 다시 오세요.', '위 "예시" 에서 주문 목록 · 상품 목록 · 상품 상세 · 상품 등록 예시를 불러와 볼 수도 있습니다.']} />
        ) : (
          <div className="flex flex-col gap-2 md:flex-row md:items-start">
            <ApiSelect value={picked} placeholder="API 선택" options={queries.map((a, i) => ({ value: String(i), method: a.method, path: apiPath(a) }))} onChange={setPicked} addClass="md:flex-1" />
            <ToolButton addClass="h-10 shrink-0 whitespace-nowrap md:h-10 lg:h-10" disabled={picked === ''} onClick={importApi}>
              가져오기
            </ToolButton>
          </div>
        )}
        {v.api && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-gray-500">가져온 API</span>
            <MethodPill method={v.api.method} />
            <span className="break-all font-mono">{apiPath(v.api)}</span>
            {v.api.schema?.response && <span className="text-2xs text-gray-500">(응답 스키마 있음 — 선택지 · 형식까지 분석)</span>}
          </div>
        )}
        <span className="text-2xs text-gray-400">가져오면 응답 구조 · 필드 이름 · 파라미터로 화면 종류와 열을 정합니다. 입력칸은 2단계 상태 · 폼에 저장된 입력을 씁니다. 다시 가져오면 처음 분석대로 바뀝니다.</span>
      </Section>

      <Section step={2} tone="gray" title="분석 결과 · 이름" sub={analysis ? KIND_LABEL[kind] : undefined}>
        {!analysis ? (
          <Notice items={['① 에서 API 를 가져오면 판단 근거가 여기에 보입니다.']} />
        ) : (
          <div className="flex flex-col gap-3">
            <Notice tone={kind === 'none' ? 'warn' : 'info'} items={analysis.why} />
            {kind !== 'none' && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Field label="컴포넌트 이름 (영문 PascalCase)" hint={v.name ? <>→ {v.name}.tsx{kind !== 'form' && <> · {v.name}Props</>}{kind === 'list' && v.withSearch && <> · {v.name}WithSearch.tsx</>}</> : undefined}>
                  <Input mono value={v.name} onChange={(e) => set('name', e.target.value.replace(/[^A-Za-z0-9]/g, ''))} placeholder={v.api ? screenName(v.api, kind) : 'ProductList'} />
                </Field>
                <Field label="설명 (주석에 들어감)">
                  <Input value={v.description} onChange={(e) => set('description', e.target.value)} placeholder={kind === 'form' ? '상품 등록' : '상품 목록'} />
                </Field>
              </div>
            )}
            {kind === 'list' && v.detail && (
              <label className="flex items-center gap-2 text-sm">
                <Toggle size="sm" checked={v.linkDetail} onChange={(e) => set('linkDetail', e.target.checked)} aria-label="행을 누르면 상세로" />
                행을 누르면 상세({v.detail.fnName})로 <span className="font-mono">{v.detail.field}</span> 를 넘깁니다 (onSelect)
              </label>
            )}
            {kind === 'detail' && analysis.stats && (
              <label className="flex flex-wrap items-center gap-2 text-sm">
                <Toggle size="sm" checked={!!v.summary} disabled={!v.summary && !statShown} onChange={(e) => set('summary', e.target.checked)} aria-label="숫자를 요약 카드로" />
                숫자를 요약 카드로
                <span className="text-2xs text-gray-500">{statShown ? '역할이 금액 · 숫자인 항목을 큰 숫자 카드로, 나머지는 아래에 그대로 보입니다.' : '③ 에서 켠 항목 중 역할이 금액 · 숫자인 것이 없습니다.'}</span>
              </label>
            )}
            {kind === 'list' && v.api && <ListControls value={v} api={v.api} stack={stack} onChange={onChange} />}
            {(kind === 'form' || kind === 'list') && v.api && (
              <FormSource
                stack={stack}
                value={v}
                set={set}
                saved={fromSaved(v)}
                canSearch={kind === 'list' ? hasSearchFields(v.api, v.form, [v.tabs?.param, v.sort?.param]) : null}
                listName={v.name || screenName(v.api, 'list')}
                onReload={() => {
                  onChange(withSavedForm(v));
                  return hasSavedFor(v.api!);
                }}
              />
            )}
            {kind !== 'none' && (
              <div className={kind === 'form' && !v.source ? 'hidden' : 'flex flex-col gap-3 rounded-lg border border-grayBlue-100 p-3'}>
                {kind === 'detail' && (
                  <>
                    <NoticeEditor value={v} onChange={onChange} />
                    <ButtonRuleEditor on="edit" value={v} onChange={onChange} />
                    <ButtonRuleEditor on="remove" value={v} onChange={onChange} />
                    {(v.rules?.edit || v.rules?.remove) && <span className="text-2xs text-gray-500">버튼은 4단계 페이지가 그립니다 — 이 화면은 막혔는지 계산해 renderActions 로 넘깁니다.</span>}
                  </>
                )}
                <ErrorEditor value={v} onChange={onChange} />
              </div>
            )}
          </div>
        )}
      </Section>

      <Section
        step={3}
        tone="violet"
        title="화면 설계표"
        sub={v.columns.length ? `${shown} / ${listed.length}개 보임` : undefined}
        aside={
          v.api && kind !== 'none' && kind !== 'form' && kind !== 'file' ? (
            <ToolButton mode="tertiary" onClick={() => onChange({ ...v, ...rowPlan(analyzeScreen(v.api!, stack), !!v.fullRows) })}>
              분석대로 되돌리기
            </ToolButton>
          ) : undefined
        }
      >
        {kind === 'file' ? (
          <Notice items={['이미지 · 파일 화면은 설계표가 없습니다 — 응답이 필드 없는 파일(Blob)이라, 이미지면 <img> 로, 아니면 내려받기 링크로 그립니다.']} />
        ) : kind === 'form' ? (
          <Notice items={['입력 화면은 설계표가 없습니다 — 입력칸은 ② 의 2단계 입력(라벨 · 입력칸 종류 · 규칙)을 따릅니다.']} />
        ) : v.columns.length === 0 ? (
          <Notice items={['① 에서 API 를 가져오면 응답 필드가 열로 채워집니다.']} />
        ) : (
          <div className="flex flex-col gap-2">
            {analysis?.fullColumns && (
              <label className="flex flex-wrap items-center gap-2 text-sm">
                <Toggle size="sm" checked={!!v.fullRows} onChange={(e) => setFull(e.target.checked)} aria-label="2단계 결과 화면처럼 모두 보이기" />
                2단계 결과 화면처럼 모두 보이기
                <span className="text-2xs text-gray-500">객체 · 하위 목록은 안쪽 값까지 카드로 그립니다. 끄면 표에 맞는 열만 남깁니다.</span>
              </label>
            )}
            {listed.map((c, i) => (
              <div key={c.key} className={cn('flex flex-col gap-2 rounded-lg border border-grayBlue-100 p-2.5', c.show ? 'bg-grayBlue-50/40' : 'opacity-60')}>
                {/* 모바일: [켜기 · 필드 · ↑↓] / [라벨 · 역할] 두 줄, md 이상: 한 줄 */}
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 md:grid-cols-[auto_minmax(7rem,0.9fr)_1fr_9rem_auto]">
                  <Toggle size="sm" checked={c.show} onChange={(e) => setCol(c.key, { show: e.target.checked })} aria-label={`${c.key} 보이기`} />
                  <span className="break-all font-mono text-xs text-gray-700">{c.key}</span>
                  <RowActions first={i === 0} last={i === listed.length - 1} onMove={(d) => move(c.key, d)} name={c.key} addClass="md:order-last" />
                  <div className="col-span-3 grid grid-cols-2 gap-2 md:col-span-1 md:contents">
                    <Input value={c.label} onChange={(e) => setCol(c.key, { label: e.target.value })} placeholder={c.key} aria-label={`${c.key} 라벨`} />
                    <SelectBox name={`role-${c.key}`} value={c.role} options={ROLE_OPTIONS} onChange={(r) => setCol(c.key, { role: r })} />
                  </div>
                </div>
                {c.show && c.role === 'status' && c.options.length > 0 && <OptionsEditor col={c} onChange={(options) => setCol(c.key, { options })} />}
              </div>
            ))}
            <ul className="flex flex-col gap-0.5 text-2xs text-gray-500">
              <li>※ 역할에 따라 L3 부터 표기가 바뀝니다 — 금액 · 숫자 천 단위 쉼표, 날짜 YYYY-MM-DD, 상태 배지(라벨 · 색 맵), 이미지 · 링크 · 메일.</li>
              <li>※ 목록은 위에서부터 열 순서입니다. 상세는 켠 항목을 모두 보여 줍니다 (묶음 · 하위 목록은 안쪽 값까지).</li>
            </ul>
          </div>
        )}
      </Section>
    </div>
  );
}
