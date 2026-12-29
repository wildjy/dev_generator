/** 꾸밈 블록의 내용 입력칸 — 4단계 페이지 조립 · 모듈 조립이 같이 쓴다 */
import { ChipGroup, Field, Input, RowActions, TextArea, Toggle, ToolButton } from '@/shared/ui';
import type { BlockItem, PageBlock } from '../model/block.types';
import { blockInfo, newBlockItem } from '../model/blocks';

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

export function BlockFields({ block: b, onChange }: { block: PageBlock; onChange: (n: PageBlock) => void }) {
  const info = blockInfo(b.kind);
  const setItems = (items: BlockItem[]) => onChange({ ...b, items });
  return (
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
      {info.image && (
        <Field label="이미지 주소 (비우면 글만)">
          <Input mono value={b.items[0]?.image ?? ''} onChange={(e) => setItems([{ ...(b.items[0] ?? newBlockItem()), image: e.target.value }])} placeholder="/images/a.png" aria-label={`${info.label} 이미지 주소`} />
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
          <ToolButton mode="tertiary" addClass="self-start" onClick={() => setItems([...b.items, newBlockItem()])}>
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
  );
}
