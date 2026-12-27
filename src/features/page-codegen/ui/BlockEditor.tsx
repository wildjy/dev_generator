import { useState } from 'react';
import { ChipGroup, Field, Input, Notice, RowActions, TextArea, Toggle, ToolButton } from '@/shared/ui';
import { blockErrors, blockInfo, BLOCKS, blocksOf, moveBlock, newBlock, newItem } from '../model/blocks';
import type { BlockItem, BlockKind, PageBlock, PageInput, Slot } from '../model/types';

/** 항목 한 줄 (아코디언 · 슬라이드) */
function ItemEditor({ item, name, image, first, last, onChange, onMove, onRemove }: { item: BlockItem; name: string; image?: boolean; first: boolean; last: boolean; onChange: (n: BlockItem) => void; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-gray-200 p-2">
      <div className="flex items-center gap-1.5">
        <Input value={item.title} onChange={(e) => onChange({ ...item, title: e.target.value })} placeholder="제목" aria-label={`${name} 제목`} />
        <RowActions first={first} last={last} onMove={onMove} onRemove={onRemove} name={name} />
      </div>
      <TextArea rows={2} value={item.text} onChange={(e) => onChange({ ...item, text: e.target.value })} placeholder="내용" aria-label={`${name} 내용`} />
      {image && (
        <div className="grid gap-1.5 md:grid-cols-2">
          <Input mono value={item.image} onChange={(e) => onChange({ ...item, image: e.target.value })} placeholder="이미지 주소 (/images/a.png)" aria-label={`${name} 이미지 주소`} />
          <Input mono value={item.href} onChange={(e) => onChange({ ...item, href: e.target.value })} placeholder="누르면 갈 주소 (/products/1)" aria-label={`${name} 이동 주소`} />
        </div>
      )}
    </div>
  );
}

/** 블록 하나 — 접으면 이름만, 펴면 내용 */
function BlockCard({ block: b, open, first, last, onOpen, onChange, onMove, onRemove }: { block: PageBlock; open: boolean; first: boolean; last: boolean; onOpen: () => void; onChange: (n: PageBlock) => void; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  const info = blockInfo(b.kind);
  const errs = blockErrors(b);
  const setItems = (items: BlockItem[]) => onChange({ ...b, items });
  const sum = b.title || b.text.split('\n')[0] || b.items[0]?.title || '';
  return (
    <li data-block={b.kind} className="flex flex-col gap-3 rounded-lg border border-grayBlue-100 bg-white p-2.5">
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-sm font-semi">{info.label}</span>
        <span className="min-w-0 flex-1 truncate text-2xs text-gray-500">{sum}</span>
        <ToolButton mode="tertiary" addClass="shrink-0" aria-expanded={open} aria-label={`${info.label} ${open ? '접기' : '내용 고치기'}`} onClick={onOpen}>
          {open ? '접기' : '고치기'}
        </ToolButton>
        <RowActions first={first} last={last} onMove={onMove} onRemove={onRemove} name={info.label} />
      </div>
      {errs.length > 0 && <Notice tone="warn" items={errs} />}
      {open && (
        <div className="flex flex-col gap-3">
          {info.title && (
            <Field label={info.title === 'required' ? '제목' : '제목 (선택)'}>
              <Input value={b.title} onChange={(e) => onChange({ ...b, title: e.target.value })} aria-label={`${info.label} 제목`} />
            </Field>
          )}
          {info.text && (
            <Field label={`${info.textLabel ?? '내용'}${info.text === 'optional' ? ' (선택)' : ''}`}>
              <TextArea rows={3} value={b.text} onChange={(e) => onChange({ ...b, text: e.target.value })} aria-label={`${info.label} 내용`} />
            </Field>
          )}
          {b.kind === 'notice' && (
            <Field label="색">
              <ChipGroup
                options={[
                  { value: 'info', label: '안내' },
                  { value: 'warn', label: '주의' },
                  { value: 'error', label: '오류' },
                ]}
                value={b.tone}
                onChange={(tone) => onChange({ ...b, tone })}
              />
            </Field>
          )}
          {info.items && (
            <div className="flex flex-col gap-2">
              {b.items.map((x, i) => (
                <ItemEditor
                  key={i}
                  item={x}
                  name={`${info.items!.label} ${i + 1}`}
                  image={info.items!.image}
                  first={i === 0}
                  last={i === b.items.length - 1}
                  onChange={(n) => setItems(b.items.map((y, j) => (j === i ? n : y)))}
                  onMove={(d) => {
                    const next = [...b.items];
                    [next[i], next[i + d]] = [next[i + d], next[i]];
                    setItems(next);
                  }}
                  onRemove={() => setItems(b.items.filter((_, j) => j !== i))}
                />
              ))}
              <ToolButton mode="tertiary" addClass="self-start" onClick={() => setItems([...b.items, newItem()])}>
                {info.items.label} 추가
              </ToolButton>
            </div>
          )}
          {info.on && (
            <label className="flex items-center gap-2 text-sm">
              <Toggle size="sm" checked={b.on} onChange={(e) => onChange({ ...b, on: e.target.checked })} aria-label={info.on} />
              {info.on}
            </label>
          )}
        </div>
      )}
    </li>
  );
}

/** 꾸밈 블록 — 페이지를 고르고, 3단계 화면의 위 · 아래에 넣고 · 옮기고 · 뺀다 */
export function BlockEditor({ value: v, slots, labelOf, bodyOf, onChange }: { value: PageInput; slots: Slot[]; labelOf: (s: Slot) => string; /** 가운데 놓이는 3단계 화면 이름 */ bodyOf: (s: Slot) => string; onChange: (next: PageInput) => void }) {
  const [picked, setPicked] = useState<Slot>(slots[0]);
  const [open, setOpen] = useState<string | null>(null);
  const slot = slots.includes(picked) ? picked : slots[0];
  const all = blocksOf(v, slot);
  const tip = v.tips?.[slot] ?? null;
  const set = (blocks: PageBlock[]) => onChange({ ...v, blocks: { ...v.blocks, [slot]: blocks } });
  const setTip = (t: PageInput['tips']) => onChange({ ...v, tips: { ...v.tips, ...t } });
  const add = (kind: BlockKind, at: PageBlock['at']) => {
    const b = newBlock(kind, at, all);
    set([...all, b]);
    setOpen(b.id);
  };
  const zone = (at: PageBlock['at']) => {
    const list = all.filter((b) => b.at === at);
    return (
      <div className="flex flex-col gap-2" data-zone={at}>
        {list.length > 0 && (
          <ul className="flex flex-col gap-2">
            {list.map((b) => (
              <BlockCard
                key={b.id}
                block={b}
                open={open === b.id}
                first={!moveBlock(all, b.id, -1)}
                last={!moveBlock(all, b.id, 1)}
                onOpen={() => setOpen(open === b.id ? null : b.id)}
                onChange={(n) => set(all.map((x) => (x.id === b.id ? n : x)))}
                onMove={(d) => set(moveBlock(all, b.id, d) ?? all)}
                onRemove={() => set(all.filter((x) => x.id !== b.id))}
              />
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-16 shrink-0 text-2xs text-gray-500">{at === 'top' ? '위에 추가' : '아래에 추가'}</span>
          {BLOCKS.map((b) => (
            <ToolButton key={b.kind} mode="tertiary" title={b.hint} aria-label={`${at === 'top' ? '위' : '아래'}에 ${b.label} 추가`} onClick={() => add(b.kind, at)}>
              + {b.label}
            </ToolButton>
          ))}
        </div>
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-3">
      {slots.length > 1 && <ChipGroup options={slots.map((s) => ({ value: s, label: `${labelOf(s)}${blocksOf(v, s).length ? ` (${blocksOf(v, s).length})` : ''}` }))} value={slot} onChange={setPicked} />}
      <div className="flex flex-col gap-2 rounded-lg border border-grayBlue-100 p-2.5">
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <Toggle size="sm" checked={!!tip} onChange={(e) => setTip({ [slot]: e.target.checked ? { title: '', text: '이 화면을 쓰는 방법을 적어 주세요.' } : null })} aria-label="제목 옆 툴팁" />
          제목 옆 툴팁
          <span className="text-2xs text-gray-500">물음표를 누르면 설명이 뜹니다.</span>
        </label>
        {tip && (
          <div className="grid gap-1.5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <Input value={tip.title} onChange={(e) => setTip({ [slot]: { ...tip, title: e.target.value } })} placeholder="제목 (선택)" aria-label="툴팁 제목" />
            <Input value={tip.text} onChange={(e) => setTip({ [slot]: { ...tip, text: e.target.value } })} placeholder="설명" aria-label="툴팁 설명" />
          </div>
        )}
      </div>
      {zone('top')}
      <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 px-3 py-4 text-center text-xs text-gray-500">
        3단계 화면 <code className="break-all font-mono font-semi">{bodyOf(slot)}</code>
      </div>
      {zone('bottom')}
    </div>
  );
}
