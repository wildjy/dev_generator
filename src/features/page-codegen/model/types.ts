/** 페이지 조립(4단계) 입력 모델 — 화면은 3단계 입력(ComponentInput)을 그대로 복사해 둔다 */
import type { ComponentInput } from '@/entities/api';

/** 페이지 자리 — main: 첫 화면(목록 · 요약), detail: 상세, form: 등록 */
export type Slot = 'main' | 'detail' | 'form';
export const SLOTS: Slot[] = ['main', 'detail', 'form'];

export interface PageInput {
  /** 첫 화면 — 목록, 또는 경로 값이 없는 상세(대시보드 요약) */
  main: ComponentInput | null;
  detail: ComponentInput | null;
  form: ComponentInput | null;
  /** 첫 화면 주소 — /products. 상세는 /products/[productId], 등록은 /products/new */
  base: string;
  /** 페이지 제목 (h1 · metadata) */
  titles: Record<Slot, string>;
  /** 등록한 뒤 — list: 첫 화면으로, stay: 그대로 (입력칸만 비움) */
  afterSave: 'list' | 'stay';
}

export interface PageSettings {
  /** sharedUI 폴더 경로 (UI 키트 sharedUI 의 버튼) */
  sharedUiPath: string;
}
