/** 문서 화면 — 글 · 블록 · 이미지 */
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { CodeBlock, Notice, cn } from '@/shared/ui';
import type { DocBlock, Rich } from '../model/types';

/** `코드` · **굵게** 를 바꿔 보여 준다 */
export function RichText({ text }: { text: Rich }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('`') && p.endsWith('`') && p.length > 1 ? (
          <code key={i} className="px-1 py-px rounded bg-grayBlue-100 text-[0.92em] font-mono text-[#c2185b] [overflow-wrap:anywhere]">
            {p.slice(1, -1)}
          </code>
        ) : p.startsWith('**') && p.endsWith('**') ? (
          <b key={i} className="font-semi text-gray-900">
            {p.slice(2, -2)}
          </b>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

/** 여러 줄(- 로 시작하는 하위 항목) */
function Lines({ text }: { text: Rich }) {
  const [head, ...subs] = text.split('\n');
  return (
    <>
      <RichText text={head} />
      {subs.length > 0 && (
        <ul className="mt-1 flex flex-col gap-1 pl-4 list-disc marker:text-gray-400">
          {subs.map((s, i) => (
            <li key={i}>
              <RichText text={s.replace(/^-\s*/, '')} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** 화면 이미지 — 누르면 크게 */
function Figure({ src, caption, marks }: { src: string; caption: Rich; marks?: Rich[] }) {
  const [zoom, setZoom] = useState(false);
  const [missing, setMissing] = useState(false);
  /** 이미지는 2배로 찍었으므로 절반 크기로 보여 준다 (화면보다 크면 줄임) */
  const [w, setW] = useState<number>();
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setZoom(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);
  const url = `guide/${src}`;
  return (
    <figure className="flex flex-col gap-2">
      {missing ? (
        <div className="flex items-center justify-center h-40 rounded-lg border border-dashed border-grayBlue-300 text-2xs text-gray-500">
          이미지가 없습니다 ({url}) — npm run guide:shots 로 만들 수 있습니다.
        </div>
      ) : (
        <button type="button" onClick={() => setZoom(true)} className="group relative block self-start max-w-full rounded-lg border border-grayBlue-200 overflow-hidden bg-grayBlue-50 cursor-zoom-in" aria-label="이미지 크게 보기">
          <img src={url} alt="" loading="lazy" style={w ? { width: w } : undefined} className="block max-w-full h-auto" onLoad={(e) => setW(Math.round(e.currentTarget.naturalWidth / 2))} onError={() => setMissing(true)} />
          <span className="absolute right-2 top-2 px-2 py-0.5 rounded bg-black/60 text-white text-3xs opacity-0 group-hover:opacity-100 transition-opacity">크게 보기</span>
        </button>
      )}
      <figcaption className="text-2xs text-gray-600">
        <RichText text={caption} />
      </figcaption>
      {marks && marks.length > 0 && (
        <ol className="flex flex-col gap-1 text-xs text-gray-700">
          {marks.map((m, i) => (
            <li key={i} className="flex gap-2">
              <span className="flex-none w-5 h-5 mt-px rounded-full bg-gray-800 text-white text-3xs font-bold flex items-center justify-center">{i + 1}</span>
              <span className="min-w-0">
                <RichText text={m} />
              </span>
            </li>
          ))}
        </ol>
      )}
      {zoom && (
        <div className="fixed inset-0 z-[95] bg-black/75 flex items-center justify-center p-4 md:p-8 cursor-zoom-out" onClick={() => setZoom(false)} role="dialog" aria-label="이미지 크게 보기">
          <img src={url} alt="" className="max-w-full max-h-full rounded-lg shadow-2xl bg-white" />
          <span className="absolute top-3 right-4 text-white text-xs">닫기 (Esc)</span>
        </div>
      )}
    </figure>
  );
}

export function Block({ b }: { b: DocBlock }): ReactNode {
  switch (b.type) {
    case 'h':
      return <h3 className="mt-3 pt-3 border-t border-grayBlue-100 text-md font-bold text-gray-900 first:mt-0 first:pt-0 first:border-0">{b.text}</h3>;
    case 'p':
      return (
        <p className="text-sm leading-relaxed text-gray-800">
          <RichText text={b.text} />
        </p>
      );
    case 'steps':
      return (
        <ol className="flex flex-col gap-2">
          {b.items.map((s, i) => (
            <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-gray-800">
              <span className="flex-none w-6 h-6 rounded-full bg-blue-800 text-white text-2xs font-bold flex items-center justify-center">{i + 1}</span>
              <div className="min-w-0 pt-px">
                <Lines text={s} />
              </div>
            </li>
          ))}
        </ol>
      );
    case 'list':
      return (
        <ul className="flex flex-col gap-1.5 pl-5 list-disc marker:text-blue-700 text-sm leading-relaxed text-gray-800">
          {b.items.map((s, i) => (
            <li key={i}>
              <Lines text={s} />
            </li>
          ))}
        </ul>
      );
    case 'figure':
      return <Figure src={b.src} caption={b.caption} marks={b.marks} />;
    case 'tip':
      return (
        <Notice
          tone={b.tone}
          items={b.items.map((s, i) => (
            <RichText key={i} text={s} />
          ))}
        />
      );
    case 'code':
      return (
        // 짧은 코드 아래가 비지 않게 — 출력 패널용 최소 높이를 걷는다
        <div className="flex flex-col gap-1.5 [&_.code]:min-h-0">
          {b.title && <span className="text-2xs font-semi text-gray-700">{b.title}</span>}
          <CodeBlock code={b.code} />
        </div>
      );
    case 'live':
      return b.render();
    case 'table':
      return (
        <>
          {/* 모바일 — 행마다 카드 (첫 칸 = 제목, 나머지는 "머리글: 내용"). 좁은 칸에서 글자 단위로 쪼개지지 않게 */}
          <div className="flex flex-col gap-2 md:hidden">
            {b.rows.map((r, i) => (
              <div key={i} className="flex flex-col gap-1 rounded-lg border border-grayBlue-200 px-3 py-2 text-xs leading-relaxed">
                <b className="font-semi text-gray-900">
                  <RichText text={r[0]} />
                </b>
                {r.slice(1).map((c, j) =>
                  c ? (
                    <div key={j} className="break-words">
                      {b.head[j + 1] && <span className="mr-1 text-2xs text-gray-500">{b.head[j + 1]}</span>}
                      <RichText text={c} />
                    </div>
                  ) : null,
                )}
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto scrollbar-thin">
            <table className={cn('plain-table w-full text-xs')}>
              <thead>
                <tr>
                  {b.head.map((h) => (
                    <th key={h} className="whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((c, j) => (
                      <td key={j} className={cn('align-top leading-relaxed', j === 0 && 'whitespace-nowrap font-semi text-gray-900')}>
                        <RichText text={c} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      );
  }
}
