/**
 * 문서 화면 — 왼쪽 목차(스크롤 위치 표시) + 장(chapter)별 카드.
 * 사용 설명서 · API 코드 패턴 가이드가 내용(DocChapter[])만 바꿔 쓴다.
 * 목차가 위로 쌓이는 넓이(lg 미만): 목차 목록이 화면 위로 지나가면 지금 장을 보여 주는 목차 드롭다운이 위에 붙어 따라온다.
 * 모바일(md 미만): 스크롤을 내리면 앱 헤더를 위로 숨기고(목차 드롭다운은 맨 위로), 올리면 다시 보인다 — 읽는 화면을 넓게.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { menuHref } from '@/shared/config/storage';
import { BackLink, cn, DropSelect, IconLabel, ToolLink } from '@/shared/ui';
import { DOC_STACKED_QUERY, MOBILE_QUERY, useMediaQuery } from '@/shared/lib/useMediaQuery';
import { headerHeightPx, headerShownPx, holdHideOnScroll, useHideOnScroll } from '@/shared/lib/useHideOnScroll';
import type { DocChapter } from '../model/types';
import { useActiveChapter } from '../model/useActiveChapter';
import { Block } from './parts';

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
  const stacked = useMediaQuery(DOC_STACKED_QUERY);
  const mobile = useMediaQuery(MOBILE_QUERY);
  useHideOnScroll(mobile, { controlHeader: true });

  // 목차 목록이 화면 위로 지나갔는지 → 위에 붙는 목차 드롭다운을 보인다
  const navRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [pastToc, setPastToc] = useState(false);
  useEffect(() => {
    const el = navRef.current;
    if (!el || !stacked) {
      setPastToc(false);
      return;
    }
    const io = new IntersectionObserver(([e]) => setPastToc(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, [stacked]);
  const barH = () => (stacked ? (barRef.current?.offsetHeight ?? 0) : 0);

  const { active, jump } = useActiveChapter(ids, idPrefix, {
    coveredTop: () => headerShownPx() + (pastToc ? barH() : 0),
    // 이동하는 동안 헤더는 지금 모양 그대로(숨김 · 보임) — 보이는 헤더 + 목차 드롭다운 아래에 장 제목이 오게
    jumpOffset: () => (stacked ? headerShownPx() + barH() + 12 : headerHeightPx() + 16),
    onJumping: holdHideOnScroll,
  });
  const tocOptions = useMemo(() => chapters.map((c, i) => ({ value: c.id, label: `${i + 1}. ${c.title}`, desc: c.summary })), [chapters]);

  return (
    <div className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-5 py-5 grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
      {/* 위에 붙는 목차 드롭다운 (lg 미만, 목차 목록을 지나면) — 헤더 바로 아래, 헤더를 숨기면 맨 위 */}
      {stacked && (
        <div
          ref={barRef}
          aria-hidden={!pastToc}
          className={cn(
            'fixed inset-x-0 top-[var(--app-header-shown)] z-30 border-b border-grayBlue-200 bg-white px-4 md:px-5 py-2 shadow-sm transition-[top,transform,opacity] duration-200',
            pastToc ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0 pointer-events-none',
          )}
        >
          <div className="max-w-[1280px] mx-auto flex items-center gap-2">
            <BackLink />
            <DropSelect addClass="flex-1 [&_.ds-label]:font-sans" float singleLine value={active} options={tocOptions} onChange={jump} />
          </div>
        </div>
      )}
      {/* 목차 */}
      <nav
        ref={navRef}
        className="lg:sticky lg:top-[calc(var(--app-header-h,59px)+20px)] self-start flex flex-col gap-1 p-3 rounded-xl border border-grayBlue-200 bg-white lg:max-h-[calc(100vh-var(--app-header-h,59px)-40px)] lg:overflow-y-auto scrollbar-thin" aria-label={`${tocTitle} 목차`}>
        {/* 목차가 옆에 붙어 있는 넓은 화면은 늘 보이고, 위로 쌓이면 목차를 지난 뒤 위에 붙는 줄이 이어받는다 */}
        <BackLink addClass="mb-2 self-start" />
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
                <ToolLink addClass="shrink-0" href={menuHref(c.open.menu)}>
                  <IconLabel icon="arrow" size="sm">{c.open.label}</IconLabel>
                </ToolLink>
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
