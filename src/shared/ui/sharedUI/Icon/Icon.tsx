/**
 * 아이콘 (공통) — 24×24 viewBox, 글자색(currentColor)을 따른다 (라이트 · 다크 · 버튼 색 그대로).
 * 값이 글자면 선 path 하나, 배열이면 여러 겹(IconPart — 채움 · 투명도)으로 그린다 (배지형 등 꾸민 아이콘).
 * 헤더(설명서 · 다크 · 메뉴) · 목록 행 버튼(가이드 · 위 · 아래 · 빼기) · 맨 위로 · 진행 버튼이 같이 쓴다.
 * 새 아이콘은 여기 ICON 에 더해 쓴다 (화면 파일에 svg 를 따로 그리지 않는다). 목록은 docs/architecture.md "아이콘 목록" 에도 적는다.
 * 버튼 글자 옆에 붙일 때는 IconLabel (글자 · 아이콘 간격 · 세로 맞춤 공통).
 */
import type { ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../common/cn';

/** 여러 겹 아이콘의 한 겹 — fill 이면 채움(선 없음), 아니면 선. opacity 로 옅게 */
export interface IconPart {
  d: string;
  fill?: boolean;
  opacity?: number;
}

export const ICON = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  sun: 'M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m11.32 0 1.41 1.41M4.93 4.93l1.41 1.41M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z',
  /** 펼친 책 — 설명서 · 사용 가이드 */
  folder: 'M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5Z',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2.5-11.2a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.7v.3m0 2.8v.2',
  book: 'M12 6.5C10.5 5 8 4.5 4 4.5v14c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-14c-4 0-6.5.5-8 2Zm0 0v14',
  up: 'M12 19V5m-6 6 6-6 6 6',
  down: 'M12 5v14m-6-6 6 6 6-6',
  close: 'M6 6l12 12M18 6 6 18',
  /** 맨 위로 — 위 막대 + 화살표 */
  top: 'M5 4h14M12 20V9m-6 6 6-6 6 6',
  /** 진행 → (버튼 · 링크의 다음 단계 — 글자 ▶ 대신) — 앞의 옅은 짧은 선(움직임) + 몸통 + 화살촉 */
  arrow: [{ d: 'M3.5 12h2', opacity: 0.45 }, { d: 'M8.5 12h11' }, { d: 'M14 6.5l5.5 5.5-5.5 5.5' }],
  /** 겹친 꺾쇠 » (더 보기 · 건너뛰기) — 앞 꺾쇠를 옅게 */
  chevrons: [{ d: 'M5.5 6.5 11 12l-5.5 5.5', opacity: 0.5 }, { d: 'M12.5 6.5 18 12l-5.5 5.5' }],
  /** 꺾쇠 ‹ · › (방향 — 앞 · 뒤로 옮기기) */
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
} as const satisfies Record<string, string | readonly IconPart[]>;
export type IconName = keyof typeof ICON;
/** 아이콘 이름 목록 (문서 · 점검용) */
export const ICON_NAMES = Object.keys(ICON) as IconName[];

export const iconVariants = cva('shrink-0', {
  variants: {
    size: { xs: 'w-3.5 h-3.5', sm: 'w-4 h-4', md: 'w-5 h-5', lg: 'w-6 h-6' },
  },
  defaultVariants: { size: 'md' },
});

/** 아이콘 하나 (장식 — 뜻은 감싼 버튼의 aria-label 로) */
export function Icon({ name, size, addClass }: { name: IconName; addClass?: string } & VariantProps<typeof iconVariants>) {
  const def: string | readonly IconPart[] = ICON[name];
  const parts: readonly IconPart[] = typeof def === 'string' ? [{ d: def }] : def;
  return (
    <svg viewBox="0 0 24 24" className={cn(iconVariants({ size }), addClass)} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {parts.map((p, i) => (
        <path key={i} d={p.d} fill={p.fill ? 'currentColor' : undefined} stroke={p.fill ? 'none' : undefined} opacity={p.opacity} />
      ))}
    </svg>
  );
}

/** 글자 + 아이콘 (버튼 · 링크 안) — at: 아이콘 위치(뒤 = 진행 → 자리, 앞 = 종류 표시). 작은 글자 링크는 size xs · sm */
export function IconLabel({ icon, children, at = 'end', size = 'md' }: { icon: IconName; children: ReactNode; at?: 'start' | 'end' } & VariantProps<typeof iconVariants>) {
  const i = <Icon name={icon} size={size} />;
  return (
    <span className="inline-flex items-center gap-1.5">
      {at === 'start' && i}
      {children}
      {at === 'end' && i}
    </span>
  );
}
