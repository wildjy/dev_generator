import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode } from 'swiper/modules';
import type { Swiper as SwiperClass } from 'swiper';
import 'swiper/css';
import 'swiper/css/free-mode';
import { MOBILE_QUERY, useMediaQuery } from '@/shared/lib/useMediaQuery';
import { cn } from '../common/cn';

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
