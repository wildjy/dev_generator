import type { HTMLAttributes, ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../common/cn';
import { SubTitle } from '../Title/SubTitle';
import { Title } from '../Title/Title';

/** 섹션 강조색 — 섹션 성격별로 다른 색을 줘 영역을 한눈에 구분한다 */
export type SectionTone = 'blue' | 'violet' | 'teal' | 'amber' | 'green' | 'gray' | 'rose';
export const SECTION_TONE: Record<SectionTone, { bar: string; head: string; badge: string; /** 강조 머리말 — 흰 글자가 읽히는 진한 색 */ solid: string }> = {
  blue: { bar: 'border-l-blue-800', head: 'bg-[#2f6bff]/[0.05]', badge: 'bg-blue-800', solid: 'bg-blue-800' },
  violet: { bar: 'border-l-[#8b5cf6]', head: 'bg-[#8b5cf6]/[0.06]', badge: 'bg-[#7c4ddb]', solid: 'bg-[#6d3fd1]' },
  teal: { bar: 'border-l-[#14b8a6]', head: 'bg-[#14b8a6]/[0.07]', badge: 'bg-[#0f8f84]', solid: 'bg-[#0f766e]' },
  amber: { bar: 'border-l-[#f59e0b]', head: 'bg-[#f59e0b]/[0.07]', badge: 'bg-[#d97706]', solid: 'bg-[#b45309]' },
  green: { bar: 'border-l-[#22a35a]', head: 'bg-[#22a35a]/[0.06]', badge: 'bg-[#1d8a4c]', solid: 'bg-[#15803d]' },
  gray: { bar: 'border-l-[#94a3b8]', head: 'bg-[#64748b]/[0.05]', badge: 'bg-[#64748b]', solid: 'bg-[#475569]' },
  rose: { bar: 'border-l-[#f43f5e]', head: 'bg-[#f43f5e]/[0.05]', badge: 'bg-[#e11d48]', solid: 'bg-[#be123c]' },
};

const pick = (k: 'bar' | 'head' | 'badge' | 'solid') => Object.fromEntries(Object.entries(SECTION_TONE).map(([t, c]) => [t, c[k]])) as Record<SectionTone, string>;
/** 섹션 카드 — 왼쪽 색 띠 (색은 SECTION_TONE). 안의 드롭다운(DropSelect float)이 열린 동안은 overflow-visible — 펼친 목록이 잘리지 않게 */
export const sectionVariants = cva('bg-white border border-grayBlue-200 border-l-4 rounded-xl overflow-hidden has-[[role=combobox][aria-expanded=true]]:overflow-visible', {
  variants: { tone: pick('bar') },
  defaultVariants: { tone: 'blue' },
});
/** 섹션 머리말 바탕 */
export const sectionHeadVariants = cva('grid grid-cols-[minmax(8rem,1fr)_auto] items-start gap-x-3 gap-y-1 px-3 md:px-5 py-2.5 md:py-3 border-b border-grayBlue-100', {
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
  fill,
  children,
}: {
  step?: number;
  title: string;
  sub?: ReactNode;
  desc?: ReactNode;
  aside?: ReactNode;
  tone?: SectionTone;
  /** 부모 높이를 채운다 — 넘치는 내용은 안에서 스크롤한다 (스크롤할 칸에 min-h-0 flex-1 overflow-y-auto) */
  fill?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={cn(sectionVariants({ tone }), fill && 'flex h-full flex-col')}>
      {/* 머리 — 격자: 1줄 = 번호 · 제목 | 버튼 묶음(aside), 2줄 = 설명.
          모바일은 설명이 한 줄 전체를 쓰고(버튼 옆에 좁게 끼지 않게), md 이상은 제목 밑(버튼은 두 줄에 걸침).
          제목 칸은 최소 8rem — 버튼이 많으면 버튼끼리 줄바꿈 */}
      <div className={sectionHeadVariants({ tone })}>
        <div className="min-w-0 flex items-start gap-2.5">
          {step !== undefined && (
            <span className={stepBadgeVariants({ tone })}>{step}</span>
          )}
          <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
            <Title tag="h3" title={title} addClass="text-sm md:text-[15px] lg:text-[15px] text-gray-900 break-keep" />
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
      <div className={cn('px-3 py-3 md:px-5 md:py-4 flex flex-col gap-3', fill && 'min-h-0 flex-1')}>{children}</div>
    </section>
  );
}

/** 강조 카드의 머리말 바탕 */
const solidHeadVariants = cva('', { variants: { tone: pick('solid') } });

/** 섹션 안의 색 카드 — 나란히 놓인 설정 묶음을 색 띠 · 색 머리말로 구분한다 (색은 SECTION_TONE 과 같다). strong 은 늘 쓰는 것 — 머리말을 진하게 채우고 badge 를 붙인다 */
export function ToneCard({ title, desc, tone = 'gray', strong, badge, label = title, children }: { title: string; desc?: ReactNode; tone?: SectionTone; strong?: boolean; badge?: string; /** 낭독기 이름 */ label?: string; children: ReactNode }) {
  return (
    <section aria-label={label} className={cn(sectionVariants({ tone }), 'flex min-w-0 flex-col rounded-lg')}>
      <div className={cn(sectionHeadVariants({ tone }), 'flex flex-wrap items-center gap-x-2 px-3 py-2 md:px-3', strong && solidHeadVariants({ tone }))}>
        {!strong && <span aria-hidden className={cn(stepBadgeVariants({ tone }), 'mt-0 h-2.5 w-2.5 rounded-sm')} />}
        <h4 className={cn('text-sm', strong ? 'font-bold text-white' : 'font-semi text-gray-900')}>{title}</h4>
        {desc && <span className={cn('text-2xs', strong ? 'text-white' : 'text-gray-500')}>{desc}</span>}
        {badge && <span className={cn('ml-auto rounded-full border px-2 py-0.5 text-2xs font-semi', strong ? 'border-white/60 text-white' : 'border-grayBlue-200 text-gray-700')}>{badge}</span>}
      </div>
      <div className="flex min-w-0 flex-col gap-3 p-3">{children}</div>
    </section>
  );
}

/** 카드 안의 작은 묶음 — 옅은 바탕으로 되풀이되는 항목을 나눈다 */
export function SubBox({ addClass, children, ...rest }: { addClass?: string; children: ReactNode } & Omit<HTMLAttributes<HTMLDivElement>, 'className'>) {
  return (
    <div {...rest} className={cn('flex min-w-0 flex-col gap-2 rounded-lg border border-grayBlue-200 bg-grayBlue-50 p-3', addClass)}>
      {children}
    </div>
  );
}
