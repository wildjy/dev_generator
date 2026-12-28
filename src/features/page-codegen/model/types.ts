/** 페이지 조립(4단계) 입력 모델 — 화면은 3단계 입력(ComponentInput)을 그대로 복사해 둔다 */
import type { ComponentInput } from '@/entities/api';

/** 화면 자리 — main: 첫 화면(목록 · 요약), detail: 상세, form: 등록, edit: 수정, remove: 삭제(상세 · 수정에 놓는 버튼 — 페이지가 없다) */
export type Slot = 'main' | 'detail' | 'form' | 'edit' | 'remove';
export const SLOTS: Slot[] = ['main', 'detail', 'form', 'edit', 'remove'];
/** 제목 · 블록을 적는 자리 (삭제는 버튼이라 없다) */
export const PAGE_SLOTS = SLOTS.filter((s) => s !== 'remove');

/** 꾸밈 블록 종류 — API 없이 적은 내용만으로 그리는 sharedUI 부품 */
export type BlockKind = 'heading' | 'notice' | 'accordion' | 'toggle' | 'slider';
export interface BlockItem {
  title: string;
  text: string;
  /** 슬라이드 이미지 주소 · 누르면 갈 주소 (비워 두면 없음) */
  image: string;
  href: string;
}
export interface PageBlock {
  id: string;
  kind: BlockKind;
  /** 3단계 화면의 위 · 아래 */
  at: 'top' | 'bottom';
  title: string;
  /** 내용 — 안내 상자는 줄마다 한 항목 */
  text: string;
  /** 아코디언 항목 · 슬라이드 */
  items: BlockItem[];
  /** 안내 상자 색 */
  tone: 'info' | 'warn' | 'error';
  /** 종류마다 하나 있는 선택 — 아코디언: 하나만 열기 · 접는 상자: 처음부터 열기 · 슬라이더: 자동으로 넘기기 */
  on: boolean;
}
export interface PageTip {
  title: string;
  text: string;
}

export interface PageInput {
  /** 첫 화면 — 목록, 또는 경로 값이 없는 상세(대시보드 요약) */
  main: ComponentInput | null;
  detail: ComponentInput | null;
  form: ComponentInput | null;
  /** 예전에 저장한 묶음에는 없다 */
  edit?: ComponentInput | null;
  remove?: ComponentInput | null;
  /** 첫 화면 주소 — /products. 상세는 /products/[productId], 등록은 /products/new, 수정은 /products/[productId]/edit */
  base: string;
  /** 페이지 제목 (h1 · metadata) */
  titles: Record<'main' | 'detail' | 'form', string> & { edit?: string; remove?: string };
  /** 등록한 뒤 — list: 첫 화면으로, stay: 그대로 (입력칸만 비움) */
  afterSave: 'list' | 'stay';
  /** 수정한 뒤 — 상세 페이지가 없으면 늘 목록으로 (비어 있음 = detail) */
  afterEdit?: 'detail' | 'list';
  /** 상세를 여는 방법 — page: 따로 페이지, popup: 목록 위 레이어 팝업 (주소가 없다). 예전 저장값은 비어 있음 = page */
  detailAs?: 'page' | 'popup';
  /** 팝업 상세의 코드를 팝업을 처음 열 때 받는다 (next/dynamic) — 팝업일 때만 */
  lazyDetail?: boolean;
  /** 꾸밈 블록 — 자리(페이지)마다. 배열 순서 = 화면 순서 (at 별로) */
  blocks?: Partial<Record<Slot, PageBlock[]>>;
  /** 제목 옆 툴팁 */
  tips?: Partial<Record<Slot, PageTip | null>>;
  /** 3단계 화면 코드도 함께 출력 */
  withScreens?: boolean;
}

/** 고른 화면 (자리 순서) */
export const screensOf = (v: PageInput): ComponentInput[] => SLOTS.flatMap((s) => (v[s]?.api ? [v[s]] : []));

export interface PageSettings {
  /** sharedUI 폴더 경로 (버튼 · 레이어 팝업 · 블록) */
  sharedUiPath: string;
}
