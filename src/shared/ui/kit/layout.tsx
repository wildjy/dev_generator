/** 레이아웃 — 입력 섹션 카드 · 안내 상자 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '../sharedUI/common/cn';
import { InfoText } from '../sharedUI/Info/InfoText';
import { SubTitle } from '../sharedUI/Title/SubTitle';
import { Title } from '../sharedUI/Title/Title';
import { cva, type VariantProps } from 'class-variance-authority';
import { SECTION_TONE, type SectionTone } from './tone';

const pick = (k: 'bar' | 'head' | 'badge') => Object.fromEntries(Object.entries(SECTION_TONE).map(([t, c]) => [t, c[k]])) as Record<SectionTone, string>;
/** 섹션 카드 — 왼쪽 색 띠 (색은 tone.ts SECTION_TONE). 안의 드롭다운(DropSelect float)이 열린 동안은 overflow-visible — 펼친 목록이 잘리지 않게 */
export const sectionVariants = cva('bg-white border border-grayBlue-200 border-l-4 rounded-xl overflow-hidden has-[[role=combobox][aria-expanded=true]]:overflow-visible', {
  variants: { tone: pick('bar') },
  defaultVariants: { tone: 'blue' },
});
/** 섹션 머리말 바탕 */
export const sectionHeadVariants = cva('grid grid-cols-[minmax(8rem,1fr)_auto] items-start gap-x-3 gap-y-1 px-4 md:px-5 py-3 border-b border-grayBlue-100', {
  variants: { tone: pick('head') },
  defaultVariants: { tone: 'blue' },
});
/** 섹션 번호 배지 */
export const stepBadgeVariants = cva('flex-none mt-px w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center', {
  variants: { tone: pick('badge') },
  defaultVariants: { tone: 'blue' },
});

/** 알림 상자 — 바탕 · 테두리 */
export const noticeVariants = cva('px-3 py-2 border rounded-lg', {
  variants: {
    tone: {
      info: 'bg-blue-50 border-blue-100',
      warn: 'bg-[#fff7e6] border-[#f5c46b]',
      error: 'bg-[#fff1ee] border-[#f3b4a2]',
    },
  },
  defaultVariants: { tone: 'info' },
});
/** 알림 글자 — 크기 · 색 (InfoText 는 자기 글자색이 있어 글자 쪽에 직접 준다) */
export const noticeTextVariants = cva('text-2xs md:text-xs lg:text-xs', {
  variants: {
    tone: { info: 'text-blue-1000', warn: 'text-[#8a5a00]', error: 'text-red-700' },
    list: { true: 'leading-relaxed' },
  },
  defaultVariants: { tone: 'info' },
});
export type NoticeTone = NonNullable<VariantProps<typeof noticeVariants>['tone']>;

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
  return (
    <section className={sectionVariants({ tone })}>
      {/* 머리 — 격자: 1줄 = 번호 · 제목 | 버튼 묶음(aside), 2줄 = 설명.
          모바일은 설명이 한 줄 전체를 쓰고(버튼 옆에 좁게 끼지 않게), md 이상은 제목 밑(버튼은 두 줄에 걸침).
          제목 칸은 최소 8rem — 버튼이 많으면 버튼끼리 줄바꿈 */}
      <div className={sectionHeadVariants({ tone })}>
        <div className="min-w-0 flex items-start gap-2.5">
          {step !== undefined && (
            <span className={stepBadgeVariants({ tone })}>{step}</span>
          )}
          <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
            <Title tag="h3" title={title} addClass="text-[15px] md:text-[15px] lg:text-[15px] text-gray-900 break-keep" />
            {sub && <span className="text-2xs text-gray-500">{sub}</span>}
          </div>
        </div>
        {aside && <div className="col-start-2 row-start-1 md:row-span-2 flex flex-wrap justify-end gap-2">{aside}</div>}
        {desc && (
          <SubTitle tag="p" addClass={cn('mt-0 col-span-2 md:col-span-1 text-2xs md:text-2xs lg:text-2xs', step !== undefined && 'pl-[34px]')}>
            {desc}
          </SubTitle>
        )}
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
  tone?: NoticeTone;
  items?: ReactNode[];
  children?: ReactNode;
}) {
  return (
    <div className={noticeVariants({ tone })}>
      {items ? (
        <InfoText icon={tone === 'info' ? 'dot' : 'star'} addClass={noticeTextVariants({ tone, list: true })} texts={items.map((t) => ({ text: t }))} />
      ) : (
        <div className={noticeTextVariants({ tone })}>{children}</div>
      )}
    </div>
  );
}

/**
 * 페이지 툴바 — 페이지 맨 위 버튼 줄. 스크롤해도 앱 헤더 바로 아래에 붙어 있다 (--app-header-h, App 이 설정).
 * 자기 높이를 --page-toolbar-h 로 내보내 아래 sticky 패널이 툴바 밑에 가리지 않게 한다 (top-[calc(var(--app-header-h,59px)+var(--page-toolbar-h,0px)+16px)]).
 * lead = 늘 보이는 앞부분 (예: 예시 드롭다운). 주면 모바일(md 미만)에서 children 을 "도구 ▾" 로 접고, 펼친 뒤 스크롤하면 자동으로 접는다.
 */
export function PageToolbar({ children, lead, addClass }: { children: ReactNode; lead?: ReactNode; addClass?: string }) {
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


/**
 * 화면 아래 고정 실행 줄 — 입력 쪽 맨 아래에 붙어 스크롤해도 보인다 (출력 ▶ · 테스트 실행 ▶).
 * notice = 버튼 위 안내 (오류 등). 안의 버튼은 scale="lg" 로 (모바일 40px · text-md).
 */
export function StickyActions({ children, notice }: { children: ReactNode; notice?: ReactNode }) {
  return (
    <div className="sticky bottom-0 pt-3 pb-1 bg-gradient-to-t from-[#f4f5f7] via-[#f4f5f7] to-transparent flex flex-col gap-2">
      {notice}
      <div className="flex gap-2 items-stretch">{children}</div>
    </div>
  );
}
