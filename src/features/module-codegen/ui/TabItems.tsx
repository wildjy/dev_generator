import { useState } from 'react';
import { Input, Notice, RowActions, SelectBox, ToolButton } from '@/shared/ui';
import type { ApiInput } from '@/entities/api';
import { apiChoices } from '../lib/choices';
import { withBest } from '../lib/recommend';
import { itemErrors, itemName, NOT_IN_TABS } from '../lib/validate';
import { moved, replaced, without } from '../model/edit';
import { minePalette } from '../model/mine';
import { newTab, PALETTE } from '../model/modules';
import type { ModuleInput, ModuleItem, SitePage } from '../model/types';
import { ItemSettings } from './ItemSettings';

const CHOICES = PALETTE.filter((p) => !NOT_IN_TABS.includes(p.make().def));

/** 내용 탭 — 탭마다 넣을 모듈. 안의 모듈도 같은 설정 화면으로 고친다 */
export function TabItems({ item: m, value: v, page, onTabs, onChange }: { item: ModuleItem; value: ModuleInput; page: SitePage; onTabs: (tabs: NonNullable<ModuleItem['tabs']>, apis?: ApiInput[]) => void; onChange: (n: ModuleInput) => void }) {
  const tabs = m.tabs ?? [];
  const [open, setOpen] = useState('');
  const entries = [...CHOICES, ...minePalette()];
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm">탭</span>
      {tabs.map((t, i) => {
        const set = (n: Partial<typeof t>) => onTabs(replaced(tabs, i, { ...t, ...n }));
        return (
          <div key={t.id} className="flex min-w-0 flex-col gap-2 rounded-lg border border-gray-200 p-2">
            <div className="flex items-center gap-1.5">
              <Input value={t.label} onChange={(e) => set({ label: e.target.value })} placeholder="탭 이름" aria-label={`${i + 1}번째 탭 이름`} />
              <RowActions first={i === 0} last={i === tabs.length - 1} name={`탭 ${i + 1}`} onMove={(d) => onTabs(moved(tabs, i, d))} onRemove={() => onTabs(without(tabs, i))} />
            </div>
            {t.items.map((x, k) => (
              <div key={x.id} className="flex min-w-0 flex-col gap-2 rounded-lg bg-gray-50 p-2">
                <div className="flex items-center justify-between gap-1.5">
                  <ToolButton mode="tertiary" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? '' : x.id)}>
                    {itemName(x)} {open === x.id ? '접기' : '설정'}
                  </ToolButton>
                  <RowActions first={k === 0} last={k === t.items.length - 1} name={itemName(x)} onMove={(d) => set({ items: moved(t.items, k, d) })} onRemove={() => set({ items: without(t.items, k) })} />
                </div>
                {itemErrors(x, v, page).length > 0 && <Notice tone="warn" items={itemErrors(x, v, page)} />}
                {open === x.id && <ItemSettings item={x} value={v} page={page} onChange={onChange} />}
              </div>
            ))}
            <SelectBox
              name={`탭 ${i + 1} 에 모듈 넣기`}
              value=""
              options={[{ value: '', label: '모듈 넣기' }, ...entries.map((p) => ({ value: p.key, label: p.label }))]}
              onChange={(k) => {
                const entry = entries.find((p) => p.key === k);
                if (!entry) return;
                const { item, apis } = withBest(v, page, entry.make(), apiChoices(v.apis));
                onTabs(replaced(tabs, i, { ...t, items: [...t.items, item] }), Object.values({ ...entry.apis, ...apis }));
                setOpen(item.id);
              }}
            />
          </div>
        );
      })}
      <ToolButton mode="tertiary" addClass="self-start" onClick={() => onTabs([...tabs, newTab(`탭 ${tabs.length + 1}`)])}>
        탭 추가
      </ToolButton>
    </div>
  );
}
