/** 레이아웃 — 입력 섹션 카드 · 안내 상자 */
import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../sharedUI/common/cn';
import { InfoText } from '../sharedUI/Info/InfoText';
import { SubTitle } from '../sharedUI/Title/SubTitle';
import { Title } from '../sharedUI/Title/Title';
import { SECTION_TONE, type SectionTone } from './tone';

/** 입력 섹션 카드 — 왼쪽 색 띠 · 번호 배지 · 색 머리말 + sharedUI Title / SubTitle */
export function Section({
  step,
  title,
  sub,
  desc,
  aside,
  tone = 'blue',
  children,
}: {
  step?: number;
  title: string;
  sub?: ReactNode;
  desc?: ReactNode;
  aside?: ReactNode;
  tone?: SectionTone;
  children: ReactNode;
}) {
  const c = SECTION_TONE[tone];
  return (
    <section className={cn('bg-white border border-grayBlue-200 border-l-4 rounded-xl overflow-hidden', c.bar)}>
      <div className={cn('flex items-start justify-between gap-3 px-4 md:px-5 py-3 border-b border-grayBlue-100', c.head)}>
        <div className="min-w-0 flex items-start gap-2.5">
          {step !== undefined && (
            <span className={cn('flex-none mt-px w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center', c.badge)}>{step}</span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Title tag="h3" title={title} addClass="text-[15px] md:text-[15px] lg:text-[15px] text-gray-900" />
              {sub && <span className="text-2xs text-gray-500">{sub}</span>}
            </div>
            {desc && (
              <SubTitle tag="p" addClass="mt-1 text-2xs md:text-2xs lg:text-2xs">
                {desc}
              </SubTitle>
            )}
          </div>
        </div>
        {aside && <div className="flex-none flex gap-2">{aside}</div>}
      </div>
      <div className="px-4 py-4 md:px-5 flex flex-col gap-3">{children}</div>
    </section>
  );
}

/** 알림 박스 — sharedUI InfoText */
export function Notice({
  tone = 'info',
  items,
  children,
}: {
  tone?: 'info' | 'warn' | 'error';
  items?: ReactNode[];
  children?: ReactNode;
}) {
  const box = {
    info: 'bg-blue-50 border-blue-100',
    warn: 'bg-[#fff7e6] border-[#f5c46b]',
    error: 'bg-[#fff1ee] border-[#f3b4a2]',
  }[tone];
  const text = { info: 'text-blue-1000', warn: 'text-[#8a5a00]', error: 'text-red-700' }[tone];
  return (
    <div className={cn('px-3 py-2 border rounded-lg', box)}>
      {items ? (
        <InfoText icon={tone === 'info' ? 'dot' : 'star'} addClass={cn('text-2xs md:text-xs lg:text-xs leading-relaxed', text)} texts={items.map((t) => ({ text: t }))} />
      ) : (
        <div className={cn('text-2xs md:text-xs lg:text-xs', text)}>{children}</div>
      )}
    </div>
  );
}

/**
 * 페이지 툴바 — 페이지 맨 위 버튼 줄. 스크롤해도 앱 헤더 바로 아래에 붙어 있다 (--app-header-h, App 이 설정).
 * 자기 높이를 --page-toolbar-h 로 내보내 아래 sticky 패널이 툴바 밑에 가리지 않게 한다 (top-[calc(var(--app-header-h,59px)+var(--page-toolbar-h,0px)+16px)]).
 */
export function PageToolbar({ children, addClass }: { children: ReactNode; addClass?: string }) {
  const ref = useRef<HTMLDivElement>(null);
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
  return (
    <div ref={ref} className={cn('sticky top-[var(--app-header-h,59px)] z-30 flex flex-wrap items-center gap-2 px-5 py-2.5 bg-white border-b border-grayBlue-200', addClass)}>
      {children}
    </div>
  );
}

