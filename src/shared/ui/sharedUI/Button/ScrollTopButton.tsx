import { useEffect, useRef, useState } from 'react';
import { cn } from '../common/cn';
import { Icon } from '../Icon/Icon';

/** 맨 위로 버튼 — 한 화면 넘게 내려가면 오른쪽 아래에 뜬다 (App 이 한 번 둔다). 따로 스크롤되는 칸([data-scroll-pane])은 마지막에 움직인 칸을 올린다. 모바일은 아래 고정 버튼(출력 등) 위로 */
export function ScrollTopButton() {
  const [show, setShow] = useState(false);
  const pane = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const on = (e?: Event) => {
      const el = e?.target instanceof HTMLElement ? e.target : null;
      // 코드 상자 · 목록 같은 작은 스크롤은 보지 않는다
      if (el && !el.matches('[data-scroll-pane]')) return;
      pane.current = el;
      setShow((el ? el.scrollTop : window.scrollY) > window.innerHeight * 0.8);
    };
    on();
    // 칸의 스크롤은 위로 전해지지 않아 capture 로 받는다
    window.addEventListener('scroll', on, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', on, { capture: true });
  }, []);
  return (
    <button
      type="button"
      title="맨 위로"
      aria-label="맨 위로"
      onClick={() => (pane.current ?? window).scrollTo({ top: 0, behavior: 'smooth' })}
      className={cn(
        'fixed right-4 bottom-20 md:right-6 md:bottom-6 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-grayBlue-200 bg-white text-gray-700 shadow-lg transition-all hover:border-blue-800 hover:text-blue-800',
        show ? 'opacity-100' : 'pointer-events-none translate-y-2 opacity-0',
      )}
    >
      <Icon name="top" size="md" />
    </button>
  );
}
