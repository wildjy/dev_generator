import { cn } from '@/shared/ui/sharedUI/common/cn';
import { NAVIGATE_EVENT, STORAGE_KEY } from '@/shared/config/storage';
import { save } from '@/shared/lib/io';
import type { StackProps } from '../model/types';

/** 쌓인 목록 — 출력할 때마다 추가/갱신, 같은 도메인은 한 파일로 합쳐진다 */
export function StackBar({ stack }: { stack: StackProps }) {
  const { items, currentIndex } = stack;
  /** API 테스트로 이동 — 지금 입력 중인 API 를 선택해 둔다 (전에 고른 API 가 남아 엉뚱한 API 가 실행되지 않게) */
  const openTester = () => {
    if (currentIndex >= 0) save(STORAGE_KEY.tester.selected, items[currentIndex].key);
    window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: 'api-test' }));
  };
  return (
    <div className="flex flex-col gap-2 px-3 py-2.5 rounded-lg border border-grayBlue-200 bg-grayBlue-50">
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xs text-gray-600">
          <b className="text-gray-900">쌓인 API {items.length}개</b> · 같은 도메인은 한 파일로 합쳐지고 queryKey · 타입이 함께 늘어납니다
        </span>
        {items.length > 0 && (
          <span className="shrink-0 flex items-center gap-3">
            <button
              type="button"
              onClick={openTester}
              className="text-2xs font-semi text-blue-800 underline"
            >
              실행 테스트 ▶
            </button>
            <button type="button" onClick={stack.onClear} className="text-2xs text-gray-500 underline hover:text-red-700">
              모두 비우기
            </button>
          </span>
        )}
      </div>
      {items.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((it, i) => (
            <li
              key={it.key}
              className={cn(
                'flex items-center rounded-md border bg-white text-2xs font-mono',
                i === currentIndex ? 'border-blue-800 text-blue-800' : 'border-grayBlue-200 text-gray-700',
              )}
            >
              <button type="button" title={`${it.key} — 입력창에 불러오기`} onClick={() => stack.onLoad(i)} className="pl-2 pr-1 py-1 hover:underline">
                {it.label}
              </button>
              <button type="button" title="목록에서 빼기" aria-label={`${it.label} 빼기`} onClick={() => stack.onRemove(i)} className="px-1.5 py-1 text-gray-400 hover:text-red-700">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {currentIndex < 0 && items.length > 0 && (
        <span className="text-3xs md:text-2xs text-gray-500">현재 입력({stack.currentLabel})은 목록에 없습니다. 출력하면 목록에 추가됩니다.</span>
      )}
    </div>
  );
}
