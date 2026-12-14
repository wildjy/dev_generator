/**
 * 문서 화면 — 왼쪽 목차(스크롤 위치 표시) + 장(chapter)별 카드.
 * 사용 설명서 · API 코드 패턴 가이드가 내용(DocChapter[])만 바꿔 쓴다.
 */
import { useMemo, type ReactNode } from 'react';
import { NAVIGATE_EVENT } from '@/shared/config/storage';
import { cn, ToolButton } from '@/shared/ui';
import type { DocChapter } from '../model/types';
import { useActiveChapter } from '../model/useActiveChapter';
import { Block } from './parts';

const open = (menu: string) => window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: menu }));

export function DocViewer({
  chapters,
  tocTitle,
  title,
  intro,
  idPrefix,
}: {
  chapters: DocChapter[];
  /** 목차 위 제목 */
  tocTitle: string;
  /** 본문 맨 위 어두운 머리말 */
  title: string;
  intro: ReactNode;
  /** 장 요소 id 접두어 (예: guide → guide-start) */
  idPrefix: string;
}) {
  // 배열을 렌더마다 새로 만들면 스크롤 감시가 매번 다시 걸려 활성 장이 첫 장으로 돌아간다
  const ids = useMemo(() => chapters.map((c) => c.id), [chapters]);
  const { active, jump } = useActiveChapter(ids, idPrefix);

  return (
    <div className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-5 py-5 grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
      {/* 목차 */}
      <nav className="lg:sticky lg:top-[calc(var(--app-header-h,59px)+20px)] self-start flex flex-col gap-1 p-3 rounded-xl border border-grayBlue-200 bg-white lg:max-h-[calc(100vh-var(--app-header-h,59px)-40px)] lg:overflow-y-auto scrollbar-thin" aria-label={`${tocTitle} 목차`}>
        <b className="px-2 pb-1.5 text-sm text-gray-900">{tocTitle}</b>
        {chapters.map((c, i) => (
          <button
            key={c.id}
            type="button"
            onClick={() => jump(c.id)}
            className={cn('flex gap-2 px-2 py-1.5 rounded-md text-left text-xs transition-colors', active === c.id ? 'bg-blue-50 text-blue-800 font-semi' : 'text-gray-700 hover:bg-grayBlue-50')}
            aria-current={active === c.id ? 'true' : undefined}
          >
            <span className="flex-none w-4 text-gray-400">{i + 1}</span>
            <span>{c.title}</span>
          </button>
        ))}
      </nav>

      <main className="flex flex-col gap-5 min-w-0">
        <header className="flex flex-col gap-1.5 px-5 py-4 rounded-xl bg-[#151a26] text-white">
          <b className="text-lg">{title}</b>
          <span className="text-xs text-[#c9d1e3]">{intro}</span>
        </header>

        {chapters.map((c, i) => (
          <section key={c.id} id={`${idPrefix}-${c.id}`} className="flex flex-col rounded-xl border border-grayBlue-200 bg-white overflow-hidden scroll-mt-[calc(var(--app-header-h,59px)+16px)]">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-grayBlue-100 bg-grayBlue-50">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex-none w-7 h-7 rounded-full bg-blue-800 text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                <div className="min-w-0">
                  <h2 className="text-md font-bold text-gray-900">{c.title}</h2>
                  <p className="text-2xs text-gray-600">{c.summary}</p>
                </div>
              </div>
              {c.open && (
                <ToolButton addClass="shrink-0" onClick={() => open(c.open!.menu)}>
                  {c.open.label} ▶
                </ToolButton>
              )}
            </div>
            <div className="flex flex-col gap-4 px-5 py-5">
              {c.blocks.map((b, j) => (
                <Block key={j} b={b} />
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
