/**
 * 선 아이콘 (공통) — 24×24 viewBox 의 path 하나, 글자색(currentColor)을 따른다.
 * 헤더(설명서 · 다크 · 메뉴) · 목록 행 버튼(가이드 · 위 · 아래 · 빼기) · 맨 위로 버튼이 같이 쓴다.
 * 새 아이콘은 여기 ICON 에 path 를 더해 쓴다 (화면 파일에 svg 를 따로 그리지 않는다).
 */
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../sharedUI/common/cn';

export const ICON = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  sun: 'M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m11.32 0 1.41 1.41M4.93 4.93l1.41 1.41M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z',
  /** 펼친 책 — 설명서 · 사용 가이드 */
  book: 'M12 6.5C10.5 5 8 4.5 4 4.5v14c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-14c-4 0-6.5.5-8 2Zm0 0v14',
  up: 'M12 19V5m-6 6 6-6 6 6',
  down: 'M12 5v14m-6-6 6 6 6-6',
  close: 'M6 6l12 12M18 6 6 18',
  /** 맨 위로 — 위 막대 + 화살표 */
  top: 'M5 4h14M12 20V9m-6 6 6-6 6 6',
} as const;
export type IconName = keyof typeof ICON;

export const iconVariants = cva('shrink-0', {
  variants: {
    size: { xs: 'w-3.5 h-3.5', sm: 'w-4 h-4', md: 'w-5 h-5' },
  },
  defaultVariants: { size: 'md' },
});

/** 아이콘 하나 (장식 — 뜻은 감싼 버튼의 aria-label 로) */
export function Icon({ name, size, addClass }: { name: IconName; addClass?: string } & VariantProps<typeof iconVariants>) {
  return (
    <svg viewBox="0 0 24 24" className={cn(iconVariants({ size }), addClass)} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICON[name]} />
    </svg>
  );
}
