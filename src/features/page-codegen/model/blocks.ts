/** 꾸밈 블록 — 모델 · 생성은 entities/api (모듈 조립과 같이 쓴다) */
import type { PageBlock } from '@/entities/api';
import type { PageInput, Slot } from './types';

export { blockErrors, blockInfo, BLOCKS, moveBlock, newBlock, newBlockItem as newItem } from '@/entities/api';

export const blocksOf = (v: PageInput, slot: Slot): PageBlock[] => v.blocks?.[slot] ?? [];
