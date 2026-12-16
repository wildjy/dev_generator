import { cn } from '@/shared/ui/sharedUI/common/cn';
import { menuHref, STORAGE_KEY } from '@/shared/config/storage';
import { ButtonLink } from '@/shared/ui/sharedUI/Button';
import { save } from '@/shared/lib/io';
import type { StackProps } from '../model/types';

/** 쌓인 목록 — 출력할 때마다 추가/갱신, 같은 도메인은 한 파일로 합쳐진다 */
export function StackBar({ stack }: { stack: StackProps }) {
  const { items, currentIndex, focusKey } = stack;
  /** API 테스트 링크를 누를 때 — 지금 입력 중인 API 를 선택해 둔다 (전에 고른 API 가 남아 엉뚱한 API 가 실행되지 않게). 이동은 링크(#/api-test)가 한다 */
  const pickCurrent = () => {
    if (currentIndex >= 0) save(STORAGE_KEY.tester.selected, items[currentIndex].key);
  };
  return (
    <div className="flex flex-col gap-2 px-3 py-2.5 rounded-lg border border-grayBlue-200 bg-grayBlue-50">
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xs text-gray-600">
          <b className="text-gray-900">쌓인 API {items.length}개</b> · 누르면 입력창에 불러오고 아래에 그 API 의 파일만 보입니다. 같은 도메인은 한 파일로 합쳐집니다
        </span>
        {items.length > 0 && (
          <span className="shrink-0 flex items-center gap-3">
            <ButtonLink
              tag="a"
              href={menuHref('api-test')}
              mode="text"
              onClick={pickCurrent}
              addClass="w-auto h-auto min-w-0 grow-0 sm:h-auto sm:text-2xs md:w-auto md:h-auto md:min-w-0 p-0 border-0 rounded-none leading-normal text-2xs md:text-2xs lg:text-2xs font-semi text-blue-800"
            >
              실행 테스트 ▶
            </ButtonLink>
            <ButtonLink
              tag="a"
              href={menuHref('state')}
              mode="text"
              addClass="w-auto h-auto min-w-0 grow-0 sm:h-auto sm:text-2xs md:w-auto md:h-auto md:min-w-0 p-0 border-0 rounded-none leading-normal text-2xs md:text-2xs lg:text-2xs font-semi text-blue-800"
            >
              폼 만들기 ▶
            </ButtonLink>
            <button type="button" onClick={stack.onClear} className="text-2xs text-gray-500 underline hover:text-red-700">
              모두 비우기
            </button>
          </span>
        )}
      </div>
      {items.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          <li>
            <button
              type="button"
              aria-pressed={focusKey === null}
              title="쌓인 API 전체의 파일 보기"
              onClick={stack.onAll}
              className={cn('rounded-md border px-2.5 py-1 text-2xs font-semi', focusKey === null ? 'border-blue-800 bg-blue-800 text-white' : 'border-grayBlue-200 bg-white text-gray-700 hover:border-blue-800')}
            >
              전체
            </button>
          </li>
          {items.map((it, i) => {
            const on = it.key === focusKey;
            return (
            <li
              key={it.key}
              className={cn(
                'flex items-center rounded-md border text-2xs font-mono',
                on ? 'border-blue-800 bg-blue-800 text-white' : i === currentIndex ? 'border-blue-800 bg-white text-blue-800' : 'border-grayBlue-200 bg-white text-gray-700',
              )}
            >
              <button type="button" aria-pressed={on} title={`${it.key} — 입력창에 불러오고 이 API 의 파일 보기`} onClick={() => stack.onLoad(i)} className="pl-2 pr-1 py-1 hover:underline">
                {it.label}
              </button>
              <button type="button" title="목록에서 빼기" aria-label={`${it.label} 빼기`} onClick={() => stack.onRemove(i)} className={cn('px-1.5 py-1 hover:text-red-700', on ? 'text-blue-100' : 'text-gray-400')}>
                ✕
              </button>
            </li>
            );
          })}
        </ul>
      )}
      {currentIndex < 0 && items.length > 0 && (
        <span className="text-3xs md:text-2xs text-gray-500">현재 입력({stack.currentLabel})은 목록에 없습니다. 출력하면 목록에 추가됩니다.</span>
      )}
    </div>
  );
}
