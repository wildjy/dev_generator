/** 모바일 좌우 넘기기 — 칩 줄 (swiper) · 좌우 분할 화면 전환 */
import { Children, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode } from 'swiper/modules';
import type { Swiper as SwiperClass } from 'swiper';
import 'swiper/css';
import 'swiper/css/free-mode';
import { cn } from '../sharedUI/common/cn';
import { MOBILE_QUERY, STACKED_QUERY, useMediaQuery } from '@/shared/lib/useMediaQuery';

/**
 * 칩 줄 — 넓은 화면은 줄바꿈(flex-wrap), 모바일(md 미만)은 아래로 쌓지 않고 좌우로 넘긴다 (swiper freeMode).
 * role · aria 는 바깥 상자에 (예: radiogroup).
 */
export function ChipSwiper({
  children,
  addClass,
  gap = 8,
  active,
  ...aria
}: {
  children: ReactNode;
  addClass?: string;
  gap?: number;
  /** 이 순번의 칩이 보이게 넘긴다 (고른 칩이 화면 밖일 때) */
  active?: number;
  role?: string;
  'aria-label'?: string;
}) {
  const mobile = useMediaQuery(MOBILE_QUERY);
  const items = Children.toArray(children);
  const swiper = useRef<SwiperClass | null>(null);
  /** 넘길 칩이 남은 쪽 — 그 가장자리를 흐리게 (더 있다는 표시) */
  const [edge, setEdge] = useState({ start: false, end: false });
  const syncEdge = (sw: SwiperClass) => setEdge({ start: !sw.isBeginning, end: !sw.isEnd && !sw.isLocked });
  useEffect(() => {
    if (mobile && active !== undefined && active >= 0) swiper.current?.slideTo(Math.max(0, active - 1));
  }, [mobile, active]);
  if (!mobile) {
    return (
      <div className={cn('flex flex-wrap items-center', addClass)} style={{ gap }} {...aria}>
        {items}
      </div>
    );
  }
  return (
    <div
      className={cn('min-w-0 w-full', addClass)}
      style={
        edge.start || edge.end
          ? { maskImage: `linear-gradient(to right, ${edge.start ? 'transparent, black 20px' : 'black'}, ${edge.end ? 'black calc(100% - 28px), transparent' : 'black'})` }
          : undefined
      }
      {...aria}
    >
      <Swiper
        modules={[FreeMode]}
        freeMode
        slidesPerView="auto"
        spaceBetween={gap}
        onSwiper={(sw) => {
          swiper.current = sw;
          syncEdge(sw);
        }}
        onProgress={syncEdge}
        onResize={syncEdge}
        onUpdate={syncEdge}
        className="!mx-0 !overflow-hidden"
        data-chip-swiper
      >
        {items.map((c, i) => (
          <SwiperSlide key={i} className="!w-auto !flex items-center">
            {c}
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}

/**
 * 좌우 분할 화면 (입력 | 결과).
 * 넓은 화면은 그대로 두 칸(.split). 한 줄로 쌓이는 넓이(1100px 이하)에서는 한 번에 한 쪽만 보이고,
 * 위에 붙은 "입력 | 결과" 전환 줄로 바꾼다. showRightKey 가 바뀌면(출력 ▶ · 테스트 실행 ▶) 결과 쪽이 오른쪽에서 밀려 들어오며 맨 위로.
 * 입력으로 돌아가면 보던 위치로 되돌린다.
 */
/** 입력 | 결과 같은 전환 탭 하나 — 고른 탭은 파란 바탕, 아닌 탭은 흰 바탕 테두리 (툴바 · 내용과 구분되는 띠 위에 놓인다) */
export const segmentTabVariants = cva('flex-1 rounded-lg px-3 py-2 text-sm transition-colors', {
  variants: {
    active: {
      true: 'bg-blue-800 font-semi text-white shadow-sm',
      false: 'border border-grayBlue-200 bg-white text-gray-600 hover:border-blue-800 hover:text-blue-800',
    },
  },
  defaultVariants: { active: false },
});

export function SplitPanes({
  left,
  right,
  leftLabel,
  rightLabel,
  showRightKey,
  showLeftKey = 0,
  rightClass,
}: {
  left: ReactNode;
  right: ReactNode;
  leftLabel: ReactNode;
  rightLabel: ReactNode;
  /** 바뀔 때마다 결과 쪽으로 (0 = 처음) */
  showRightKey: number;
  /** 바뀔 때마다 입력 쪽으로 (예: 결과 화면의 "예시에서 불러오기" — 출력 ▶ 은 입력 쪽에 있으므로) */
  showLeftKey?: number;
  rightClass?: string;
}) {
  const stacked = useMediaQuery(STACKED_QUERY);
  const [pane, setPane] = useState<'left' | 'right'>('left');
  const [anim, setAnim] = useState('');
  const leftScroll = useRef(0);
  const go = (to: 'left' | 'right') => {
    if (to === pane) return;
    if (to === 'right') leftScroll.current = window.scrollY;
    setAnim(to === 'right' ? 'pane-in-right' : 'pane-in-left');
    setPane(to);
  };
  // 출력 · 실행 → 결과 쪽으로. 값이 지난번과 달라졌을 때만 — 처음 그릴 때(StrictMode 의 두 번 실행 포함)는 입력 쪽 그대로
  // (예: "API 연동" 의 결과 쪽에서 "실행 테스트 ▶" 로 오면 API 테스트는 설정부터, "테스트 실행 ▶" 을 눌러야 결과로)
  const lastRight = useRef(showRightKey);
  useEffect(() => {
    if (lastRight.current === showRightKey) return;
    lastRight.current = showRightKey;
    if (stacked) go('right');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showRightKey]);
  const lastLeft = useRef(showLeftKey);
  useEffect(() => {
    if (lastLeft.current === showLeftKey) return;
    lastLeft.current = showLeftKey;
    if (stacked) go('left');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLeftKey]);
  // 바뀐 쪽의 맨 위(결과) · 보던 위치(입력)로
  useLayoutEffect(() => {
    if (!stacked) return;
    window.scrollTo({ top: pane === 'right' ? 0 : leftScroll.current });
  }, [pane, stacked]);

  const tab = (id: 'left' | 'right', label: ReactNode) => (
    <button
      type="button"
      role="tab"
      aria-selected={pane === id}
      onClick={() => go(id)}
      className={segmentTabVariants({ active: pane === id })}
    >
      {label}
    </button>
  );
  // 넓은 화면 · 좁은 화면이 같은 구조를 쓴다 — 1100px 경계를 넘어도 입력 · 결과 화면이 다시 만들어지지 않아 화면 상태(고른 항목 · 입력 중 값)가 남는다
  return (
    <>
      {/* 입력 | 결과 전환 줄 — 툴바 바로 아래에 붙어 있다 (좁은 화면만) */}
      {stacked && (
        <div className="sticky top-[calc(var(--app-header-h,59px)+var(--page-toolbar-h,0px))] z-20 border-b border-grayBlue-200 bg-[#e8edf5] px-3 py-2 shadow-[0_2px_6px_rgba(15,23,42,0.08)] md:px-4">
          <div role="tablist" aria-label="입력 · 결과 전환" className="flex gap-2">
            {tab('left', leftLabel)}
            {tab('right', rightLabel)}
          </div>
        </div>
      )}
      <div className={cn('split', stacked && 'overflow-x-clip')}>
        <div className={cn('min-w-0', stacked && (pane === 'left' ? anim : 'hidden'))}>{left}</div>
        <div className={cn('min-w-0', rightClass, stacked && (pane === 'right' ? anim : 'hidden'))}>{right}</div>
      </div>
    </>
  );
}
