import type { Slot } from '../model/types';

/** 자리 이름 · 설명 */
export const SLOT_INFO: Record<Slot, { label: string; hint: string }> = {
  main: { label: '첫 화면', hint: '목록, 또는 대시보드 요약. 고르면 이어질 상세 · 등록 · 수정 · 삭제를 찾아 채웁니다' },
  detail: { label: '상세', hint: '목록의 행을 누르면 열리는 화면 (경로 값 하나)' },
  form: { label: '등록', hint: '입력 화면 — 목록의 "등록" 버튼으로 엽니다' },
  edit: { label: '수정', hint: '지금 값을 채운 입력 화면 — 상세의 "수정" 버튼으로 엽니다. 상세가 없으면 목록의 행에서 바로' },
  remove: { label: '삭제', hint: '상세(없으면 수정)에 놓는 버튼 — 확인 창을 거칩니다. 페이지는 따로 없습니다' },
};
