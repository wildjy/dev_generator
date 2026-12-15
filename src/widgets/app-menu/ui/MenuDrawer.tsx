import { useEffect } from 'react';
import { MENU, type MenuItem } from '@/shared/config/menu';
import { menuHref } from '@/shared/config/storage';
import { cn, StatusBadge } from '@/shared/ui';
import { ButtonLink } from '@/shared/ui/sharedUI/Button';

/** ButtonLink 의 버튼 크기 · 밑줄을 걷어 내는 클래스 (메뉴 항목은 카드 모양) */
const linkReset = 'h-auto min-w-0 grow-0 sm:h-auto sm:text-base md:w-full md:h-auto md:min-w-0 justify-start no-underline leading-normal text-base md:text-base';

/** 우측에서 열리는 메뉴 */
export function MenuDrawer({ open, active, onSelect, onClose }: { open: boolean; active: string; onSelect: (m: MenuItem) => void; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return (
    <div className={cn('fixed inset-0 z-[90] transition-opacity', open ? 'opacity-100' : 'opacity-0 pointer-events-none')} aria-hidden={!open}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <nav
        aria-label="메뉴"
        className={cn(
          'absolute top-0 right-0 h-full w-[340px] max-w-[88vw] bg-white shadow-xl flex flex-col transition-transform',
          open ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-grayBlue-200">
          <b className="text-md text-gray-900">메뉴</b>
          <button type="button" onClick={onClose} className="px-2 py-1 rounded text-gray-500 hover:bg-grayBlue-50 text-sm" aria-label="메뉴 닫기">
            닫기 ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-thin px-3 py-3 flex flex-col gap-5">
          {MENU.map((g) => (
            <div key={g.title}>
              <p className="px-2 text-2xs font-semi text-gray-500">{g.title}</p>
              {g.desc && <p className="px-2 mt-0.5 text-3xs text-gray-400">{g.desc}</p>}
              <ul className="mt-2 flex flex-col gap-1">
                {g.items.map((m) => {
                  const on = m.id === active;
                  const itemClass = cn(
                    'w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-lg border transition-colors',
                    on ? 'border-blue-800 bg-blue-50' : 'border-transparent hover:bg-grayBlue-50',
                  );
                  const body = (
                    <>
                      {m.step ? (
                        <span className={cn('mt-0.5 w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-2xs font-bold', on ? 'bg-blue-800 text-white' : 'bg-grayBlue-100 text-gray-600')}>
                          {m.step}
                        </span>
                      ) : (
                        <span className="mt-0.5 w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-2xs bg-grayBlue-100 text-gray-600">⋯</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className={cn('text-sm', on ? 'font-semi text-blue-800' : 'text-gray-900')}>{m.title}</span>
                          {m.status === 'planned' && (
                            <StatusBadge tone="gray" size="sm">
                              준비 중
                            </StatusBadge>
                          )}
                        </span>
                        <span className="block mt-0.5 text-3xs md:text-2xs text-gray-500">{m.desc}</span>
                      </span>
                    </>
                  );
                  return (
                    <li key={m.id}>
                      {m.tool ? (
                        // 도구(팝업)는 화면 이동이 아니므로 버튼
                        <button type="button" onClick={() => onSelect(m)} className={itemClass}>
                          {body}
                        </button>
                      ) : (
                        // 화면 이동은 링크 — 이동은 #/메뉴id 를 App 이 처리, 여기서는 서랍만 닫는다
                        <ButtonLink tag="a" href={menuHref(m.id)} mode="text" onClick={onClose} aria-current={on ? 'page' : undefined} addClass={cn(linkReset, itemClass)}>
                          {body}
                        </ButtonLink>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>
    </div>
  );
}
