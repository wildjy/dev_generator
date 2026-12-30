import { type ReactNode, useMemo, useSyncExternalStore } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ChipChecks, ToolButton } from '@/shared/ui';
import { mock } from '../code/mockServer';

type Situation = 'fail' | 'short';
const LABEL: Record<Situation, string> = { fail: '서버가 실패로 답하기', short: '인증 시간 10초로' };

/**
 * 눌러 보는 칸 — 가짜 서버의 상황을 바꾸고 처음으로 되돌린다. 서버와 상황은 모든 단계가 함께 쓴다.
 * 받아 둔 값(QueryClient)은 단계마다 따로 — 같이 쓰면 다른 단계가 먼저 받아 두어 "불러오는 중" 을 볼 수 없다.
 * 실패를 바로 보이게 조회의 자동 재시도(3번)는 끈다.
 */
export function Live({ children, situations = [], onReset }: { children: ReactNode; situations?: Situation[]; /** 가짜 서버 말고 함께 되돌릴 것 (7단계 store) */ onReset?: () => void }) {
  const state = useSyncExternalStore(mock.subscribe, mock.get);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음으로 되돌릴 때마다 새로 만든다
  const client = useMemo(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }), [state.round]);
  const on = situations.filter((s) => state[s]);
  return (
    <div data-live className="flex min-w-0 flex-col gap-3 rounded-xl border-2 border-dashed border-blue-800 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b className="text-sm text-blue-800">직접 눌러 보기</b>
        {situations.length > 0 && (
          <ToolButton
            onClick={() => {
              mock.reset();
              onReset?.();
            }}
          >
            처음으로
          </ToolButton>
        )}
      </div>
      <QueryClientProvider client={client}>
        <div key={state.round} className="min-w-0">
          {children}
        </div>
      </QueryClientProvider>
      {situations.length > 0 && <ChipChecks label="가짜 서버 상황" options={situations.map((value) => ({ value, label: LABEL[value] }))} values={on} onChange={(next) => mock.set(Object.fromEntries(situations.map((s) => [s, next.includes(s)])))} />}
    </div>
  );
}
