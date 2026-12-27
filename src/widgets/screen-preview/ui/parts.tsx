/** 미리 보기 공통 부품 — 오류 경계 · 요청 기록 (상태 · 폼 · UI 컴포넌트 미리 보기) */
import { Component, type ReactNode } from 'react';
import { cn, Notice, Toggle } from '@/shared/ui';
import type { Runtime } from '../model/runtime';

/** 목 서버가 검색 조건을 어떤 필드로 거르는지 — 거를 수 없는 조건도 알린다 */
export function FilterNote({ filters }: { filters: Runtime['filters'] }) {
  return (
    <>
      {filters.applied.length > 0 && (
        <li>
          ※ 목 서버의 검색 조건 → 견주는 필드: <code className="font-mono break-all">{filters.applied.join(', ')}</code>. 실제 서버의 규칙(부분 일치 · 끝나는 날 포함 등)은 다를 수 있습니다.
        </li>
      )}
      {filters.skipped.length > 0 && (
        <li className="font-semi text-gray-700">
          ※ 넣어도 결과가 바뀌지 않는 조건: <code className="font-mono break-all">{filters.skipped.join(', ')}</code> — 응답 항목에 견줄 필드가 없어 목 서버가 거를 수 없습니다. 요청에는 그대로 실립니다.
        </li>
      )}
    </>
  );
}

/** API 테스트 저장값으로 채운 입력칸 안내 (켜고 끄기) — 채울 값이 없으면 저장하는 법 */
export function SavedFillNote({ applied, fill, onFill }: { applied: { name: string; value: string }[]; fill: boolean; onFill: (v: boolean) => void }) {
  if (!applied.length) return <li>※ "실행 테스트" 에서 요청 값을 넣고 "저장" 하면 미리 보기 입력칸에 채워집니다.</li>;
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <label className="flex items-center gap-1.5">
        <Toggle size="sm" checked={fill} onChange={(e) => onFill(e.target.checked)} aria-label="API 테스트 저장값으로 채우기" />
        <span>API 테스트 저장값으로 채움</span>
      </label>
      <code className="font-mono break-all">{applied.map((a) => `${a.name} = ${a.value}`).join(' · ')}</code>
      <span>(미리 보기에서만 — 출력 코드의 기본값은 그대로)</span>
    </li>
  );
}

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
