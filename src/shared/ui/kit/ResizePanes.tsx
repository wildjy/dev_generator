import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useRef, useState } from 'react';
import { cn } from '../sharedUI/common/cn';

export interface PaneWidths {
  left: number;
  right: number;
}
type Side = keyof PaneWidths;
/** 화살표 한 번에 움직이는 너비 (px) */
const STEP = 16;

/**
 * 세 칸 화면 (왼쪽 | 가운데 | 오른쪽) — 1024px 부터 사이의 줄을 끌어 양옆 너비를 바꾼다. 좁은 화면은 위아래로 쌓인다.
 * 줄은 키보드로도 움직이고(← →) 두 번 누르면 그 칸만 처음 너비로. 가운데가 사라지지 않게 양옆은 전체의 비율(share)을 넘지 않는다.
 */
export function ResizePanes({ left, center, right, value, basic, limits, share = { left: 0.3, right: 0.45 }, labels, onChange }: { left: ReactNode; center: ReactNode; right: ReactNode; value: PaneWidths; /** 처음 너비 */ basic: PaneWidths; limits: Record<Side, [min: number, max: number]>; share?: PaneWidths; /** 줄의 이름 (화면 낭독기 · 도움말) */ labels: Record<Side, string>; /** 끌기를 마쳤을 때 */ onChange: (n: PaneWidths) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<PaneWidths | null>(null);
  const drag = useRef<{ side: Side; x: number; from: number; /** 마지막으로 정한 너비 — 화면을 다시 그리기 전에 놓아도 잃지 않게 */ last?: PaneWidths } | null>(null);
  const now = draft ?? value;
  const fit = (side: Side, px: number) => {
    const [min, max] = limits[side];
    return Math.round(Math.max(min, Math.min(px, max, box.current!.clientWidth * share[side])));
  };
  /** 화면에 보이는 너비 — 창이 좁으면 정한 값보다 작다 */
  const shown = (side: Side) => fit(side, now[side]);
  const end = () => {
    if (drag.current?.last) onChange(drag.current.last);
    drag.current = null;
    setDraft(null);
  };
  const handle = (side: Side) => {
    const dir = side === 'left' ? 1 : -1;
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={labels[side]}
        aria-valuenow={now[side]}
        aria-valuemin={limits[side][0]}
        aria-valuemax={limits[side][1]}
        tabIndex={0}
        data-resize={side}
        title={`${labels[side]} — 끌어서 넓히거나 줄이기 (두 번 누르면 처음 너비)`}
        className="group hidden cursor-col-resize touch-none select-none items-center justify-center rounded focus:outline-none lg:flex"
        onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { side, x: e.clientX, from: shown(side) };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          d.last = { ...value, [d.side]: fit(d.side, d.from + (e.clientX - d.x) * dir) };
          setDraft(d.last);
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onDoubleClick={() => onChange({ ...value, [side]: basic[side] })}
        onKeyDown={(e: KeyboardEvent) => {
          const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          onChange({ ...value, [side]: fit(side, shown(side) + d * dir * STEP) });
        }}
      >
        <span className={cn('h-12 w-1 rounded-full bg-blue-300 transition-colors group-hover:bg-blue-800 group-focus-visible:bg-blue-800', drag.current?.side === side && 'bg-blue-800')} />
      </div>
    );
  };
  return (
    <div
      ref={box}
      style={{ '--pane-l': `min(${now.left}px, ${share.left * 100}%)`, '--pane-r': `min(${now.right}px, ${share.right * 100}%)` } as CSSProperties}
      className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[var(--pane-l)_1rem_minmax(0,1fr)_1rem_var(--pane-r)] lg:grid-rows-[minmax(0,1fr)] lg:gap-0"
    >
      {left}
      {handle('left')}
      {center}
      {handle('right')}
      {right}
    </div>
  );
}
