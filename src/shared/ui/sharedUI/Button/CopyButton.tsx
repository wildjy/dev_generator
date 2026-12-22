import { useEffect, useState } from 'react';
import { copyText } from '@/shared/lib/io';
import { cn } from '../common/cn';
import { Button } from './Button';

/** 복사 버튼 — 누르면 클립보드에 복사하고 잠깐 "복사됨 ✓" / "복사 실패" 를 보인 뒤 돌아간다 (작은 보조 버튼 모양) */
export function CopyButton({ text, label = '복사', addClass }: { text: string | (() => string); label?: string; addClass?: string }) {
  const [state, setState] = useState<'ok' | 'fail' | null>(null);
  useEffect(() => {
    if (!state) return;
    const t = setTimeout(() => setState(null), 1500);
    return () => clearTimeout(t);
  }, [state]);
  return (
    <Button size="auto" mode="quarter" addClass={cn('w-auto grow-0 bg-white h-7 text-2xs', addClass)} onClick={async () => setState((await copyText(typeof text === 'function' ? text() : text)) ? 'ok' : 'fail')}>
      {state === 'ok' ? '복사됨 ✓' : state === 'fail' ? '복사 실패' : label}
    </Button>
  );
}
