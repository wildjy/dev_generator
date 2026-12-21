/** 스크롤 위치에 맞춰 목차에서 지금 읽는 장을 표시 · 목차에서 고른 장으로 이동 */
import { useEffect, useRef, useState } from 'react';
import { headerHeightPx, headerShownPx } from '@/shared/lib/useHideOnScroll';

export interface ChapterOffsets {
  /** 화면 위에 덮여 있는 높이 — 그 아래 줄을 지난 장이 "지금 읽는 장" (기본: 보이는 헤더) */
  coveredTop?: () => number;
  /** 장으로 이동할 때 위에 비울 높이 (기본: 헤더 + 16) */
  jumpOffset?: () => number;
  /** 이동을 시작할 때 true, 자리를 잡고 끝나면 false */
  onJumping?: (on: boolean) => void;
}

export function useActiveChapter(ids: string[], idPrefix: string, offsets: ChapterOffsets = {}) {
  const [active, setActive] = useState(ids[0] ?? '');
  // 매 렌더 새로 만든 함수여도 스크롤 감시를 다시 걸지 않게
  const ref = useRef(offsets);
  ref.current = offsets;
  const jumpSeq = useRef(0);
  useEffect(() => {
    const onScroll = () => {
      const top = (ref.current.coveredTop?.() ?? headerShownPx()) + 24;
      let cur = ids[0] ?? '';
      for (const id of ids) {
        const el = document.getElementById(`${idPrefix}-${id}`);
        if (el && el.getBoundingClientRect().top - top <= 1) cur = id;
      }
      // 맨 아래까지 내리면 마지막 장
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) cur = ids[ids.length - 1] ?? cur;
      setActive(cur);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [ids, idPrefix]);

  const jump = (id: string) => {
    const el = document.getElementById(`${idPrefix}-${id}`);
    if (!el) return;
    setActive(id);
    const max = () => document.documentElement.scrollHeight - window.innerHeight;
    const target = () => Math.min(max(), Math.max(0, el.getBoundingClientRect().top + window.scrollY - (ref.current.jumpOffset?.() ?? headerHeightPx() + 16)));
    const seq = ++jumpSeq.current;
    ref.current.onJumping?.(true);
    window.scrollTo({ top: target(), behavior: 'smooth' });
    // 지나가며 그려진 이미지(lazy)가 높이를 늘려 목표가 밀리면 — 스크롤이 멈춘 뒤 다시 맞춘다 (최대 6번)
    let tries = 0;
    let lastY = -1;
    let still = 0;
    const settle = () => {
      if (seq !== jumpSeq.current) return; // 다른 이동이 시작됨
      const y = window.scrollY;
      still = Math.abs(y - lastY) < 1 ? still + 1 : 0;
      lastY = y;
      if (still < 8) return void requestAnimationFrame(settle);
      if (Math.abs(target() - y) > 2 && tries++ < 6) {
        still = 0;
        window.scrollTo({ top: target() });
        return void requestAnimationFrame(settle);
      }
      ref.current.onJumping?.(false);
    };
    requestAnimationFrame(settle);
  };
  return { active, jump };
}
