import { useEffect, useMemo, useRef, useState } from 'react';
import { analyzeScreen, type ApiInput, apiItemKey, type ColumnPlan, FIELD_ROLES, loadApiStack, mergeColumns, TONES, type Tone } from '@/entities/api';
import { API_QUERY_ID, menuHref, STORAGE_KEY } from '@/shared/config/storage';
import { onSaved } from '@/shared/lib/io';
import { stripOrigin } from '@/shared/lib/url';
import { ApiSelect, cn, Field, IconLabel, Input, MethodPill, Notice, RowActions, Section, SelectBox, Toggle, ToolButton, ToolLink } from '@/shared/ui';
import { componentFromApi, screenName } from '../model/defaults';
import type { ComponentInput, ComponentSettings } from '../model/types';

const apiPath = (a: ApiInput) => stripOrigin(a.url.replace(/^[A-Z]+\s+/, ''));
const ROLE_OPTIONS = FIELD_ROLES.map((r) => ({ value: r.value, label: r.label }));
const KIND_LABEL = { list: '목록 화면', detail: '상세 화면', none: '그릴 수 없음' } as const;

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
  const queries = useMemo(() => stack.filter((a) => a.purpose === 'query'), [stack]);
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
    if (api) onChange({ ...v, ...componentFromApi(api, stack) });
  };

  // 쌓기 목록의 같은 API 가 바뀌면 (응답 예시를 고치는 등) 그 최신 정보로 — 설계표는 지키고 새 필드만 숨김으로 더한다
  const latest = useRef({ v, onChange });
  latest.current = { v, onChange };
  useEffect(() => {
    const sync = () => {
      const list = loadApiStack();
      setStack(list);
      const { v: cur, onChange: change } = latest.current;
      if (!cur.api) return;
      const fresh = list.find((a) => apiItemKey(a) === apiItemKey(cur.api!));
      if (fresh && JSON.stringify(fresh) !== JSON.stringify(cur.api)) change({ ...cur, api: fresh, columns: mergeColumns(cur.columns, analyzeScreen(fresh, list).columns) });
    };
    sync();
    return onSaved(STORAGE_KEY.apiQuery.stack, sync);
  }, []);

  const shown = v.columns.filter((c) => c.show).length;
  const kind = analysis?.kind ?? 'none';

  return (
    <div className="flex flex-col gap-4">
      <Section
        step={1}
        tone="blue"
        title="API 가져오기"
        desc="1단계 API 연동에 쌓은 조회 API 를 고릅니다"
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton mode="tertiary" onClick={() => setStack(loadApiStack())}>
              목록 새로 읽기
            </ToolButton>
            <ToolLink href={menuHref(API_QUERY_ID)}>
              <IconLabel icon="arrow" size="sm">1단계 API 연동</IconLabel>
            </ToolLink>
          </div>
        }
      >
        {queries.length === 0 ? (
          <Notice tone="warn" items={['쌓인 조회 API 가 없습니다. 오른쪽 위 "1단계 API 연동" 에서 조회 API 를 출력(쌓기)한 뒤 다시 오세요.', '위 "예시" 에서 주문 목록 · 상품 목록 · 상품 상세 예시를 불러와 볼 수도 있습니다.']} />
        ) : (
          <div className="flex flex-col gap-2 md:flex-row md:items-start">
            <ApiSelect value={picked} placeholder="조회 API 선택" options={queries.map((a, i) => ({ value: String(i), method: a.method, path: apiPath(a) }))} onChange={setPicked} addClass="md:flex-1" />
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
        <span className="text-2xs text-gray-400">가져오면 응답 구조 · 필드 이름 · 파라미터로 화면 종류와 열을 정합니다. 다시 가져오면 ③ 이 처음 분석대로 바뀝니다.</span>
      </Section>

      <Section step={2} tone="gray" title="분석 결과 · 이름" sub={analysis ? KIND_LABEL[kind] : undefined}>
        {!analysis ? (
          <Notice items={['① 에서 API 를 가져오면 판단 근거가 여기에 보입니다.']} />
        ) : (
          <div className="flex flex-col gap-3">
            <Notice tone={kind === 'none' ? 'warn' : 'info'} items={analysis.why} />
            {kind !== 'none' && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Field label="컴포넌트 이름 (영문 PascalCase)" hint={v.name ? <>→ {v.name}.tsx · {v.name}Props</> : undefined}>
                  <Input mono value={v.name} onChange={(e) => set('name', e.target.value.replace(/[^A-Za-z0-9]/g, ''))} placeholder={v.api ? screenName(v.api, kind) : 'ProductList'} />
                </Field>
                <Field label="설명 (주석에 들어감)">
                  <Input value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="상품 목록" />
                </Field>
              </div>
            )}
            {kind === 'list' && analysis.sizeParam && (
              <Field label={`한 페이지 개수 (요청의 ${analysis.sizeParam.name})`} hint={`전체 페이지 수 = ${analysis.totalKey} ÷ 이 값`}>
                <Input mono value={String(v.pageSize)} onChange={(e) => set('pageSize', Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1))} addClass="md:w-32" />
              </Field>
            )}
            {kind === 'list' && v.detail && (
              <label className="flex items-center gap-2 text-sm">
                <Toggle size="sm" checked={v.linkDetail} onChange={(e) => set('linkDetail', e.target.checked)} aria-label="행을 누르면 상세로" />
                행을 누르면 상세({v.detail.fnName})로 <span className="font-mono">{v.detail.field}</span> 를 넘깁니다 (onSelect)
              </label>
            )}
            {analysis.search.length > 0 && (
              <p className="text-2xs text-gray-500">
                검색 조건 후보 (3-B 입력 · 검색 화면에서 만듭니다):{' '}
                {analysis.search.map((s) => (
                  <span key={s.name} className="mr-2 font-mono">
                    {s.name}→{s.control}
                  </span>
                ))}
              </p>
            )}
          </div>
        )}
      </Section>

      <Section
        step={3}
        tone="violet"
        title="화면 설계표"
        sub={v.columns.length ? `${shown} / ${v.columns.length}개 보임` : undefined}
        aside={
          v.api && kind !== 'none' ? (
            <ToolButton mode="tertiary" onClick={() => set('columns', analyzeScreen(v.api!, stack).columns)}>
              분석대로 되돌리기
            </ToolButton>
          ) : undefined
        }
      >
        {v.columns.length === 0 ? (
          <Notice items={['① 에서 API 를 가져오면 응답 필드가 열로 채워집니다.']} />
        ) : (
          <div className="flex flex-col gap-2">
            {v.columns.map((c, i) => (
              <div key={c.key} className={cn('flex flex-col gap-2 rounded-lg border border-grayBlue-100 p-2.5', c.show ? 'bg-grayBlue-50/40' : 'opacity-60')}>
                {/* 모바일: [켜기 · 필드 · ↑↓] / [라벨 · 역할] 두 줄, md 이상: 한 줄 */}
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 md:grid-cols-[auto_minmax(7rem,0.9fr)_1fr_9rem_auto]">
                  <Toggle size="sm" checked={c.show} onChange={(e) => setCol(c.key, { show: e.target.checked })} aria-label={`${c.key} 보이기`} />
                  <span className="break-all font-mono text-xs text-gray-700">{c.key}</span>
                  <RowActions first={i === 0} last={i === v.columns.length - 1} onMove={(d) => move(c.key, d)} name={c.key} addClass="md:order-last" />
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
