/** 스크롤 위치에 맞춰 목차에서 지금 읽는 장을 표시 */
import { useEffect, useState } from 'react';

export function useActiveChapter(ids: string[], idPrefix: string) {
  const [active, setActive] = useState(ids[0] ?? '');
  useEffect(() => {
    const onScroll = () => {
      const top = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-header-h')) || 59) + 24;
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
    // 헤더 높이만큼은 섹션의 scroll-margin-top 으로 비운다
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return { active, jump };
}
