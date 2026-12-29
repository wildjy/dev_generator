import { useEffect, useState } from 'react';
import { cva } from 'class-variance-authority';
import type { PageGuide } from '@/features/module-codegen';

type Kind = 'frame' | 'area' | 'item' | 'col';
interface Box {
  kind: Kind;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
const boxVariants = cva('absolute', {
  variants: { kind: { frame: 'border-2 border-dotted border-amber-500', area: 'border-2 border-dashed border-blue-600', item: 'border border-red-600', col: 'bg-blue-600/10' } },
});
/** 이름표 — 겹치지 않게 종류마다 다른 모서리에 */
const labelVariants = cva('absolute max-w-full truncate px-1 text-[10px] font-semibold leading-4 text-white', {
  variants: { kind: { frame: 'right-0 top-0 bg-amber-600', area: 'bottom-0 left-0 bg-blue-600', item: 'left-0 top-0 bg-red-600', col: '' } },
});

/** 공통 틀 — 생성 코드의 요소로 찾는다 */
const FRAME: [string, string][] = [['[role=region][aria-label^="공지"]', '띠 공지'], ['nav[aria-label="플로팅 버튼"]', '플로팅 버튼'], ['header', '헤더'], ['footer', '푸터'], ['[data-bottom-menu]', '하단 메뉴'], ['nav[aria-label$="하위 메뉴"]', '옆 메뉴']];

function measure(guide: PageGuide | undefined): Box[] {
  const out: Box[] = [];
  const add = (kind: Kind, label: string, r: DOMRect) => {
    if (r.width && r.height) out.push({ kind, label, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
  };
  const main = document.querySelector('main');
  // 페이지 격자 — 영역 수가 같은 첫 격자
  const grid = guide?.areas.length ? [...(main?.querySelectorAll('div.grid') ?? [])].find((g) => g.children.length === guide.areas.length) : undefined;
  if (guide && grid) {
    const r = grid.getBoundingClientRect();
    if (window.innerWidth >= guide.from) {
      // 12칸 — 홀수 칸만 칠해 칸 경계를 보인다
      for (let i = 0; i < 12; i += 2) add('col', '', new DOMRect(r.left + (r.width / 12) * i, r.top, r.width / 12, r.height));
    }
    guide.areas.forEach((a, i) => {
      add('area', a.label, grid.children[i].getBoundingClientRect());
      a.items.forEach((label, k) => {
        const el = grid.children[i].children[k];
        if (el) add('item', label, el.getBoundingClientRect());
      });
    });
  }
  for (const [selector, label] of FRAME) {
    // 본문 안의 header 영역과 헷갈리지 않게
    const el = [...document.querySelectorAll(selector)].find((x) => !main?.contains(x) || selector.startsWith('nav'));
    if (el && getComputedStyle(el).visibility !== 'hidden') add('frame', label, el.getBoundingClientRect());
  }
  return out;
}

/** 레이아웃 가이드 라인 — 화면마다 자리를 다시 재어 스크롤 · 반응형 · 늦게 온 응답을 따라간다. 누르기는 아래 화면으로 지나간다 */
export function GuideLines({ guide }: { guide: PageGuide | undefined }) {
  const [boxes, setBoxes] = useState<Box[]>([]);
  useEffect(() => {
    let id = 0;
    let last = '';
    const loop = () => {
      const next = measure(guide);
      const key = JSON.stringify(next);
      if (key !== last) setBoxes(next);
      last = key;
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [guide]);
  return (
    <div aria-hidden data-guide className="pointer-events-none fixed inset-0 z-[999] overflow-hidden">
      {boxes.map((b, i) => (
        <div key={i} data-guide-kind={b.kind} className={boxVariants({ kind: b.kind })} style={{ left: b.x, top: b.y, width: b.w, height: b.h }}>
          {b.label && <span className={labelVariants({ kind: b.kind })}>{b.label}</span>}
        </div>
      ))}
    </div>
  );
}
