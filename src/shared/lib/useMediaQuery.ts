import { useEffect, useState } from 'react';

/** 좌우 분할이 한 줄로 쌓이는 넓이 (`.split` 의 @media 와 같은 값) */
export const STACKED_QUERY = '(max-width: 1100px)';
/**
 * 모바일 = Tailwind md(768px) 미만 — 폴더블 · 큰 휴대폰도 모바일로 본다.
 * 화면 너비로 나누는 클래스는 `md:` 로 쓴다 (기본 = 모바일, `md:` = 태블릿 · PC). `sm:`(480px)은 sharedUI 크기 되돌리기에만.
 */
export const MOBILE_QUERY = '(max-width: 767px)';
/** 문서 화면(설명서 · 패턴 가이드)의 왼쪽 목차, 모듈 조립 레이아웃의 목록 · 격자 · 설정이 위아래로 쌓이는 넓이 — Tailwind lg(1024px) 미만 */
export const DOC_STACKED_QUERY = '(max-width: 1023px)';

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
