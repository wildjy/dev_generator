import { useEffect, useRef, useState } from 'react';
import { analyzeScreen, type ApiInput, apiItemKey, type ComponentInput, hasSearchFields, ListControls, loadApiStack, saveScreen, screenComponent, screenInputOf } from '@/entities/api';
import { COMPONENT_ID, PAGE_ID, STORAGE_KEY, workspaceKeys } from '@/shared/config/storage';
import { readDraft, stashDraft } from '@/shared/lib/drafts';
import { loadRaw, onSaved, remove } from '@/shared/lib/io';
import { Field, Input, Notice, Section, Toggle } from '@/shared/ui';
import { makePages } from '../lib/generate';
import { asPopup, linkTo, sameApi, slotReason } from '../lib/plan';
import { pageFromAny, pageFromMain, putScreen } from '../model/defaults';
import { type PageInput, type PageSettings, PAGE_SLOTS, type Slot, SLOTS } from '../model/types';
import { BlockEditor } from './BlockEditor';
import { LinkSection } from './LinkSection';
import { SlotPicker } from './SlotPicker';
import { SLOT_INFO } from './slotInfo';

const DRAFTS = workspaceKeys(PAGE_ID).drafts;
/** 묶음을 대표하는 API — 첫 화면, 없으면 있는 것 */
const keyOf = (v: PageInput) => {
  const api = SLOTS.map((s) => v[s]?.api).find(Boolean);
  return api ? apiItemKey(api) : null;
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

/** 페이지 조립 입력 — ① 화면 고르기 ② 주소 · 제목 ③ 연결 ④ 목록 기능 ⑤ 꾸밈 블록 */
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
      // 하던 묶음(적은 블록 포함)은 보관하고, 전에 만든 묶음이 있으면 되살린다
      const old = keyOf(cur);
      if (old) stashDraft(DRAFTS, old, cur);
      const kept = readDraft<PageInput>(DRAFTS, keyOf(next)!);
      change(kept ? freshen(kept, list) : next);
    };
    if (loadRaw<string>(STORAGE_KEY.page.pick, '')) take();
    else refresh();
    const keys = workspaceKeys(COMPONENT_ID);
    const offs = [onSaved(STORAGE_KEY.page.pick, take), ...[STORAGE_KEY.apiQuery.stack, keys.input, keys.drafts].map((k) => onSaved(k, refresh))];
    return () => offs.forEach((off) => off());
  }, []);

  const inStack = (api: ApiInput) => stack.some((a) => sameApi(a, api));
  /** 화면을 고친다 — 쌓인 API 면 3단계 입력에도 저장한다 (예시는 이 페이지에만). 저장이 먼저, 그 알림보다 나중에 이 값으로 */
  const putFixed = (slot: Slot, screen: ComponentInput, base: PageInput = v) => {
    if (inStack(screen.api!)) saveScreen(screen);
    onChange({ ...base, [slot]: screen });
  };
  const pick = (slot: Slot, i: string) => {
    const api = stack[Number(i)];
    if (!api) return;
    if (slot === 'main') return onChange({ ...v, ...pageFromMain(api, stack), afterSave: v.afterSave, afterEdit: v.afterEdit, detailAs: v.detailAs, lazyDetail: v.lazyDetail, withScreens: v.withScreens });
    const next = putScreen(v, slot, screenInputOf(api, stack));
    // 목록의 행이 다른 상세로 이어져 있으면 고른 상세로 잇는다
    const to = slot === 'detail' ? api : slot === 'edit' && !v.detail ? next.edit?.source : null;
    const main = to && v.main?.api ? linkTo(v.main, to) : null;
    if (main && main !== v.main) putFixed('main', main, next);
    else onChange(next);
  };
  const used = PAGE_SLOTS.filter((s) => v[s]?.api);
  const pages = makePages(v);
  const canSearch = !!v.main?.api && hasSearchFields(v.main.api, v.main.form, [v.main.tabs?.param, v.main.sort?.param]);

  return (
    <>
      <Section step={1} title="화면 고르기" desc="3단계 화면을 골라 페이지 한 묶음으로 만듭니다. 있는 것만 골라도 됩니다.">
        {!stack.length && !used.length && <Notice items={['쌓인 API 가 없습니다. 1단계에서 API 를 출력해 쌓거나 위 "예시" 를 불러오세요.']} />}
        <div className="flex flex-col gap-4">
          {SLOTS.map((slot) => (
            <SlotPicker key={slot} slot={slot} value={v} stack={stack} onPick={(i) => pick(slot, i)} onRemove={() => onChange(putScreen(v, slot, null))} onFix={(screen) => putFixed(slot, screen)} />
          ))}
        </div>
      </Section>

      <Section step={2} title="주소 · 제목" desc="첫 화면 주소만 정하면 상세 · 등록 · 수정 주소가 따라옵니다.">
        <div className="flex flex-col gap-4">
          <Field label="주소" hint="영문 · 숫자 · - · _ (예: /products · /admin/orders)">
            <Input mono value={v.base} onChange={(e) => onChange({ ...v, base: e.target.value })} placeholder="/products" aria-label="페이지 주소" />
          </Field>
          {used.map((slot) => (
            <Field key={slot} label={`${SLOT_INFO[slot].label} 제목`} hint={slotReason(slot, v[slot]!) ? undefined : (pages.find((p) => p.slot === slot)?.url ?? '레이어 팝업 — 주소가 없습니다')}>
              <Input value={v.titles[slot] ?? ''} onChange={(e) => onChange({ ...v, titles: { ...v.titles, [slot]: e.target.value } })} aria-label={`${SLOT_INFO[slot].label} 제목`} />
            </Field>
          ))}
        </div>
      </Section>

      {used.length > 0 && <LinkSection value={v} onChange={onChange} onLink={(main) => putFixed('main', main)} onDetail={(detail) => putFixed('detail', detail)} />}

      {v.main?.api && analyzeScreen(v.main.api).kind === 'list' && (
        <Section step={4} title="목록 기능" desc="첫 화면 목록에 기능을 넣고 뺍니다. 이 API 가 지원하지 않는 것은 켤 수 없습니다.">
          <div className="flex flex-col gap-3">
            <Notice items={[inStack(v.main.api) ? '여기서 바꾸면 3단계 UI 컴포넌트의 이 화면에도 저장됩니다.' : '쌓인 API 가 아닌 화면(예시)이라 이 페이지에만 적용됩니다.']} />
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <Toggle size="sm" checked={v.main.withSearch && canSearch} disabled={!canSearch} onChange={(e) => putFixed('main', { ...v.main!, withSearch: e.target.checked })} aria-label="검색 조건" />
              검색 조건
              <span className="text-2xs text-gray-500">{canSearch ? '목록 위에 2단계 검색 입력칸을 둡니다.' : '탭 · 정렬 · 페이지 말고 받을 조건이 없습니다.'}</span>
            </label>
            <ListControls value={v.main} api={v.main.api} stack={stack} onChange={(main) => putFixed('main', main)} />
          </div>
        </Section>
      )}

      {used.length > 0 && (
        <Section step={5} title="꾸밈 블록" desc="API 없이 적은 내용만으로 그리는 부품입니다. 화면의 위 · 아래에 넣고 순서를 바꿉니다.">
          <div className="flex flex-col gap-3">
            <Notice items={['UI 키트와 상관없이 sharedUI 공통 컴포넌트를 가져와 만듭니다 (⚙ 설정의 sharedUI 경로).']} />
            <BlockEditor value={v} slots={used} labelOf={(s) => `${SLOT_INFO[s].label}${s === 'detail' && asPopup(v) ? ' 팝업' : ''}`} bodyOf={(s) => screenComponent(v[s]!)} onChange={onChange} />
          </div>
        </Section>
      )}
    </>
  );
}
