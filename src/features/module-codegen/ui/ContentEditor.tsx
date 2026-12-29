import { ChipGroup, Field, Input, RowActions, TextArea, ToolButton } from '@/shared/ui';
import { moved, replaced, without } from '../model/edit';
import { newContent } from '../model/modules';
import type { ContentItem, ModuleId, SitePage } from '../model/types';
import { PageSelect } from './FrameSection';

/** 모듈마다 쓰는 칸 */
const SPOTS: Partial<Record<ModuleId, { name: string; keys: (keyof ContentItem)[]; tag?: string; /** 하나만 쓴다 */ one?: boolean }>> = {
  hero: { name: '슬라이드', keys: ['tag', 'title', 'text', 'image', 'imageMobile', 'button', 'page'], tag: '작은 글 (선택)' },
  faq: { name: '질문', keys: ['tag', 'title', 'text'], tag: '분류 (선택)' },
  popup: { name: '공지', keys: ['title', 'text', 'image', 'button', 'page'] },
  alert: { name: '알림', keys: ['title', 'text'], one: true },
  confirm: { name: '물어볼 말', keys: ['title', 'text'], one: true },
};

/** 직접 적는 내용 — 슬라이드 · 질문 · 공지 */
export function ContentEditor({ def, list, pages, onChange }: { def: ModuleId; list: ContentItem[]; pages: SitePage[]; onChange: (n: ContentItem[]) => void }) {
  const s = SPOTS[def];
  if (!s) return null;
  const has = (k: keyof ContentItem) => s.keys.includes(k);
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm">{s.name}</span>
      {list.map((x, i) => {
        const set = (n: Partial<ContentItem>) => onChange(replaced(list, i, { ...x, ...n }));
        const name = `${s.name} ${i + 1}`;
        return (
          <div key={i} className="flex flex-col gap-1.5 rounded-lg border border-gray-200 p-2">
            <div className="flex items-center gap-1.5">
              <Input value={x.title} onChange={(e) => set({ title: e.target.value })} placeholder="제목" aria-label={`${name} 제목`} />
              {!s.one && <RowActions first={i === 0} last={i === list.length - 1} onMove={(d) => onChange(moved(list, i, d))} onRemove={() => onChange(without(list, i))} name={name} />}
            </div>
            {has('tag') && <Input value={x.tag} onChange={(e) => set({ tag: e.target.value })} placeholder={s.tag} aria-label={`${name} ${s.tag}`} />}
            <TextArea rows={2} value={x.text} onChange={(e) => set({ text: e.target.value })} placeholder="내용" aria-label={`${name} 내용`} />
            {has('image') && <Input mono value={x.image} onChange={(e) => set({ image: e.target.value })} placeholder="이미지 주소 (/images/a.png)" aria-label={`${name} 이미지 주소`} />}
            {has('imageMobile') && x.image && <Input mono value={x.imageMobile} onChange={(e) => set({ imageMobile: e.target.value })} placeholder="모바일 이미지 (비우면 위와 같게)" aria-label={`${name} 모바일 이미지`} />}
            {has('page') && <PageSelect pages={pages} value={x.page} placeholder="누르면 갈 페이지 (선택)" label={`${name} 갈 페이지`} onChange={(page) => set({ page })} />}
            {has('button') && x.page && <Input value={x.button} onChange={(e) => set({ button: e.target.value })} placeholder="버튼 글자 (비우면 자세히 보기)" aria-label={`${name} 버튼 글자`} />}
          </div>
        );
      })}
      {!(s.one && list.length) && (
        <ToolButton mode="tertiary" addClass="self-start" onClick={() => onChange([...list, newContent()])}>
          {s.name} 추가
        </ToolButton>
      )}
    </div>
  );
}

/** 고르는 옵션 한 줄 */
export function Choice({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <ChipGroup options={options.map(([v, l]) => ({ value: v, label: l }))} value={value} onChange={onChange} />
    </Field>
  );
}
