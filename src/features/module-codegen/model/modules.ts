/** 모듈 목록 — 이름 · 처음 크기 · 최소 너비. 하는 일은 lib/render, 설정 화면은 ui/ItemSettings */
import { BLOCKS, type BlockKind, newBlock } from '@/entities/api';
import { uid } from './defaults';
import type { ModuleId, ModuleItem } from './types';

export interface ModuleInfo {
  id: ModuleId;
  label: string;
  hint: string;
  group: '목록 · 내용' | '회원' | '입력' | '구매' | '꾸밈';
  size: { w: number; h: number };
  /** 이보다 좁으면 쓰기 어렵다 — 크기 조절이 여기서 멈춘다 */
  minW: number;
}

export const MODULES: ModuleInfo[] = [];

export const BLOCK_INFO: ModuleInfo = { id: 'block', label: '꾸밈 블록', hint: '', group: '꾸밈', size: { w: 12, h: 2 }, minW: 1 };
export const moduleInfo = (id: ModuleId): ModuleInfo => MODULES.find((m) => m.id === id) ?? BLOCK_INFO;

const BLOCK_SIZE: Record<BlockKind, { w: number; h: number }> = { heading: { w: 12, h: 1 }, notice: { w: 12, h: 1 }, accordion: { w: 12, h: 3 }, toggle: { w: 12, h: 2 }, slider: { w: 12, h: 4 }, media: { w: 12, h: 3 }, empty: { w: 6, h: 3 } };

/** 고르는 목록의 한 칸 */
export interface PaletteEntry {
  key: string;
  label: string;
  hint: string;
  group: ModuleInfo['group'];
  size: { w: number; h: number };
  make: () => ModuleItem;
}

const blank = (def: ModuleId): ModuleItem => ({ id: uid('i'), def, title: '', at: { x: 1, y: 1, w: 1, h: 1 }, apis: {}, options: {}, after: { go: 'none', to: '' }, content: [] });
/** 새 모듈의 처음 설정 — 모듈마다 채우는 값 */
const START: Partial<Record<ModuleId, () => Partial<ModuleItem>>> = {};
export const newItem = (def: ModuleId, o: Partial<ModuleItem> = {}): ModuleItem => ({ ...blank(def), ...START[def]?.(), ...o });
export const newBlockModule = (kind: BlockKind, o: Partial<ModuleItem> = {}): ModuleItem => newItem('block', { block: newBlock(kind, 'top'), ...o });

export const PALETTE: PaletteEntry[] = [
  ...MODULES.map((m) => ({ key: m.id, label: m.label, hint: m.hint, group: m.group, size: m.size, make: () => newItem(m.id) })),
  ...BLOCKS.map((b) => ({ key: `block-${b.kind}`, label: b.label, hint: b.hint, group: '꾸밈' as const, size: BLOCK_SIZE[b.kind], make: () => newBlockModule(b.kind) })),
];
