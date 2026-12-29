/** 내 모듈 — 만든 조합 모듈에 이름을 붙여 이 브라우저에 저장하고 다른 사이트에서도 놓는다 */
import type { ApiInput } from '@/entities/api';
import { STORAGE_KEY } from '@/shared/config/storage';
import { loadRaw, save } from '@/shared/lib/io';
import { uid } from './defaults';
import { cloneItem, unlinked } from './edit';
import type { PaletteEntry } from './modules';
import type { ModuleItem } from './types';

interface Mine {
  id: string;
  name: string;
  item: ModuleItem;
  apis: Record<string, ApiInput>;
}
const read = () => loadRaw<Mine[]>(STORAGE_KEY.module.mine, []);

/** 저장 — 이름이 같으면 바꿔 쓴다 */
export function saveMine(name: string, item: ModuleItem, all: Record<string, ApiInput>): void {
  const apis = Object.fromEntries(Object.values(item.apis).flatMap((k) => (all[k] ? [[k, all[k]]] : [])));
  const rest = read().filter((m) => m.name !== name);
  save(STORAGE_KEY.module.mine, [...rest, { id: uid('m'), name, item: unlinked(item), apis }]);
}
export const removeMine = (key: string): void => save(STORAGE_KEY.module.mine, read().filter((m) => `mine-${m.id}` !== key));

/** 모듈 목록에 보일 것 */
export const minePalette = (): PaletteEntry[] =>
  read().map((m) => ({ key: `mine-${m.id}`, label: m.name, hint: '내 모듈', group: '조합', size: { w: m.item.at.w, h: m.item.at.h }, make: () => cloneItem(m.item), apis: m.apis }));
