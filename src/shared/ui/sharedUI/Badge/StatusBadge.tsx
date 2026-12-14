import { cn } from '../common/cn';
import { cva, VariantProps } from 'class-variance-authority';

const statusBadgeStyle = cva(
  // 굵기는 bold variant 가 정한다 — tailwind-merge 가 font-md 를 굵기로 인식하지 못해 base 에 두면 font-bold 와 함께 남는다
  'inline-flex shrink-0 items-center rounded-md px-1.5',
  {
    variants: {
      tone: {
        blue: 'bg-blue-800/10 text-blue-800', // 신규 · 제공 · 판매중
        gray: 'bg-gray-100 text-gray-500', // 미제공 · 결제완료
        teal: 'bg-[#DAEBF0] text-[#2E7C93]', // 유지
        amber: 'bg-[#FFF4E0] text-[#B26B00]', // 이탈
        red: 'bg-red-90 text-red-30', // 불합격 · 경고
      },
      size: {
        sm: 'py-0.5 text-3xs md:text-2xs',
        md: 'py-1 text-2xs',
        lg: 'py-1 text-2xs sm:rounded-lg sm:px-2 sm:text-xs',
      },
      bold: {
        true: 'font-bold',
        false: 'font-md',
      },
    },
    defaultVariants: {
      tone: 'blue',
      size: 'md',
      bold: false,
    },
  },
);

interface StatusBadgeProps extends VariantProps<typeof statusBadgeStyle> {
  children: React.ReactNode;
  /** 바깥 여백·정렬 등 놓이는 자리에 맞춘 클래스 */
  addClass?: string;
}

/** 제공·미제공, 판매중·결제완료, 추천처럼 짧은 상태를 알리는 뱃지 */
export function StatusBadge({
  tone,
  size,
  bold,
  addClass,
  children,
}: StatusBadgeProps) {
  return (
    <span className={cn(statusBadgeStyle({ tone, size, bold }), addClass)}>
      {children}
    </span>
  );
}
