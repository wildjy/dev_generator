import { blockInfo } from '@/entities/api';
import { moduleInfo } from '../model/modules';
import type { ModuleItem } from '../model/types';

/** 캔버스 · 설정에 보일 이름 */
export function itemLabel(m: ModuleItem): { label: string; sub: string; minW: number } {
  const info = moduleInfo(m.def);
  if (m.block) return { label: blockInfo(m.block.kind).label, sub: m.block.title.trim() || m.block.text.split('\n')[0], minW: info.minW };
  return { label: info.label, sub: m.title.trim(), minW: info.minW };
}
