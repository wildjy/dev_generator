/** 페이지 틀 — 위 툴바 · 아래 고정 실행 줄 (앱 헤더 높이 · 바탕색에 맞춘 것) */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '../sharedUI/common/cn';

/**
 * 페이지 툴바 — 페이지 맨 위 버튼 줄. 스크롤해도 앱 헤더 바로 아래에 붙어 있다 (--app-header-h, App 이 설정).
 * 자기 높이를 --page-toolbar-h 로 내보내 아래 sticky 패널이 툴바 밑에 가리지 않게 한다 (top-[calc(var(--app-header-h,59px)+var(--page-toolbar-h,0px)+16px)]).
 * lead = 늘 보이는 앞부분 (예: 예시 드롭다운). 주면 모바일(md 미만)에서 children 을 "도구 ▾" 로 접고, 펼친 뒤 스크롤하면 자동으로 접는다.
 * nav = 맨 위 한 줄 (작업 화면의 단계 줄 StepNav — 모바일에서도 접지 않는다).
 */
export function PageToolbar({ children, lead, nav, addClass }: { children?: ReactNode; lead?: ReactNode; nav?: ReactNode; addClass?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  /** 모바일(md 미만)에서 lead 아래 버튼 묶음을 펼쳤는지 — md 이상은 늘 보인다 */
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement.style;
    const apply = () => root.setProperty('--page-toolbar-h', `${el.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty('--page-toolbar-h');
    };
  }, []);
  // 펼친 뒤 스크롤하면 자동으로 접는다 (조금 흔들린 정도 — 40px 미만은 무시)
  useEffect(() => {
    if (!open) return;
    const start = window.scrollY;
    const onScroll = () => {
      if (Math.abs(window.scrollY - start) > 40) setOpen(false);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [open]);
  return (
    <div ref={ref} className={cn('sticky top-[var(--app-header-h,59px)] z-30 flex flex-wrap items-center gap-2 px-4 md:px-5 py-2 md:py-2.5 bg-white border-b border-grayBlue-200', addClass)}>
      {nav}
      {lead ? (
        <>
          {/* 늘 보이는 앞부분 + 모바일 전용 펼치기 버튼 */}
          <div className="flex w-full items-center gap-2 md:w-auto">
            <div className="min-w-0 flex-1 md:flex-none">{lead}</div>
            <button
              type="button"
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-label={open ? '도구 접기' : '도구 펼치기'}
              className="md:hidden h-10 shrink-0 whitespace-nowrap rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-700"
            >
              도구 {open ? '▴' : '▾'}
            </button>
          </div>
          {/* 나머지 버튼 — 모바일은 펼쳤을 때만, md 이상은 그대로 한 줄 */}
          <div className={cn('w-full flex-wrap items-center gap-2 md:contents', open ? 'flex' : 'hidden')}>{children}</div>
        </>
      ) : (
        children
      )}
    </div>
  );
}

/** 알림(ToastPopup) 자리 — 아래 고정 실행 줄(StickyActions) 위. 더 내리면 출력하자마자 나오는 다음 단계 버튼을 가린다 */
export const TOAST_ABOVE_ACTIONS = 'fixed bottom-20 z-[120] text-sm md:text-sm lg:text-sm';

/**
 * 화면 아래 고정 실행 줄 — 입력 쪽 맨 아래에 붙어 스크롤해도 보인다 (출력 · 테스트 실행).
 * z-10 = 지나가는 칩 · 슬라이드(z-1)가 버튼을 가리지 않게.
 * notice = 버튼 위 안내 (오류 등). 안의 버튼은 scale="lg" 로 (모바일 40px · text-md).
 */
export function StickyActions({ children, notice }: { children: ReactNode; notice?: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 pt-3 pb-1 bg-gradient-to-t from-[#f4f5f7] via-[#f4f5f7] to-transparent flex flex-col gap-2">
      {notice}
      <div className="flex gap-2 items-stretch">{children}</div>
    </div>
  );
}
