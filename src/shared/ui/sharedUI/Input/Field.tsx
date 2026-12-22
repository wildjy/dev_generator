import type { ReactNode } from 'react';
import { cn } from '../common/cn';
import { SubTitle } from '../Title/SubTitle';

/** 라벨 + 입력 + 도움말 */
export function Field({ label, hint, children, addClass }: { label: string; hint?: ReactNode; children: ReactNode; addClass?: string }) {
  return (
    <div className={cn('flex flex-col gap-1 min-w-0', addClass)}>
      <span className="text-2xs md:text-2xs lg:text-2xs text-gray-700 font-semi">{label}</span>
      {children}
      {hint && (
        <SubTitle tag="div" addClass="mt-0 text-2xs md:text-2xs lg:text-2xs">
          {hint}
        </SubTitle>
      )}
    </div>
  );
}
