import { Fragment, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { cva } from 'class-variance-authority';
import { cn, Icon } from '@/shared/ui';
import type { Drag, Plan } from '../lib/canvas';
import { toPage } from '../lib/canvas';
import { isDialog } from '../model/modules';
import { type Area, COLS, FINE, type ModuleItem, type Rect } from '../model/types';
import { itemLabel } from './itemLabel';

/** 캔버스 한 칸의 높이 (px, 100% 로 볼 때) — 실제 페이지에서는 4rem */
export const ROW_PX = 36;

const placeIn = (rowPx: number) => (r: Rect) => ({ left: `${((r.x - 1) / COLS) * 100}%`, width: `${(r.w / COLS) * 100}%`, top: (r.y - 1) * rowPx, height: r.h * rowPx });

export const boxVariants = cva('absolute touch-none select-none focus:outline-none', {
  variants: {
    kind: {
      area: 'rounded-lg border-2 border-dashed border-blue-300 bg-white/60',
      item: 'flex flex-col justify-center overflow-hidden rounded-md border border-grayBlue-500 bg-white px-2 text-center shadow-sm',
    },
    active: { true: 'border-solid border-blue-800 ring-1 ring-blue-800', false: '' },
    error: { true: 'border-red-600', false: '' },
  },
});
const ghostVariants = cva('pointer-events-none absolute z-20 rounded-lg border-2', { variants: { ok: { true: 'border-blue-800 bg-blue-800/15', false: 'border-red-600 bg-red-600/15' } } });

/** 크기 조절 손잡이 — 오른쪽 아래. 가로 · 세로를 함께 바꾼다 */
function Handle({ label, onDown }: { label: string; onDown: (e: ReactPointerEvent) => void }) {
  return (
    <span role="presentation" title={label} data-handle onPointerDown={onDown} className="absolute bottom-0 right-0 z-10 flex h-5 w-5 cursor-nwse-resize touch-none items-end justify-end p-0.5">
      <span className="h-2.5 w-2.5 rounded-br border-b-2 border-r-2 border-blue-800" />
    </span>
  );
}

/** 가로 48칸 격자 — 빈 곳을 끌면 영역, 영역 · 모듈을 끌면 옮기기, 오른쪽 아래를 끌면 크기 */
export function Canvas({ boxRef, areas, picked, plan, errors, unit, rows, zoom, onDrag, onPick, onKey, onRemove }: { /** 모듈 지우기 */ onRemove: (id: string) => void; /** 보일 줄 수 */ rows: number; /** 보기 크기 (1 = 100%) */ zoom: number; /** 끌 때 맞추는 가로 칸 수 — 가는 줄을 이만큼마다 긋는다 */ unit: number; boxRef: RefObject<HTMLDivElement | null>; areas: Area[]; picked: string; plan: Plan | null; /** 고칠 것이 있는 모듈 id */ errors: Set<string>; onDrag: (d: (from: { x: number; y: number }) => Drag, e: ReactPointerEvent) => void; onPick: (id: string) => void; onKey: (e: KeyboardEvent, id: string, minW: number) => void }) {
  const rowPx = ROW_PX * zoom;
  const place = placeIn(rowPx);
  const start = (id: string, make: (from: { x: number; y: number }) => Drag) => (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onPick(id);
    onDrag(make, e);
  };
  const item = (a: Area, m: ModuleItem) => {
    const { label, sub, minW } = itemLabel(m);
    const box = place(toPage(a, m.at));
    const z = isDialog(m) ? 'z-20' : 'z-10';
    return (
      <Fragment key={m.id}>
        <div
          data-item={m.id}
          role="button"
          tabIndex={0}
          aria-pressed={picked === m.id}
          aria-label={`${label} 모듈 — ${m.at.w} × ${m.at.h}칸`}
          style={box}
          className={cn(boxVariants({ kind: 'item', active: picked === m.id, error: errors.has(m.id) }), isDialog(m) && 'border-dashed bg-blue-50 shadow-md', z, 'cursor-move')}
          onPointerDown={start(m.id, (from) => ({ kind: 'item', mode: 'move', id: m.id, from, minW }))}
          onKeyDown={(e) => onKey(e, m.id, minW)}
        >
          <b className="truncate text-xs text-gray-900">{label}</b>
          {m.at.h * rowPx > 34 && (
            <span className="truncate text-3xs text-gray-500">
              {sub ? `${sub} · ` : ''}
              {m.at.w} × {m.at.h}
            </span>
          )}
          <Handle label="끌어서 크기 바꾸기" onDown={start(m.id, (from) => ({ kind: 'item', mode: 'size', id: m.id, from, minW }))} />
        </div>
        {/* 상자(role=button) 안에 버튼을 넣지 않으려고 옆에 둔다. 한 줄 높이에서는 크기 손잡이를 비켜 왼쪽에 */}
        <button
          type="button"
          data-remove={m.id}
          title={`${label} 지우기`}
          aria-label={`${label} 모듈 지우기`}
          style={{ top: box.top, left: `calc(${((toPage(a, m.at).x - 1 + m.at.w) / COLS) * 100}% - ${box.height < 40 ? 41 : 21}px)`, height: Math.min(20, box.height) }}
          className={cn('absolute flex w-5 items-center justify-center rounded text-gray-500 hover:bg-red-600 hover:text-white focus-visible:bg-red-600 focus-visible:text-white', z)}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onRemove(m.id)}
        >
          <Icon name="close" addClass="h-3 w-3" />
        </button>
      </Fragment>
    );
  };
  return (
    <div
      ref={boxRef}
      data-canvas
      className="relative mx-auto overflow-hidden bg-[#e8edf5]"
      style={{
        width: `${zoom * 100}%`,
        height: rows * rowPx,
        backgroundImage: 'linear-gradient(to right, rgb(100 116 139 / .5) 1px, transparent 1px), linear-gradient(to right, rgb(100 116 139 / .18) 1px, transparent 1px), linear-gradient(to bottom, rgb(100 116 139 / .28) 1px, transparent 1px)',
        backgroundSize: `${(100 / COLS) * FINE}% 100%, ${(100 / COLS) * unit}% 100%, 100% ${rowPx}px`,
        // 세로줄은 칸 너비를 백분율로 반복한다. 진한 줄은 네 칸마다 — 여기에 맞추면 생성 코드가 12칸 격자로 짧아진다
        backgroundRepeat: 'repeat',
        cursor: 'crosshair',
      }}
      onPointerDown={(e) => {
        // 손가락은 스크롤에 써야 하므로 빈 곳에서 그리지 않는다 ("영역 추가" 로)
        if (e.button !== 0 || e.pointerType === 'touch') return;
        onPick('');
        onDrag((from) => ({ kind: 'draw', from }), e);
      }}
    >
      {areas.map((a) => (
        <div
          key={a.id}
          data-area={a.id}
          role="button"
          tabIndex={0}
          aria-pressed={picked === a.id}
          aria-label={`${a.name || '영역'} — ${a.at.w} × ${a.at.h}칸`}
          style={place(a.at)}
          className={cn(boxVariants({ kind: 'area', active: picked === a.id }), 'cursor-move')}
          onPointerDown={start(a.id, (from) => ({ kind: 'area', mode: 'move', id: a.id, from }))}
          onKeyDown={(e) => onKey(e, a.id, 1)}
        >
          <span className="absolute bottom-0.5 left-1.5 max-w-[70%] truncate text-3xs font-semi text-blue-800">
            {a.name || '이름 없음'} · {a.at.w} × {a.at.h}
          </span>
          <Handle label="끌어서 영역 크기 바꾸기" onDown={start(a.id, (from) => ({ kind: 'area', mode: 'size', id: a.id, from }))} />
        </div>
      ))}
      {areas.flatMap((a) => a.items.map((m) => item(a, m)))}
      {plan && <div data-ghost={plan.areas ? 'ok' : 'no'} className={ghostVariants({ ok: !!plan.areas })} style={place(plan.rect)} />}
      {!areas.length && !plan && <p className="pointer-events-none absolute inset-x-0 top-40 px-6 text-center text-sm text-gray-500">위의 시작 틀이나 "영역 추가" 를 누르세요. 마우스로는 빈 곳을 끌어 그릴 수도 있습니다.</p>}
    </div>
  );
}
