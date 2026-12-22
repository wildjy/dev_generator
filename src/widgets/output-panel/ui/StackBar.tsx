import { useState } from 'react';
import { cn } from '@/shared/ui/sharedUI/common/cn';
import { menuHref, STATE_FORM_MENU_ID, STORAGE_KEY } from '@/shared/config/storage';
import { ButtonLink } from '@/shared/ui/sharedUI/Button';
import { save } from '@/shared/lib/io';
import { MOBILE_QUERY, useMediaQuery } from '@/shared/lib/useMediaQuery';
import { ChipSwiper, Icon, IconLabel } from '@/shared/ui';
import type { StackProps } from '../model/types';

/** 쌓인 목록 — 출력할 때마다 추가/갱신, 같은 도메인은 한 파일로 합쳐진다 */
export function StackBar({ stack }: { stack: StackProps }) {
  const { items, currentIndex, focusKey, needs } = stack;
  /** 끌고 있는 칩 · 놓을 자리 */
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null);
  /** 모바일은 터치로 좌우 넘기기 — 끌어 놓기는 끈다 */
  const mobile = useMediaQuery(MOBILE_QUERY);
  /** API 테스트 링크를 누를 때 — 지금 입력 중인 API 를 선택해 둔다 (전에 고른 API 가 남아 엉뚱한 API 가 실행되지 않게). 이동은 링크(#/api-test)가 한다 */
  const pickCurrent = () => {
    if (currentIndex >= 0) save(STORAGE_KEY.tester.selected, items[currentIndex].key);
  };
  /** 2단계 링크 — 고른 칩(없으면 지금 입력 중인) API 를 2단계가 가져오게 넘긴다 */
  const formPick = () => {
    const key = focusKey ?? (currentIndex >= 0 ? items[currentIndex].key : null);
    if (key) save(STORAGE_KEY.form.pick, key);
  };
  return (
    <div className="flex flex-col gap-2 px-3 py-2.5 rounded-lg border border-grayBlue-200 bg-grayBlue-50">
      {/* 머리 — 모바일은 설명을 숨기고, 링크 묶음이 모자라면 다음 줄로 */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="text-2xs text-gray-600">
          <b className="text-gray-900">쌓인 API {items.length}개</b>
          <span className="hidden md:inline"> · 누르면 입력창에 불러오고 아래에 그 API 의 파일만 보입니다. 같은 도메인은 한 파일로 합쳐지고, 끌어서(또는 고른 칩의 ‹ ›) 순서를 바꿉니다</span>
        </span>
        {items.length > 0 && (
          <span className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1">
            <ButtonLink
              tag="a"
              href={menuHref('api-test')}
              mode="text"
              onClick={pickCurrent}
              addClass="w-auto h-auto min-w-0 grow-0 sm:h-auto sm:text-2xs md:w-auto md:h-auto md:min-w-0 p-0 border-0 rounded-none leading-normal text-2xs md:text-2xs lg:text-2xs font-semi text-blue-800"
            >
              <IconLabel icon="arrow" size="xs">실행 테스트</IconLabel>
            </ButtonLink>
            <ButtonLink
              tag="a"
              href={menuHref(STATE_FORM_MENU_ID)}
              mode="text"
              onClick={formPick}
              addClass="w-auto h-auto min-w-0 grow-0 sm:h-auto sm:text-2xs md:w-auto md:h-auto md:min-w-0 p-0 border-0 rounded-none leading-normal text-2xs md:text-2xs lg:text-2xs font-semi text-blue-800"
            >
              <IconLabel icon="arrow" size="xs">폼 만들기</IconLabel>
            </ButtonLink>
            <button type="button" onClick={stack.onClear} className="text-2xs text-gray-500 underline hover:text-red-700">
              모두 비우기
            </button>
          </span>
        )}
      </div>
      {items.length > 0 && (
        /* 칩 줄 — 모바일은 좌우로 넘긴다 (끌어 놓기 대신 고른 칩의 ‹ ›) */
        <ChipSwiper role="list" aria-label="쌓인 API" gap={6} active={focusKey === null ? 0 : items.findIndex((it) => it.key === focusKey) + 1}>
          <div role="listitem">
            <button
              type="button"
              aria-pressed={focusKey === null}
              title="쌓인 API 전체의 파일 보기"
              onClick={stack.onAll}
              className={cn('rounded-md border px-2.5 py-1 text-2xs font-semi', focusKey === null ? 'border-blue-800 bg-blue-800 text-white' : 'border-grayBlue-200 bg-white text-gray-700 hover:border-blue-800')}
            >
              전체
            </button>
          </div>
          {items.map((it, i) => {
            const on = it.key === focusKey;
            return (
            <div
              role="listitem"
              key={it.key}
              draggable={!mobile && items.length > 1}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', it.key);
                setDrag({ from: i, over: i });
              }}
              onDragOver={(e) => {
                if (!drag) return;
                e.preventDefault();
                if (drag.over !== i) setDrag({ ...drag, over: i });
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (drag) stack.onMove(drag.from, i);
                setDrag(null);
              }}
              onDragEnd={() => setDrag(null)}
              className={cn(
                'flex items-center rounded-md border text-2xs font-mono',
                !mobile && items.length > 1 && 'cursor-grab active:cursor-grabbing',
                drag?.from === i && 'opacity-40',
                drag && drag.over === i && drag.from !== i && 'ring-2 ring-blue-800 ring-offset-1',
                on ? 'border-blue-800 bg-blue-800 text-white' : i === currentIndex ? 'border-blue-800 bg-white text-blue-800' : 'border-grayBlue-200 bg-white text-gray-700',
              )}
            >
              {on && items.length > 1 && (
                <button type="button" title="앞으로 옮기기" aria-label={`${it.label} 앞으로`} disabled={i === 0} onClick={() => stack.onMove(i, i - 1)} className="pl-1.5 py-1 text-blue-100 hover:text-white disabled:opacity-30">
                  <Icon name="left" size="xs" />
                </button>
              )}
              <button type="button" aria-pressed={on} title={`${it.key} — 입력창에 불러오고 이 API 의 파일 보기`} onClick={() => stack.onLoad(i)} className="pl-2 pr-1 py-1 hover:underline">
                {it.label}
              </button>
              {on && items.length > 1 && (
                <button type="button" title="뒤로 옮기기" aria-label={`${it.label} 뒤로`} disabled={i === items.length - 1} onClick={() => stack.onMove(i, i + 1)} className="pr-1 py-1 text-blue-100 hover:text-white disabled:opacity-30">
                  <Icon name="right" size="xs" />
                </button>
              )}
              <button type="button" title="목록에서 빼기" aria-label={`${it.label} 빼기`} onClick={() => stack.onRemove(i)} className={cn('px-1.5 py-1 hover:text-red-700', on ? 'text-blue-100' : 'text-gray-400')}>
                ✕
              </button>
            </div>
            );
          })}
        </ChipSwiper>
      )}
      {needs.length > 0 && (
        <div role="status" className="flex flex-col gap-1 rounded-md border border-[#f5c46b] bg-[#fff7e6] px-2.5 py-2">
          <span className="text-2xs font-semi text-[#8a5a00]">⚠ 함께 쌓을 API {needs.length}개 · 순서는 상관없습니다 (쌓이는 즉시 다시 만들어짐)</span>
          <ul className="flex flex-col gap-1">
            {needs.map((n) => (
              <li key={n.name} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-2xs text-gray-700">
                <span className={cn('rounded px-1.5 py-px text-3xs font-semi', n.required ? 'bg-red-30 text-white' : 'bg-white text-[#8a5a00] border border-[#f5c46b]')}>{n.required ? '필수' : '권장'}</span>
                <code className="font-mono font-semi text-gray-900">{n.name}</code>
                <span className="text-gray-600">{n.why}</span>
                {n.from ? (
                  <button type="button" onClick={() => stack.onLoadNeed(n.name)} className="font-semi text-blue-800 underline">
                    {n.from}에서 불러오기
                  </button>
                ) : (
                  <span className="text-gray-500">— 예시 · Swagger 문서에 없음, 직접 입력해 쌓으세요</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {currentIndex < 0 && items.length > 0 && (
        <span className="text-3xs md:text-2xs text-gray-500">현재 입력({stack.currentLabel})은 목록에 없습니다. 출력하면 목록에 추가됩니다.</span>
      )}
    </div>
  );
}
