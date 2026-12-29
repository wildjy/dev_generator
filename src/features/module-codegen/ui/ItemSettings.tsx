import { BlockFields } from '@/entities/api';
import { mapAreas, patchPage } from '../model/edit';
import type { ModuleInput, ModuleItem, SitePage } from '../model/types';

/** 고른 모듈의 설정 — API 를 고르면 사이트의 apis 도 바뀌므로 입력 전체를 돌려준다 */
export function ItemSettings({ item: m, value: v, page, onChange }: { item: ModuleItem; value: ModuleInput; page: SitePage; onChange: (n: ModuleInput) => void }) {
  const set = (n: Partial<ModuleItem>) => onChange(patchPage(v, page.id, { areas: mapAreas(page, (i) => (i.id === m.id ? { ...i, ...n } : i)) }));
  if (m.block) return <BlockFields block={m.block} onChange={(block) => set({ block })} />;
  return null;
}
