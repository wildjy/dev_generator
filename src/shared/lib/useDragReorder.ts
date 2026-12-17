/**
 * 목록 끌어서 순서 바꾸기 (공통) — 마우스 · 터치 · 펜을 포인터 이벤트 하나로.
 * HTML 드래그(draggable)는 터치에서 동작하지 않아 이것을 쓴다.
 *
 *   const drag = useDragReorder((from, to) => move(from, to));
 *   <li {...drag.itemProps(i)}>  <span {...drag.handleProps(i)}>⠿</span> … </li>
 *
 * 손잡이(handleProps)를 누른 채 움직이면 그 아래 항목(itemProps 의 data-reorder-index)이 놓을 자리가 되고,
 * 손을 떼면 onMove(잡은 자리, 놓을 자리). 손잡이는 touch-action: none 이라 끄는 동안 화면이 스크롤되지 않는다
 * (손잡이 밖을 밀면 보통 스크롤). 목록이 스크롤 상자 안이면 위 · 아래 끝 가까이에서 상자를 조금씩 스크롤한다.
 */
import { type PointerEvent, useRef, useState } from 'react';

const EDGE = 28;

export function useDragReorder(onMove: (from: number, to: number) => void) {
  const [from, setFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const overRef = useRef<number | null>(null);
  const end = () => {
    setFrom(null);
    setOver(null);
    overRef.current = null;
  };
  const handleProps = (i: number) => ({
    'data-reorder-handle': '',
    style: { touchAction: 'none' as const },
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setFrom(i);
      setOver(i);
      overRef.current = i;
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (from === null) return;
      const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-reorder-index]');
      if (hit) {
        const to = Number(hit.dataset.reorderIndex);
        overRef.current = to;
        setOver(to);
        // 스크롤 상자 끝 가까이면 그쪽으로 조금 스크롤
        const box = hit.parentElement;
        if (box && box.scrollHeight > box.clientHeight) {
          const r = box.getBoundingClientRect();
          if (e.clientY < r.top + EDGE) box.scrollTop -= 8;
          else if (e.clientY > r.bottom - EDGE) box.scrollTop += 8;
        }
      }
    },
    onPointerUp: () => {
      const to = overRef.current;
      if (from !== null && to !== null && to !== from) onMove(from, to);
      end();
    },
    onPointerCancel: end,
  });
  const itemProps = (i: number) => ({ 'data-reorder-index': i });
  return { from, over, dragging: from !== null, handleProps, itemProps };
}
