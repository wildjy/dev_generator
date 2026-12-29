/** 모듈 → 페이지 안의 JSX. 모듈마다 필요한 import · 상태 · 파일은 env 에 더한다 */
import { blockJsx, kebab } from '@/entities/api';
import type { ModuleItem } from '../model/types';
import type { Ctx } from './ctx';
import type { PageEnv } from './env';

/** 이 모듈이 주소의 값을 숫자로 받는지 */
export const numericParam = (_c: Ctx, _item: ModuleItem): boolean => false;

/** width = 놓인 칸 수 (12칸 기준) */
export function renderItem(e: PageEnv, item: ModuleItem, _width: number): string[] {
  if (item.def === 'block' && item.block) return blockJsx(item.block, e.consts, `${kebab(e.p.key)}-${item.id}`);
  return [];
}
