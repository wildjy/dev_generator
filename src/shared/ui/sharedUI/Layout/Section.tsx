import type { ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../common/cn';
import { SubTitle } from '../Title/SubTitle';
import { Title } from '../Title/Title';

/** 섹션 강조색 — 섹션 성격별로 다른 색을 줘 영역을 한눈에 구분한다 */
export type SectionTone = 'blue' | 'violet' | 'teal' | 'amber' | 'green' | 'gray' | 'rose';
export const SECTION_TONE: Record<SectionTone, { bar: string; head: string; badge: string }> = {
  blue: { bar: 'border-l-blue-800', head: 'bg-[#2f6bff]/[0.05]', badge: 'bg-blue-800' },
  violet: { bar: 'border-l-[#8b5cf6]', head: 'bg-[#8b5cf6]/[0.06]', badge: 'bg-[#7c4ddb]' },
  teal: { bar: 'border-l-[#14b8a6]', head: 'bg-[#14b8a6]/[0.07]', badge: 'bg-[#0f8f84]' },
  amber: { bar: 'border-l-[#f59e0b]', head: 'bg-[#f59e0b]/[0.07]', badge: 'bg-[#d97706]' },
  green: { bar: 'border-l-[#22a35a]', head: 'bg-[#22a35a]/[0.06]', badge: 'bg-[#1d8a4c]' },
  gray: { bar: 'border-l-[#94a3b8]', head: 'bg-[#64748b]/[0.05]', badge: 'bg-[#64748b]' },
  rose: { bar: 'border-l-[#f43f5e]', head: 'bg-[#f43f5e]/[0.05]', badge: 'bg-[#e11d48]' },
};

const pick = (k: 'bar' | 'head' | 'badge') => Object.fromEntries(Object.entries(SECTION_TONE).map(([t, c]) => [t, c[k]])) as Record<SectionTone, string>;
/** 섹션 카드 — 왼쪽 색 띠 (색은 SECTION_TONE). 안의 드롭다운(DropSelect float)이 열린 동안은 overflow-visible — 펼친 목록이 잘리지 않게 */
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

/** 입력 섹션 카드 — 왼쪽 색 띠 · 번호 배지 · 색 머리말 + Title / SubTitle */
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
