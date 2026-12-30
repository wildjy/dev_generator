import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../sharedUI/common/cn';
import { TOOL_HEIGHT } from '../sharedUI/common/controlSize';

/** 화면 전환 탭 하나 — 고른 탭은 파란 바탕, 아닌 탭은 흰 바탕 테두리 (툴바 · 내용과 구분되는 띠 위에 놓인다) */
export const segmentTabVariants = cva([TOOL_HEIGHT, 'flex-1 min-w-0 truncate rounded-lg px-2 text-xs transition-colors md:px-3 md:text-sm disabled:cursor-not-allowed disabled:opacity-50'], {
  variants: {
    active: {
      true: 'bg-blue-800 font-semi text-white shadow-sm',
      false: 'border border-grayBlue-200 bg-white text-gray-600 enabled:hover:border-blue-800 enabled:hover:text-blue-800',
    },
  },
  defaultVariants: { active: false },
});

/** 전환 탭 줄 — 툴바 바로 아래에 붙어 있다. before · after = 양옆 버튼 (이전 · 다음), 모바일에서는 탭 아래 줄로 */
export function PaneTabs({ label, tabs, at, onAt, before, after, notice }: { label: string; tabs: { label: ReactNode; disabled?: boolean }[]; at: number; onAt: (i: number) => void; before?: ReactNode; after?: ReactNode; notice?: ReactNode }) {
  return (
    <div className="sticky top-[calc(var(--app-header-h,59px)+var(--page-toolbar-h,0px))] z-20 flex flex-col gap-2 border-b border-grayBlue-200 bg-[#e8edf5] px-3 py-2 shadow-[0_2px_6px_rgba(15,23,42,0.08)] md:px-5">
      <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
        {before}
        <div role="tablist" aria-label={label} className="order-first flex w-full min-w-0 gap-2 md:order-none md:flex-1">
          {tabs.map((t, i) => (
            <button key={i} type="button" role="tab" aria-selected={at === i} disabled={t.disabled} onClick={() => onAt(i)} className={segmentTabVariants({ active: at === i })}>
              {t.label}
            </button>
          ))}
        </div>
        {after}
      </div>
      {notice}
    </div>
  );
}

/** 옆으로 밀리는 시간(ms) — index.css 의 pane-slide 와 같은 값 */
const SLIDE_MS = 360;

/** 옆으로 밀리는 화면들을 담는 칸 — 안에 SlidePane 을 차례대로 둔다. 모두 같은 자리에 겹쳐 놓인다 */
export function SlideStage({ children, addClass }: { children: ReactNode; addClass?: string }) {
  return <div className={cn('grid flex-1 grid-cols-[minmax(0,1fr)] items-start overflow-x-clip px-3 py-3 md:px-5 md:py-4', addClass)}>{children}</div>;
}

/**
 * 화면 하나 — 다음으로 가면 왼쪽으로 밀려 나가고 다음 화면이 오른쪽에서 들어온다 (이전은 반대).
 * 보이지 않는 화면도 지우지 않아 고르던 것 · 적던 값이 남는다.
 */
export function SlidePane({ index, at, children, addClass }: { index: number; at: number; children: ReactNode; addClass?: string }) {
  const on = index === at;
  const last = useRef(at);
  const [anim, setAnim] = useState('');
  useLayoutEffect(() => {
    if (last.current === at) return;
    const [next, was] = [at > last.current, last.current === index];
    last.current = at;
    setAnim(on ? (next ? 'pane-slide-in-right' : 'pane-slide-in-left') : was ? (next ? 'pane-slide-out-left' : 'pane-slide-out-right') : '');
    const timer = setTimeout(() => setAnim(''), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [at, index, on]);
  return (
    <div inert={!on} className={cn('min-w-0 [grid-area:1/1]', anim, !on && !anim && 'hidden', addClass)}>
      {children}
    </div>
  );
}
