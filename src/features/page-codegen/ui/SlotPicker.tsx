import { type ApiInput, apiItemKey, type ComponentInput, savedScreen, screenComponent, screenInputOf } from '@/entities/api';
import { COMPONENT_ID, menuHref, STORAGE_KEY } from '@/shared/config/storage';
import { save } from '@/shared/lib/io';
import { stripOrigin } from '@/shared/lib/url';
import { ApiSelect, Field, IconLabel, MethodPill, Notice, ToolButton, ToolLink } from '@/shared/ui';
import { candidates, pairReason, slotFix, slotReason } from '../lib/plan';
import type { PageInput, Slot } from '../model/types';
import { SLOT_INFO } from './slotInfo';

const apiPath = (a: ApiInput) => stripOrigin(a.url.replace(/^[A-Z]+\s+/, ''));

/** 자리 하나에 놓을 화면 고르기 — 추천 · 고를 수 없는 이유 · 설정 하나로 풀리는 것은 버튼으로 */
export function SlotPicker({ slot, value: v, stack, onPick, onRemove, onFix }: { slot: Slot; value: PageInput; stack: ApiInput[]; onPick: (i: string) => void; onRemove: () => void; onFix: (screen: ComponentInput) => void }) {
  const screen = v[slot];
  const why = screen ? (slotReason(slot, screen) ?? pairReason(slot, v)) : null;
  const fix = screen ? slotFix(slot, screen) : null;
  const list = candidates(slot, v, stack, (a) => screenInputOf(a, stack));
  const options = list.map((c) => ({ value: String(stack.indexOf(c.api)), method: c.api.method, path: apiPath(c.api), desc: c.note, disabled: c.disabled, marks: c.best ? [{ text: '추천', tone: 'ok' as const }] : undefined }));
  const at = screen?.api ? stack.findIndex((a) => apiItemKey(a) === apiItemKey(screen.api!)) : -1;
  const usable = options.filter((o) => !o.disabled).length;
  const label = SLOT_INFO[slot].label;
  const empty = !stack.length ? '쌓인 API 가 없습니다' : options.length ? `놓을 수 있는 ${label} API 가 없습니다` : `${label} API 가 없습니다`;
  return (
    <Field label={label} hint={SLOT_INFO[slot].hint}>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-start gap-2">
          <ApiSelect value={at >= 0 ? String(at) : ''} placeholder={screen?.api && at < 0 ? apiPath(screen.api) : usable ? `${label} API 선택` : empty} options={options} disabled={!usable} onChange={onPick} addClass="min-w-0 flex-1" />
          <ToolButton addClass="h-10 shrink-0 whitespace-nowrap md:h-10 lg:h-10" disabled={!screen} onClick={onRemove} aria-label={`${label} 빼기`}>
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
          <ToolButton addClass="self-start" onClick={() => onFix(fix.screen)}>
            {fix.label}
          </ToolButton>
        )}
      </div>
    </Field>
  );
}
