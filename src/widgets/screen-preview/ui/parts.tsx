/** 미리 보기 공통 부품 — 오류 경계 · 요청 기록 (상태 · 폼 · UI 컴포넌트 미리 보기) */
import { Component, type ReactNode } from 'react';
import { cn, Notice } from '@/shared/ui';
import type { Runtime } from '../model/runtime';

/** 그리다 난 오류를 화면 안에 보여 준다 (프레임 전체가 멈추지 않게) */
export class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    return this.state.error ? <Notice tone="error" items={[`화면을 그리다 오류가 났습니다: ${this.state.error.message}`]} /> : this.props.children;
  }
}

/** 요청 기록 — 메서드 · 주소 · 상태 · 걸린 시간 · 보낸 본문 */
export function ExchangeList({ exchanges, empty }: { exchanges: Runtime['exchanges']; empty: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semi text-gray-700">요청 기록 ({exchanges.length})</span>
      {exchanges.length === 0 ? (
        <span className="text-2xs text-gray-400">{empty}</span>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {exchanges.map((x, i) => (
            <li key={i} className="rounded-lg border border-grayBlue-100 px-3 py-2 text-2xs">
              <div className="flex flex-wrap items-center gap-2 font-mono">
                <b>{x.method}</b>
                <span className="break-all">{x.url}</span>
                <span className={cn('ml-auto font-semi', x.failed || (x.status ?? 0) >= 400 ? 'text-red-600' : x.status ? 'text-green-700' : 'text-gray-400')}>
                  {x.failed ? x.failed : x.status ? `${x.status} ${x.statusText ?? ''} · ${x.ms}ms` : '대기 중…'}
                </span>
              </div>
              {x.reqBody && <pre className="mt-1 max-h-40 overflow-auto rounded bg-gray-50 p-2 font-mono whitespace-pre-wrap break-all">{x.reqBody}</pre>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
