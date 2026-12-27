import { useEffect, useRef, useState } from 'react';
import { analyzeScreen, type ApiInput, apiItemKey, loadApiStack, savedScreen, screenComponent, screenInputOf } from '@/entities/api';
import { COMPONENT_ID, menuHref, STORAGE_KEY, workspaceKeys } from '@/shared/config/storage';
import { loadRaw, onSaved, remove, save } from '@/shared/lib/io';
import { stripOrigin } from '@/shared/lib/url';
import { ApiSelect, ChipGroup, Field, IconLabel, Input, MethodPill, Notice, Section, ToolButton, ToolLink } from '@/shared/ui';
import { makePages } from '../lib/generate';
import { linkState, slotReason } from '../lib/plan';
import { pageFromAny, pageFromMain, putScreen } from '../model/defaults';
import { type PageInput, type PageSettings, type Slot, SLOTS } from '../model/types';

const apiPath = (a: ApiInput) => stripOrigin(a.url.replace(/^[A-Z]+\s+/, ''));
const SLOT_INFO: Record<Slot, { label: string; hint: string }> = {
  main: { label: '첫 화면', hint: '목록, 또는 대시보드 요약. 고르면 이어질 상세 · 등록을 찾아 채웁니다' },
  detail: { label: '상세', hint: '목록의 행을 누르면 열리는 화면 (경로 값 하나)' },
  form: { label: '등록', hint: '입력 화면 — 목록의 "등록" 버튼으로 엽니다' },
};
/** 그 자리에 고를 만한 API */
const fits = (slot: Slot, a: ApiInput) => {
  const kind = analyzeScreen(a).kind;
  return slot === 'form' ? kind === 'form' : kind === 'detail' || (slot === 'main' && kind === 'list');
};

/** 3단계에서 다듬은 화면을 따라간다 — 화면은 여기서 고치지 않으므로 늘 그 값으로 (예시처럼 쌓기 목록에 없는 API 는 그대로) */
function freshen(v: PageInput, stack: ApiInput[]): PageInput {
  const next = { ...v };
  for (const s of SLOTS) {
    const api = v[s]?.api;
    const fresh = api && stack.find((a) => apiItemKey(a) === apiItemKey(api));
    if (fresh) next[s] = screenInputOf(fresh, stack);
  }
  return JSON.stringify(next) === JSON.stringify(v) ? v : next;
}

/** 페이지 조립 입력 — ① 화면 고르기 ② 주소 · 제목 ③ 연결 */
export function PageInputForm({ value: v, onChange }: { value: PageInput; onChange: (next: PageInput) => void; settings: PageSettings }) {
  const [stack, setStack] = useState<ApiInput[]>(loadApiStack);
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
    /** 다른 단계에서 들고 온 API — 이미 묶음에 있으면 그대로, 없으면 그 API 로 새 묶음 */
    const take = () => {
      const key = loadRaw<string>(STORAGE_KEY.page.pick, '');
      if (!key) return;
      remove(STORAGE_KEY.page.pick);
      const list = loadApiStack();
      const api = list.find((a) => apiItemKey(a) === key);
      const { v: cur, onChange: change } = latest.current;
      const next = api && !SLOTS.some((s) => cur[s]?.api && apiItemKey(cur[s].api) === key) ? pageFromAny(api, list) : null;
      if (!next) return refresh();
      setStack(list);
      change(next);
    };
    if (loadRaw<string>(STORAGE_KEY.page.pick, '')) take();
    else refresh();
    const keys = workspaceKeys(COMPONENT_ID);
    const offs = [onSaved(STORAGE_KEY.page.pick, take), ...[STORAGE_KEY.apiQuery.stack, keys.input, keys.drafts].map((k) => onSaved(k, refresh))];
    return () => offs.forEach((off) => off());
  }, []);

  const pick = (slot: Slot, i: string) => {
    const api = stack[Number(i)];
    if (api) onChange(slot === 'main' ? { ...pageFromMain(api, stack), afterSave: v.afterSave } : putScreen(v, slot, screenInputOf(api, stack)));
  };
  const used = SLOTS.filter((s) => v[s]?.api);
  const pages = makePages(v);
  const link = linkState(v);

  return (
    <>
      <Section step={1} title="화면 고르기" desc="3단계 화면을 골라 페이지 한 묶음으로 만듭니다. 있는 것만 골라도 됩니다.">
        {!stack.length && !used.length && <Notice items={['쌓인 API 가 없습니다. 1단계에서 API 를 출력해 쌓거나 위 "예시" 를 불러오세요.']} />}
        <div className="flex flex-col gap-4">
          {SLOTS.map((slot) => {
            const screen = v[slot];
            const why = screen ? slotReason(slot, screen) : null;
            const options = stack.flatMap((a, i) => (fits(slot, a) ? [{ value: String(i), method: a.method, path: apiPath(a) }] : []));
            const at = screen?.api ? stack.findIndex((a) => apiItemKey(a) === apiItemKey(screen.api!)) : -1;
            return (
              <Field key={slot} label={SLOT_INFO[slot].label} hint={SLOT_INFO[slot].hint}>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-start gap-2">
                    <ApiSelect value={at >= 0 ? String(at) : ''} placeholder={screen?.api && at < 0 ? apiPath(screen.api) : options.length ? `${SLOT_INFO[slot].label} API 선택` : '고를 API 가 없습니다'} options={options} onChange={(i) => pick(slot, i)} addClass="min-w-0 flex-1" />
                    <ToolButton addClass="h-10 shrink-0 whitespace-nowrap md:h-10 lg:h-10" disabled={!screen} onClick={() => onChange(putScreen(v, slot, null))} aria-label={`${SLOT_INFO[slot].label} 빼기`}>
                      빼기
                    </ToolButton>
                  </div>
                  {screen?.api && (
                    <div className="flex flex-wrap items-center gap-2 text-2xs text-gray-600">
                      <MethodPill method={screen.api.method} />
                      <code className="break-all font-mono font-semi">{screenComponent(screen)}</code>
                      <span>{savedScreen(screen.api) ? '3단계에서 다듬은 화면' : at >= 0 ? '3단계 기본 모양 (아직 다듬지 않음)' : '예시 화면'}</span>
                      {at >= 0 && (
                        <ToolLink href={menuHref(COMPONENT_ID)} onClick={() => save(STORAGE_KEY.component.pick, apiItemKey(screen.api!))}>
                          <IconLabel icon="arrow" size="sm">3단계에서 고치기</IconLabel>
                        </ToolLink>
                      )}
                    </div>
                  )}
                  {why && <Notice tone="warn" items={[why]} />}
                </div>
              </Field>
            );
          })}
        </div>
      </Section>

      <Section step={2} title="주소 · 제목" desc="첫 화면 주소만 정하면 상세 · 등록 주소가 따라옵니다.">
        <div className="flex flex-col gap-4">
          <Field label="주소" hint="영문 · 숫자 · - · _ (예: /products · /admin/orders)">
            <Input mono value={v.base} onChange={(e) => onChange({ ...v, base: e.target.value })} placeholder="/products" aria-label="페이지 주소" />
          </Field>
          {used.map((slot) => (
            <Field key={slot} label={`${SLOT_INFO[slot].label} 제목`} hint={slotReason(slot, v[slot]!) ? undefined : pages.find((p) => p.slot === slot)?.url}>
              <Input value={v.titles[slot]} onChange={(e) => onChange({ ...v, titles: { ...v.titles, [slot]: e.target.value } })} aria-label={`${SLOT_INFO[slot].label} 제목`} />
            </Field>
          ))}
        </div>
      </Section>

      {v.main && (v.detail || v.form) && (
        <Section step={3} title="연결" desc="페이지끼리 오가는 길입니다.">
          <div className="flex flex-col gap-4">
            {v.detail && <Notice tone={link.on ? 'info' : 'warn'} items={[link.on ? `목록의 행을 누르면 상세로 갑니다 (${v.main.detail!.field} 값을 주소에 넣음). 상세에는 "목록으로" 버튼이 생깁니다.` : `목록 → 상세가 이어지지 않습니다: ${link.why}`]} />}
            {v.form && (
              <Field label="등록한 뒤">
                <ChipGroup
                  options={[
                    { value: 'list', label: '목록으로 이동' },
                    { value: 'stay', label: '등록 화면에 그대로' },
                  ]}
                  value={v.afterSave}
                  onChange={(afterSave) => onChange({ ...v, afterSave })}
                />
              </Field>
            )}
          </div>
        </Section>
      )}
    </>
  );
}
