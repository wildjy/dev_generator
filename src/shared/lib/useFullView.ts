import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** 넓게 폈을 때의 모양 — 브라우저 창 전체를 덮는다 (popover 의 기본 모양도 지운다) */
export const FULL_VIEW = 'fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 p-0 text-gray-900';

/**
 * 화면의 한 부분을 브라우저 창 전체로 넓혔다 되돌리기 (Esc 로도 닫힌다).
 * 요소를 옮기지 않고 맨 위 층(popover)에 올린다 — 안의 iframe 이 다시 불러와지지 않고, 부모의 transform · overflow 에도 갇히지 않는다.
 */
export function useFullView<T extends HTMLElement>(): { ref: RefObject<T | null>; full: boolean; setFull: (on: boolean) => void } {
  const ref = useRef<T>(null);
  const [full, setFull] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!full || !el) return;
    el.setAttribute('popover', 'manual');
    el.showPopover?.();
    // 뒤 화면을 멈추고, 스크롤 막대 자리(scrollbar-gutter)까지 덮는다
    const [body, html] = [document.body.style, document.documentElement.style];
    const old = [body.overflow, html.scrollbarGutter];
    body.overflow = 'hidden';
    html.scrollbarGutter = 'auto';
    return () => {
      [body.overflow, html.scrollbarGutter] = old;
      if (el.isConnected) el.hidePopover?.();
      el.removeAttribute('popover');
    };
  }, [full]);
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setFull(false);
    };
    // 가려진 뒤 화면으로 초점이 나가지 않게
    const onFocus = (e: FocusEvent) => {
      const el = ref.current;
      if (el && e.target instanceof Node && !el.contains(e.target)) el.querySelector<HTMLElement>('button')?.focus();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('focusin', onFocus);
    };
  }, [full]);
  return { ref, full, setFull };
}
