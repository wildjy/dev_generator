import { useEffect, useState } from 'react';
import { cva } from 'class-variance-authority';
import type { PageGuide } from '@/features/module-codegen';

type Kind = 'frame' | 'area' | 'item' | 'col' | 'pad' | 'ruler';
interface Box {
  kind: Kind;
  label: string;
  /** 둘째 줄 — 실제 크기 · 여백 */
  size?: string;
  /** 여백 두께 [위, 오른쪽, 아래, 왼쪽] — 그만큼 칠한다 */
  edge?: number[];
  x: number;
  y: number;
  w: number;
  h: number;
}
const boxVariants = cva('absolute', {
  variants: { kind: { frame: 'border-2 border-dotted border-amber-500', area: 'border-2 border-dashed border-blue-600', item: 'border border-red-600', col: 'bg-blue-600/10', pad: 'border-solid border-green-600/30', ruler: '' } },
});
/** 이름표 — 겹치지 않게 종류마다 다른 모서리에 */
const labelVariants = cva('absolute max-w-full truncate px-1 text-[10px] font-semibold leading-4 text-white', {
  variants: { kind: { frame: 'right-0 top-0 bg-amber-600', area: 'bottom-0 left-0 bg-blue-600', item: 'left-0 top-0 bg-red-600', col: '', pad: '', ruler: '' } },
});

/** 10px 눈금 — 50px 마다 진하게 */
const line = (dir: string, alpha: number) => `linear-gradient(to ${dir}, rgb(37 99 235 / ${alpha}) 1px, transparent 1px)`;
const RULER = { backgroundImage: [line('right', 0.45), line('bottom', 0.45), line('right', 0.16), line('bottom', 0.16)].join(), backgroundSize: '50px 50px, 50px 50px, 10px 10px, 10px 10px' };

const px = (n: string) => Math.round(parseFloat(n) || 0);
/** 실제 크기와 안쪽 여백 · 여백을 뺀 내용 자리 */
function sizeOf(el: Element) {
  const r = el.getBoundingClientRect();
  const c = getComputedStyle(el);
  const edge = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(px);
  const [w, h] = [Math.round(r.width), Math.round(r.height)];
  const line = [c.borderTopWidth, c.borderRightWidth, c.borderBottomWidth, c.borderLeftWidth].map(px);
  const inner = `${w - edge[1] - edge[3] - line[1] - line[3]} × ${h - edge[0] - edge[2] - line[0] - line[2]}`;
  const pad = edge.every((n) => n === edge[0]) ? String(edge[0]) : edge.join(' ');
  return { edge, text: `${w} × ${h}px${edge.some(Boolean) ? ` · 여백 ${pad} · 내용 ${inner}` : ''}` };
}

/** 공통 틀 — 생성 코드의 요소로 찾는다 */
const FRAME: [string, string][] = [['[role=region][aria-label^="공지"]', '띠 공지'], ['nav[aria-label="플로팅 버튼"]', '플로팅 버튼'], ['header', '헤더'], ['footer', '푸터'], ['[data-bottom-menu]', '하단 메뉴'], ['nav[aria-label$="하위 메뉴"]', '옆 메뉴']];

function measure(guide: PageGuide | undefined, ruler: boolean): Box[] {
  const out: Box[] = [];
  const add = (kind: Kind, label: string, r: DOMRect, more?: Pick<Box, 'size' | 'edge'>) => {
    if (r.width && r.height) out.push({ kind, label, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), ...more });
  };
  const main = document.querySelector('main');
  // 페이지 격자 — 영역 수가 같은 첫 격자
  const grid = guide?.areas.length ? [...(main?.querySelectorAll('div.grid') ?? [])].find((g) => g.children.length === guide.areas.length) : undefined;
  if (guide && grid) {
    const r = grid.getBoundingClientRect();
    if (ruler) add('ruler', '', r);
    if (window.innerWidth >= guide.from) {
      // 12칸 — 홀수 칸만 칠해 칸 경계를 보인다
      for (let i = 0; i < 12; i += 2) add('col', '', new DOMRect(r.left + (r.width / 12) * i, r.top, r.width / 12, r.height));
    }
    guide.areas.forEach((a, i) => {
      const area = grid.children[i];
      const { rowGap } = getComputedStyle(area);
      add('area', a.label, area.getBoundingClientRect(), { size: `${sizeOf(area).text} · 간격 ${px(rowGap)}` });
      a.items.forEach((label, k) => {
        const el = grid.children[i].children[k];
        if (!el) return;
        const { edge, text } = sizeOf(el);
        if (edge.some(Boolean)) add('pad', '', el.getBoundingClientRect(), { edge });
        add('item', label, el.getBoundingClientRect(), { size: text });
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
export function GuideLines({ guide, ruler }: { guide: PageGuide | undefined; /** 10px 눈금도 */ ruler: boolean }) {
  const [boxes, setBoxes] = useState<Box[]>([]);
  useEffect(() => {
    let id = 0;
    let last = '';
    const loop = () => {
      const next = measure(guide, ruler);
      const key = JSON.stringify(next);
      if (key !== last) setBoxes(next);
      last = key;
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [guide, ruler]);
  return (
    <div aria-hidden data-guide className="pointer-events-none fixed inset-0 z-[999] overflow-hidden">
      {boxes.map((b, i) => (
        <div key={i} data-guide-kind={b.kind} className={boxVariants({ kind: b.kind })} style={{ left: b.x, top: b.y, width: b.w, height: b.h, ...(b.kind === 'ruler' && RULER), ...(b.edge && { borderWidth: b.edge.map((n) => `${n}px`).join(' ') }) }}>
          {b.label && <span className={labelVariants({ kind: b.kind })}>{b.label}{b.size && <span className="block truncate font-normal">{b.size}</span>}</span>}
        </div>
      ))}
    </div>
  );
}
