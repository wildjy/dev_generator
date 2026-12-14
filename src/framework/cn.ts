import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tailwind.config.ts 에 추가한 글자 크기 · 굵기 이름을 알려 주어야 충돌 정리가 정확하다
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['3xs', '2xs', 'md'] }],
      'font-weight': [{ font: ['md', 'semi'] }],
    },
  },
});

/** 조건부 클래스 결합 + Tailwind 충돌 클래스 정리 */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
