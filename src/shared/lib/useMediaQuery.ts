import { useEffect, useState } from 'react';

/** 좌우 분할이 한 줄로 쌓이는 넓이 (`.split` 의 @media 와 같은 값) */
export const STACKED_QUERY = '(max-width: 1100px)';
/** 모바일 (Tailwind sm 미만 — 이 프로젝트의 sm 은 480px, tailwind.config 의 screens) */
export const MOBILE_QUERY = '(max-width: 479px)';

/** CSS 미디어 쿼리가 맞는지 — 창 크기가 바뀌면 다시 그린다 */
export function useMediaQuery(query: string): boolean {
  const get = () => typeof window !== 'undefined' && window.matchMedia(query).matches;
  const [match, setMatch] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}
