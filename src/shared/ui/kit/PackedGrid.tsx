import { Children, type ReactElement, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { useMediaQuery } from '@/shared/lib/useMediaQuery';

type Split = { /** 오른쪽 칸에 둘 번호 */ right: number[]; /** 아래에 가로로 가득 놓을 번호 */ full: number[] };
const GAP = 12; // gap-3
/** 이보다 많이 어긋나면 카드를 가로로 가득 놓아 본다 */
const LOOSE = 80;

/** 두 칸의 높이 차가 가장 작아지게 나눈다 — 차례는 칸 안에서 지키고, 첫 카드는 늘 왼쪽 */
function even(heights: number[], ids: number[]): { right: number[]; diff: number } {
  let best = { right: [] as number[], diff: Infinity };
  // 카드가 열 개 안쪽인 설정 묶음용 — 모든 경우를 견준다
  for (let bits = 1; bits < 2 ** (ids.length - 1); bits++) {
    const right = ids.filter((_, i) => i > 0 && (bits >> (i - 1)) & 1);
    const diff = Math.abs(ids.reduce((t, i) => t + (right.includes(i) ? -1 : 1) * (heights[i] + GAP), 0));
    if (diff < best.diff) best = { right, diff };
  }
  return best;
}
export function splitCards(heights: number[]): Split {
  const ids = heights.map((_, i) => i);
  if (ids.length < 2) return { right: [], full: ids };
  let best = { ...even(heights, ids), full: [] as number[] };
  if (best.diff <= LOOSE) return best;
  if (ids.length === 2) return { right: [], full: ids };
  // 뒤쪽 카드부터 하나를 빼 본다
  for (const one of [...ids].reverse()) {
    const rest = even(heights, ids.filter((i) => i !== one));
    if (rest.diff < best.diff) best = { ...rest, full: [one] };
    if (best.diff <= LOOSE) break;
  }
  return best;
}

/**
 * 높이가 제각각인 카드를 빈 곳 없이 두 칸으로 놓는 격자 (1280px 미만은 한 칸, 카드가 하나면 가득).
 * 칸마다 마지막 카드가 늘어나 끝 선이 맞고, 차이가 크면 카드 하나를 아래에 가로로 가득 놓는다.
 * 카드 안을 고치는 동안에는 자리를 옮기지 않고, 초점이 밖으로 나가면 다시 정렬한다.
 * 카드는 높이가 늘어날 수 있는 요소 하나여야 한다.
 */
export function PackedGrid({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const wide = useMediaQuery('(min-width: 1280px)');
  const cards = Children.toArray(children) as ReactElement[];
  const keys = cards.map((c) => String(c.key));
  const id = keys.join('|');
  const [split, setSplit] = useState<{ right: string[]; full: string[] }>({ right: [], full: [] });
  const two = wide && cards.length > 1;

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !two) return;
    const order = id.split('|');
    const pack = () => {
      if (!el.clientWidth) return; // 다른 단계에 가려져 있을 때
      const heights = order.map((k) => {
        const card = [...el.querySelectorAll<HTMLElement>('[data-pack]')].find((x) => x.dataset.pack === k)?.firstElementChild;
        const last = card?.lastElementChild;
        // 늘어난 카드도 내용 높이로 잰다
        return card && last ? last.getBoundingClientRect().bottom - card.getBoundingClientRect().top + parseFloat(getComputedStyle(card).paddingBottom) : 0;
      });
      const n = splitCards(heights);
      const next = { right: n.right.map((i) => order[i]), full: n.full.map((i) => order[i]) };
      setSplit((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    };
    const rest = () => {
      if (!el.contains(document.activeElement)) pack();
    };
    let timer = 0;
    // 밖을 누르는 도중에 자리가 바뀌어 헛누르지 않게 조금 뒤에
    const leave = () => {
      clearTimeout(timer);
      timer = window.setTimeout(rest, 250);
    };
    pack();
    const watch = new ResizeObserver(rest);
    watch.observe(el);
    el.addEventListener('focusout', leave);
    return () => {
      clearTimeout(timer);
      watch.disconnect();
      el.removeEventListener('focusout', leave);
    };
  }, [id, two]);

  const column = (list: ReactElement[]) => (
    <div className="flex min-w-0 flex-col gap-3">
      {list.map((c) => (
        <div key={c.key} data-pack={String(c.key)} className="flex min-w-0 flex-col last:grow [&>*]:grow">
          {c}
        </div>
      ))}
    </div>
  );
  const at = (c: ReactElement) => (!two ? 'left' : split.full.includes(String(c.key)) ? 'full' : split.right.includes(String(c.key)) ? 'right' : 'left');
  const pick = (where: string) => cards.filter((c) => at(c) === where);
  const [left, right, full] = [pick('left'), pick('right'), pick('full')];
  return (
    <div ref={root} data-packed className="flex flex-col gap-3">
      {left.length > 0 && (
        <div className={right.length ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
          {column(left)}
          {right.length > 0 && column(right)}
        </div>
      )}
      {full.length > 0 && column(full)}
    </div>
  );
}
