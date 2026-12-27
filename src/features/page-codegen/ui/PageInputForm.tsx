import { useEffect, useRef, useState } from 'react';
import { analyzeScreen, type ApiInput, apiItemKey, type ComponentInput, hasSearchFields, ListControls, loadApiStack, savedScreen, saveScreen, screenComponent, screenInputOf } from '@/entities/api';
import { COMPONENT_ID, menuHref, PAGE_ID, STORAGE_KEY, workspaceKeys } from '@/shared/config/storage';
import { readDraft, stashDraft } from '@/shared/lib/drafts';
import { loadRaw, onSaved, remove, save } from '@/shared/lib/io';
import { stripOrigin } from '@/shared/lib/url';
import { ApiSelect, ChipGroup, Field, IconLabel, Input, MethodPill, Notice, Section, Toggle, ToolButton, ToolLink } from '@/shared/ui';
import { makePages } from '../lib/generate';
import { asPopup, candidates, linkState, linkTo, sameApi, slotFix, slotReason } from '../lib/plan';
import { pageFromAny, pageFromMain, putScreen } from '../model/defaults';
import { type PageInput, type PageSettings, type Slot, SLOTS } from '../model/types';
import { BlockEditor } from './BlockEditor';

const apiPath = (a: ApiInput) => stripOrigin(a.url.replace(/^[A-Z]+\s+/, ''));
const SLOT_INFO: Record<Slot, { label: string; hint: string }> = {
  main: { label: '첫 화면', hint: '목록, 또는 대시보드 요약. 고르면 이어질 상세 · 등록을 찾아 채웁니다' },
  detail: { label: '상세', hint: '목록의 행을 누르면 열리는 화면 (경로 값 하나)' },
  form: { label: '등록', hint: '입력 화면 — 목록의 "등록" 버튼으로 엽니다' },
};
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
    if (slot === 'main') return onChange({ ...v, ...pageFromMain(api, stack), afterSave: v.afterSave, detailAs: v.detailAs, withScreens: v.withScreens });
    const next = putScreen(v, slot, screenInputOf(api, stack));
    // 목록의 행이 다른 상세로 이어져 있으면 고른 상세로 잇는다
    const main = slot === 'detail' && v.main?.api ? linkTo(v.main, api) : null;
    if (main && main !== v.main) putFixed('main', main, next);
    else onChange(next);
  };
  const used = SLOTS.filter((s) => v[s]?.api);
  const pages = makePages(v);
  const link = linkState(v);
  const relinked = v.main?.api && v.detail?.api ? linkTo(v.main, v.detail.api) : null;
  const canSearch = !!v.main?.api && hasSearchFields(v.main.api, v.main.form, [v.main.tabs?.param, v.main.sort?.param]);

  return (
    <>
      <Section step={1} title="화면 고르기" desc="3단계 화면을 골라 페이지 한 묶음으로 만듭니다. 있는 것만 골라도 됩니다.">
        {!stack.length && !used.length && <Notice items={['쌓인 API 가 없습니다. 1단계에서 API 를 출력해 쌓거나 위 "예시" 를 불러오세요.']} />}
        <div className="flex flex-col gap-4">
          {SLOTS.map((slot) => {
            const screen = v[slot];
            const why = screen ? slotReason(slot, screen) : null;
            const fix = screen ? slotFix(slot, screen) : null;
            const list = candidates(slot, v.main, stack, (a) => screenInputOf(a, stack));
            const options = list.map((c) => ({ value: String(stack.indexOf(c.api)), method: c.api.method, path: apiPath(c.api), desc: c.note, disabled: c.disabled, marks: c.best ? [{ text: '추천', tone: 'ok' as const }] : undefined }));
            const at = screen?.api ? stack.findIndex((a) => apiItemKey(a) === apiItemKey(screen.api!)) : -1;
            const usable = options.filter((o) => !o.disabled).length;
            const label = SLOT_INFO[slot].label;
            const empty = !stack.length ? '쌓인 API 가 없습니다' : options.length ? `놓을 수 있는 ${label} API 가 없습니다` : `${label} API 가 없습니다`;
            return (
              <Field key={slot} label={SLOT_INFO[slot].label} hint={SLOT_INFO[slot].hint}>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-start gap-2">
                    <ApiSelect value={at >= 0 ? String(at) : ''} placeholder={screen?.api && at < 0 ? apiPath(screen.api) : usable ? `${label} API 선택` : empty} options={options} disabled={!usable} onChange={(i) => pick(slot, i)} addClass="min-w-0 flex-1" />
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
                  {!screen && !usable && options.length > 0 && <Notice items={options.map((o) => `${o.path} — ${o.desc}`)} />}
                  {why && <Notice tone="warn" items={[why]} />}
                  {screen && fix && (
                    <ToolButton addClass="self-start" onClick={() => putFixed(slot, fix.screen)}>
                      {fix.label}
                    </ToolButton>
                  )}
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
            <Field key={slot} label={`${SLOT_INFO[slot].label} 제목`} hint={slotReason(slot, v[slot]!) ? undefined : (pages.find((p) => p.slot === slot)?.url ?? '레이어 팝업 — 주소가 없습니다')}>
              <Input value={v.titles[slot]} onChange={(e) => onChange({ ...v, titles: { ...v.titles, [slot]: e.target.value } })} aria-label={`${SLOT_INFO[slot].label} 제목`} />
            </Field>
          ))}
        </div>
      </Section>

      {used.length > 0 && (
        <Section step={3} title="연결" desc="페이지끼리 오가는 길과 함께 출력할 것입니다.">
          <div className="flex flex-col gap-4">
            {v.main && v.detail && (
              <Field label="행을 누르면">
                <div className="flex flex-col gap-1.5">
                  <ChipGroup
                    options={[
                      { value: 'page', label: '상세 페이지로 이동' },
                      { value: 'popup', label: '레이어 팝업으로 열기', disabled: !link.on },
                    ]}
                    value={asPopup(v) ? 'popup' : 'page'}
                    onChange={(detailAs) => onChange({ ...v, detailAs })}
                  />
                  <Notice
                    tone={link.on ? 'info' : 'warn'}
                    items={
                      !link.on
                        ? [`목록 → 상세가 이어지지 않습니다: ${link.why}`]
                        : asPopup(v)
                          ? [`목록 위에 sharedUI LayerPopup 으로 상세를 엽니다 (${v.main.detail!.field} 값을 넘김). 상세 페이지는 만들지 않습니다.`, '주소가 바뀌지 않아 새로 고침하면 닫히고, 상세 주소를 공유할 수 없습니다.']
                          : [`상세로 갑니다 (${v.main.detail!.field} 값을 주소에 넣음). 상세에는 "목록으로" 버튼이 생깁니다.`]
                    }
                  />
                  {relinked && !link.on && (
                    <ToolButton addClass="self-start" onClick={() => putFixed('main', relinked)}>
                      행을 이 상세로 잇기
                    </ToolButton>
                  )}
                </div>
              </Field>
            )}
            {v.main && v.form && (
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
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <Toggle size="sm" checked={!!v.withScreens} onChange={(e) => onChange({ ...v, withScreens: e.target.checked })} aria-label="3단계 화면 코드도 함께 출력" />
              3단계 화면 코드도 함께 출력
              <span className="text-2xs text-gray-500">표 · 카드 모양과 경로는 3단계 설정을 따릅니다. 1 · 2단계 코드는 그 단계에서 출력합니다.</span>
            </label>
          </div>
        </Section>
      )}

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
