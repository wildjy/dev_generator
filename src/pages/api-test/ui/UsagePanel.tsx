/**
 * 실사용 화면 탭 — 생성 훅을 쓰는 화면 컴포넌트를 진짜 React Query 로 그려 본다.
 * 화면 코드는 Tailwind / sharedUI 두 버전, 아래에 그대로 복사해 쓸 수 있는 코드와 요청 기록.
 */
import { Component, type ReactNode, useMemo, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ChipGroup, cn, CodeBlock, Notice, StatusBadge, ToolButton } from '@/shared/ui';
import { copyText } from '@/shared/lib/io';
import { buildPreview, type PreviewOptions, SCENARIOS, type UsageFlavor } from '@/features/api-test';
import { statusTone } from '../lib/format';
import { Card } from './parts/Display';

/** 화면 컴포넌트가 그리다 던진 오류를 잡아 보여 준다 (응답 구조가 다를 때 등) */
class ViewBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <Notice tone="error">
        <div className="flex flex-col gap-1">
          <b>화면을 그리다 오류가 났습니다 — {this.state.error.name}</b>
          <span className="font-mono text-2xs break-all">{this.state.error.message}</span>
          <span className="text-2xs">응답 구조가 타입과 다르면(시나리오 "구조 다름") 화면 코드가 없는 필드를 읽다 멈춥니다. L5 의 런타임 타입 가드나 ErrorBoundary 로 막으세요.</span>
        </div>
      </Notice>
    );
  }
}

const DELAYS = [
  { value: 0, label: '없음' },
  { value: 1000, label: '1초' },
  { value: 3000, label: '3초' },
];

export function UsagePanel({
  run,
  flavor,
  setFlavor,
  delayMs,
  setDelayMs,
  typeBad,
}: {
  run: Omit<PreviewOptions, 'flavor' | 'delayMs' | 'onChange'> & { at: number };
  flavor: UsageFlavor;
  setFlavor: (f: UsageFlavor) => void;
  delayMs: number;
  setDelayMs: (n: number) => void;
  /** 이 실행의 실제 서버 응답이 타입과 달랐는지 — 값이 비어 보이는 이유를 알려 준다 */
  typeBad?: boolean;
}) {
  const [, setTick] = useState(0);
  const [mount, setMount] = useState(0);
  const [copied, setCopied] = useState('');
  const built = useMemo(() => {
    try {
      return { p: buildPreview({ ...run, flavor, delayMs: run.mode === 'mock' ? delayMs : 0, onChange: () => setTick((t) => t + 1) }) };
    } catch (e) {
      return { error: e as Error };
    }
    // mount 가 바뀌면 QueryClient 부터 새로 (캐시 비우고 처음부터)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, flavor, delayMs, mount]);

  const l1 = run.level === 1;
  const scenarioLabel = run.mode === 'mock' ? SCENARIOS.find((s) => s.id === run.scenario)?.label : '실제 서버';
  const copy = async (path: string, code: string) => {
    if (await copyText(code)) {
      setCopied(path);
      setTimeout(() => setCopied(''), 1500);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Card
        title={`실사용 화면 — ${run.spec.method} ${run.spec.fnName} · L${run.level}`}
        aside={
          <ToolButton addClass="h-7 text-2xs" onClick={() => setMount((m) => m + 1)}>
            처음부터 다시
          </ToolButton>
        }
      >
        <p className="text-2xs text-gray-500 leading-relaxed">
          생성된 훅을 쓰는 화면 컴포넌트를 <b>진짜 React Query</b> 로 그립니다. 값은 마지막 "테스트 실행" 의 요청 값, 서버는 <b>{scenarioLabel}</b>
          {run.mode === 'mock' && ' (이 API 요청에만 적용 · 함께 그리는 다른 조회는 정상 응답)'}입니다.
        </p>
        {l1 ? (
          <Notice tone="info">L1 은 생성 코드의 예시 컴포넌트(XxxExample)를 그대로 그립니다. Tailwind · sharedUI 화면 코드는 L2 이상에서 만듭니다.</Notice>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-2xs text-gray-500">화면 코드</span>
            <ChipGroup
              options={[
                { value: 'tailwind', label: '순수 tsx + Tailwind' },
                { value: 'sharedui', label: 'sharedUI 컴포넌트' },
              ]}
              value={flavor}
              onChange={setFlavor}
            />
          </div>
        )}
        {run.mode === 'mock' && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-2xs text-gray-500">응답 지연</span>
            <ChipGroup options={DELAYS} value={delayMs} onChange={setDelayMs} />
            <span className="text-2xs text-gray-400">로딩 · 처리 중 · 낙관적 업데이트 · 실패 되돌림을 천천히 보려면</span>
          </div>
        )}
        {typeBad && (
          <Notice tone="warn">
            실제 서버 응답이 생성된 타입(응답 예시 · Swagger 문서)과 달라 화면에 값이 비어 보일 수 있습니다. <b>실행 결과 › 응답 타입 검사</b>에서 "받은 응답을 응답 예시로 반영" 을 누른 뒤 다시 실행하세요.
          </Notice>
        )}
        <p className="text-2xs text-gray-400">미리보기 QueryClient 는 재시도하지 않습니다 (실제 기본값은 3번 재시도) · 앱 전역 CSS(sharedUI globals.css)가 함께 적용된 모습입니다.</p>
      </Card>

      {'error' in built && built.error ? (
        <Notice tone="error">
          <div className="flex flex-col gap-1">
            <b>실사용 화면을 준비하지 못했습니다</b>
            <span className="font-mono text-2xs break-all">{built.error.message}</span>
          </div>
        </Notice>
      ) : (
        built.p && (
          <>
            <QueryClientProvider client={built.p.client}>
              {built.p.views.map((v) => (
                <Card key={`${mount}-${v.name}`} title={v.title}>
                  {v.role === 'target' && <p className="text-2xs text-gray-500">위 변경을 실행하면 이 조회가 무효화(다시 요청)되거나 캐시가 바로 바뀌는 모습을 봅니다.</p>}
                  {v.notes.length > 0 && <Notice tone="info" items={v.notes} />}
                  {/* 실제 화면 — 도구 화면과 구분되게 브라우저 창처럼 */}
                  <div data-usage-stage className={cn('rounded-xl border-2 overflow-hidden shadow-[0_6px_20px_rgba(0,105,226,0.12)]', v.role === 'main' ? 'border-blue-800' : 'border-[#2E7C93]')}>
                    <div className={cn('flex items-center gap-2 px-3 py-1.5 text-2xs text-white', v.role === 'main' ? 'bg-blue-800' : 'bg-[#2E7C93]')}>
                      <span className="flex gap-1" aria-hidden>
                        <i className="w-2 h-2 rounded-full bg-white/70" />
                        <i className="w-2 h-2 rounded-full bg-white/50" />
                        <i className="w-2 h-2 rounded-full bg-white/30" />
                      </span>
                      <b className="font-semi">실제 화면</b>
                      <span className="opacity-80 font-mono truncate">
                        &lt;{v.name} /&gt; · {v.hook}
                      </span>
                    </div>
                    <div className="bg-white p-5 min-w-0 overflow-auto scrollbar-thin">
                      <ViewBoundary>
                        <v.Component {...v.props} />
                      </ViewBoundary>
                    </div>
                  </div>
                </Card>
              ))}
            </QueryClientProvider>

            {built.p.alerts.length > 0 && <Notice tone="info" items={built.p.alerts.map((a) => `alert: ${a}`)} />}

            <Card title={`요청 기록 (${built.p.exchanges.length})`}>
              {built.p.exchanges.length === 0 ? (
                <p className="text-2xs text-gray-400">아직 요청이 없습니다. (조건 값이 비어 enabled 가 false 면 요청하지 않습니다)</p>
              ) : (
                <ul className="flex flex-col gap-1 max-h-48 overflow-auto scrollbar-thin">
                  {built.p.exchanges.map((ex, i) => (
                    <li key={i} className="flex items-center gap-2 text-2xs font-mono">
                      <span className="w-14 shrink-0 text-gray-500">{ex.method}</span>
                      <span className="flex-1 truncate text-gray-800">{ex.url.replace(/^https?:\/\/[^/]+/, '')}</span>
                      {ex.failed ? (
                        <StatusBadge tone="red" size="sm">
                          연결 실패
                        </StatusBadge>
                      ) : ex.status === undefined ? (
                        <span className="text-gray-400">응답 대기…</span>
                      ) : (
                        <StatusBadge tone={statusTone(ex.status)} size="sm">
                          {ex.status}
                        </StatusBadge>
                      )}
                      <span className="w-12 text-right text-gray-400">{ex.status !== undefined || ex.failed ? `${ex.ms}ms` : ''}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {built.p.views.map(
              (v) =>
                v.file && (
                  <Card
                    key={`code-${v.name}`}
                    title={`이 화면의 코드 — ${v.file.path}`}
                    aside={
                      <ToolButton addClass="h-7 text-2xs" onClick={() => copy(v.file!.path, v.file!.code)}>
                        {copied === v.file.path ? '복사됨 ✓' : '복사'}
                      </ToolButton>
                    }
                  >
                    <p className="text-2xs text-gray-500">
                      {l1
                        ? '"API 연동" L1 출력의 예시 컴포넌트입니다.'
                        : `생성 훅 ${v.hook} 을 쓰는 화면 컴포넌트입니다. 프로젝트의 ui 폴더에 넣고 import 경로만 맞추면 됩니다.`}
                    </p>
                    <CodeBlock code={v.file.code} />
                  </Card>
                ),
            )}
          </>
        )
      )}
    </div>
  );
}
