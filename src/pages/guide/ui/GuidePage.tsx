/**
 * 사용 설명서 — 처음 쓰는 사람도 화면 이미지를 보며 따라 할 수 있게.
 * 내용은 model/content.ts, 이미지는 public/guide (npm run guide:shots).
 */
import { NAVIGATE_EVENT } from '@/shared/config/storage';
import { cn, ToolButton } from '@/shared/ui';
import { GUIDE } from '../model/content';
import { useActiveChapter } from '../model/useActiveChapter';
import { Block } from './parts';

const IDS = GUIDE.map((c) => c.id);
const open = (menu: string) => window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: menu }));

export function GuidePage() {
  const { active, jump } = useActiveChapter(IDS);

  return (
    <div className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-5 py-5 grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
      {/* 목차 */}
      <nav className="lg:sticky lg:top-[calc(var(--app-header-h,59px)+20px)] self-start flex flex-col gap-1 p-3 rounded-xl border border-grayBlue-200 bg-white" aria-label="설명서 목차">
        <b className="px-2 pb-1.5 text-sm text-gray-900">사용 설명서</b>
        {GUIDE.map((c, i) => (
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
          <b className="text-lg">개발 자동화 프레임 사용 설명서</b>
          <span className="text-xs text-[#c9d1e3]">API 정보를 넣으면 타입 · API 함수 · React Query 훅을 만들어 주는 도구입니다. 처음이라면 1 → 2 장 순서로, 필요한 기능은 목차에서 바로 찾아 보세요. 이미지를 누르면 크게 볼 수 있습니다.</span>
        </header>

        {GUIDE.map((c, i) => (
          <section key={c.id} id={`guide-${c.id}`} className="flex flex-col rounded-xl border border-grayBlue-200 bg-white overflow-hidden scroll-mt-[calc(var(--app-header-h,59px)+16px)]">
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
