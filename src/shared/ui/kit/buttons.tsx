/** 버튼 — sharedUI Button 래퍼 */
import { type ComponentProps, useEffect, useState } from 'react';
import { copyText } from '@/shared/lib/io';
import { Button, ButtonLink } from '../sharedUI/Button';
import { cn } from '../sharedUI/common/cn';

type BtnProps = ComponentProps<typeof Button>;

/** 보조 버튼 (sharedUI Button · size auto) */
export function ToolButton({ addClass, mode = 'quarter', ...props }: BtnProps) {
  return <Button size="auto" mode={mode} addClass={cn('w-auto grow-0 bg-white', mode === 'primary' && 'bg-blue-800', addClass)} {...props} />;
}

/** 화면 이동 링크 — 보조 버튼 모양의 `<a>` (sharedUI ButtonLink · tag a). 이동만 하는 버튼은 이것으로 */
export function ToolLink({ addClass, mode = 'quarter', ...props }: ComponentProps<typeof ButtonLink>) {
  return <ButtonLink tag="a" size="auto" mode={mode} addClass={cn('w-auto grow-0 bg-white', addClass)} {...props} />;
}

/** 주요 실행 버튼 (sharedUI Button · size auto) */
export function PrimaryButton({ addClass, ...props }: BtnProps) {
  return <Button size="auto" mode="primary" addClass={cn('w-full md:w-full', addClass)} {...props} />;
}

/** 행 ✕ 버튼 (빼기 · 삭제 · 닫기) — 표 · 목록 행 오른쪽의 작은 아이콘 버튼 (row-icon) */
export function RemoveButton({ title = '삭제', onClick, addClass }: { title?: string; onClick: () => void; addClass?: string }) {
  return (
    <button type="button" className={cn('row-icon hover:text-red-700', addClass)} title={title} aria-label={title} onClick={onClick}>
      ✕
    </button>
  );
}

/** 행 순서 · 삭제 버튼 묶음 (↑ ↓ ✕) — 파라미터 표 · 입력칸 표 같은 편집 행. first · last 면 위 · 아래를 끈다 */
export function RowActions({ first, last, onMove, onRemove, removeTitle, addClass }: { first: boolean; last: boolean; onMove: (d: -1 | 1) => void; onRemove: () => void; removeTitle?: string; addClass?: string }) {
  return (
    <div className={cn('flex items-center justify-end gap-0.5 text-gray-400', addClass)}>
      <button type="button" className="row-icon" title="위로" aria-label="위로" disabled={first} onClick={() => onMove(-1)}>
        ↑
      </button>
      <button type="button" className="row-icon" title="아래로" aria-label="아래로" disabled={last} onClick={() => onMove(1)}>
        ↓
      </button>
      <RemoveButton title={removeTitle} onClick={onRemove} />
    </div>
  );
}

/** 복사 버튼 — 누르면 클립보드에 복사하고 잠깐 "복사됨 ✓" / "복사 실패" 를 보인 뒤 돌아간다 (작은 보조 버튼 모양) */
export function CopyButton({ text, label = '복사', addClass }: { text: string | (() => string); label?: string; addClass?: string }) {
  const [state, setState] = useState<'ok' | 'fail' | null>(null);
  useEffect(() => {
    if (!state) return;
    const t = setTimeout(() => setState(null), 1500);
    return () => clearTimeout(t);
  }, [state]);
  return (
    <ToolButton addClass={cn('h-7 text-2xs', addClass)} onClick={async () => setState((await copyText(typeof text === 'function' ? text() : text)) ? 'ok' : 'fail')}>
      {state === 'ok' ? '복사됨 ✓' : state === 'fail' ? '복사 실패' : label}
    </ToolButton>
  );
}
