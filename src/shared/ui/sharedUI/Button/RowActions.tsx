import type { ReactNode } from 'react';
import { cn } from '../common/cn';
import { IconButton, type IconButtonVariant, RemoveButton } from './IconButton';

/**
 * 행 순서 · 삭제 버튼 묶음 (↑ ↓ ✕) — 파라미터 표 · 입력칸 표 · API 테스트 목록 같은 편집 행.
 * first · last 면 위 · 아래를 끈다. onMove 가 없으면 ↑↓ 를, onRemove 가 없으면 ✕ 를 그리지 않는다. children 은 ↑↓ 앞에 (예: 가이드 버튼).
 */
export function RowActions({
  first,
  last,
  onMove,
  onRemove,
  removeTitle,
  name,
  size,
  moveOnDesktop,
  addClass,
  children,
}: {
  first: boolean;
  last: boolean;
  onMove?: (d: -1 | 1) => void;
  onRemove?: () => void;
  removeTitle?: string;
  /** 읽어 주기용 이름 — "getProducts 위로" */
  name?: string;
  /** ↑↓ 를 md 이상에서만 (모바일은 끌어서 옮기기 — useDragReorder) */
  moveOnDesktop?: boolean;
  addClass?: string;
  children?: ReactNode;
} & Pick<IconButtonVariant, 'size'>) {
  const pre = name ? `${name} ` : '';
  return (
    <div className={cn('flex items-center justify-end gap-0.5', addClass)}>
      {children}
      {onMove && (
        <>
          <IconButton icon="up" label={`${pre}위로`} size={size} addClass={cn(moveOnDesktop && 'hidden md:inline-flex')} disabled={first} onClick={() => onMove(-1)} />
          <IconButton icon="down" label={`${pre}아래로`} size={size} addClass={cn(moveOnDesktop && 'hidden md:inline-flex')} disabled={last} onClick={() => onMove(1)} />
        </>
      )}
      {onRemove && <RemoveButton title={removeTitle ? `${pre}${removeTitle}` : `${pre}삭제`} size={size} onClick={onRemove} />}
    </div>
  );
}
