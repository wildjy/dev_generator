import { QueryClientProvider } from '@tanstack/react-query';
import { Component, type ReactNode, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { Provider as ReduxProvider } from 'react-redux';
import { loadSavedTestValues } from '@/entities/api';
import { type FormInput, type FormSettings, generateForm, withTestValues } from '@/features/form-codegen';
import { STORAGE_KEY } from '@/shared/config/storage';
import { onSaved } from '@/shared/lib/io';
import { ChipGroup, cn, Input, Notice, Toggle, ToolButton } from '@/shared/ui';
import type { PreviewProps } from '@/shared/lib/generator';
import { buildFormPreview, PREVIEW_SCENARIOS, type PreviewScenario } from '../model/buildFormPreview';

/** 그리다 난 오류를 화면 안에 보여 준다 (프레임 전체가 멈추지 않게) */
class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    return this.state.error ? <Notice tone="error" items={[`화면을 그리다 오류가 났습니다: ${this.state.error.message}`]} /> : this.props.children;
  }
}

/** sessionStorage 의 미리 보기 임시 저장(L5 작성 중 값 · 마지막 검색 조건) 지우기 */
const clearDrafts = () => {
  for (const k of Object.keys(sessionStorage)) if (/^(draft|last-search):/.test(k)) sessionStorage.removeItem(k);
};

/**
 * 상태 · 폼 미리 보기 — 생성된 화면(…View)을 실제로 그린다.
 * 요청은 목 서버(응답 예시), 시나리오로 느린 응답 · 서버 검증 오류 · 500 · 네트워크 오류를 본다.
 */
export function FormPreview({ input, settings, level, variants, result }: PreviewProps<FormInput, FormSettings>) {
  const [scenario, setScenario] = useState<PreviewScenario>('ok');
  const [nonce, setNonce] = useState(0);
  /** 화면만 다시 열기 (임시 저장은 그대로 — L5 복원 보기) */
  const [mount, setMount] = useState(0);
  const [alerts, setAlerts] = useState<string[]>([]);
  const [, tick] = useReducer((x: number) => x + 1, 0);
  const tickRef = useRef(tick);
  tickRef.current = tick;
  const scenarios = PREVIEW_SCENARIOS.filter((s) => s.kinds.includes(input.kind));
  const sc = scenarios.some((s) => s.value === scenario) ? scenario : 'ok';

  // API 테스트 저장값으로 입력칸 채우기 — 미리 보기에서만 (출력 코드는 그대로): 기본값을 바꾼 입력으로 코드를 한 번 더 만들어 그린다
  const [fill, setFill] = useState(true);
  const [savedSeq, bumpSaved] = useReducer((x: number) => x + 1, 0);
  useEffect(() => onSaved(STORAGE_KEY.tester.values, bumpSaved), []);
  const filled = useMemo(() => {
    const r = input.api ? withTestValues(input, loadSavedTestValues(input.api)) : { input, applied: [] };
    if (!fill || !r.applied.length) return { input, files: result.files, applied: r.applied };
    return { input: r.input, files: generateForm(r.input, settings, level, variants).files, applied: r.applied };
    // savedSeq: API 테스트에서 저장값이 바뀌면 다시 읽는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, settings, level, variants, result, fill, savedSeq]);

  const built = useMemo(() => {
    try {
      clearDrafts();
      return {
        rt: buildFormPreview({
          input: filled.input,
          settings,
          level,
          variants,
          files: filled.files,
          scenario: sc,
          onChange: () => queueMicrotask(() => tickRef.current()),
          onAlert: (m) => setAlerts((a) => [...a, m]),
        }),
      };
    } catch (e) {
      return { error: (e as Error).message };
    }
    // nonce: "처음부터" 로 다시 만든다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filled, settings, level, variants, sc, nonce]);

  const rt = built.rt;
  const nav = rt?.nav;
  const url = useSyncExternalStore(nav?.subscribe ?? (() => () => {}), nav?.getUrl ?? (() => ''));
  const [urlDraft, setUrlDraft] = useState<string | null>(null);
  // 검색 조건이 URL 쿼리와 맞춰지는 경우만 (입력칸 없는 목록은 쿼리가 없다)
  const showUrl = input.kind === 'search' && input.fields.length > 0 && level >= 3 && variants.store === 'query';

  if (!rt) return <Notice tone="error" items={[`미리 보기를 만들지 못했습니다: ${built.error}`]} />;
  const View = rt.View;
  const screen = rt.store ? (
    <ReduxProvider store={rt.store}>
      <View {...rt.props} />
    </ReduxProvider>
  ) : (
    <View {...rt.props} />
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="w-16 shrink-0 text-2xs text-gray-500">목 서버</span>
        <ChipGroup options={scenarios.map(({ value, label }) => ({ value, label }))} value={sc} onChange={setScenario} />
      </div>
      <ul className="flex flex-col gap-0.5 text-2xs text-gray-500">
        <li>※ 같은 레벨의 1단계 코드와 함께 브라우저에서 실행합니다. 요청은 목 서버로 가고, 응답은 API 의 응답 예시입니다.</li>
        {input.fields.length > 0 &&
          (filled.applied.length ? (
            <li className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <label className="flex items-center gap-1.5">
                <Toggle size="sm" checked={fill} onChange={(e) => setFill(e.target.checked)} aria-label="API 테스트 저장값으로 채우기" />
                <span>API 테스트 저장값으로 채움</span>
              </label>
              <code className="font-mono break-all">{filled.applied.map((a) => `${a.name} = ${a.value}`).join(' · ')}</code>
              <span>(미리 보기에서만 — 출력 코드의 기본값은 그대로)</span>
            </li>
          ) : (
            <li>※ "실행 테스트 ▶" 에서 요청 값을 넣고 "저장" 하면 미리 보기 입력칸에 채워집니다.</li>
          ))}
        <li>※ Swagger 에서 가져온 응답 예시는 배열마다 1건입니다. 실제 값으로 보려면 "실행 테스트 ▶" 에서 실제 서버로 실행한 뒤 "받은 응답을 응답 예시로 저장" 하세요.</li>
        {sc === 'validation' && <li>※ 서버가 "{rt.serverField}" 칸에 오류를 돌려줍니다. L4 부터 그 입력칸 아래에 보이고, L3 까지는 화면 위 오류 문구로만 보입니다.</li>}
        {Object.keys(rt.props).map((k) => (
          <li key={k}>
            ※ enabled 조건 <code className="font-mono">{k}</code> 는 props 로 <code className="font-mono">'{rt.props[k]}'</code> 를 넘겨 그립니다. 실제 화면에서는 로그인 상태 · 상위 화면에서 넘기세요.
          </li>
        ))}
        {level >= 5 && <li>※ L5 의 임시 저장은 이 브라우저 탭의 sessionStorage 에 들어갑니다. "화면 다시 열기" 로 복원을, "처음부터" 로 지우고 새로 시작합니다.</li>}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semi text-gray-700">
          실제 화면 — <code className="font-mono">{rt.name}</code>
        </span>
        <span className="flex gap-2">
        {level >= 5 && <ToolButton onClick={() => setMount((m) => m + 1)}>화면 다시 열기</ToolButton>}
        <ToolButton
          mode="tertiary"
          onClick={() => {
            setAlerts([]);
            setUrlDraft(null);
            setNonce((n) => n + 1);
          }}
        >
          처음부터
        </ToolButton>
        </span>
      </div>

      {showUrl && (
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-2xs text-gray-500">주소</span>
          <Input mono value={urlDraft ?? url} onChange={(e) => setUrlDraft(e.target.value)} aria-label="미리 보기 주소" />
          <ToolButton addClass="shrink-0 whitespace-nowrap" onClick={() => (urlDraft !== null ? (nav!.go(urlDraft), setUrlDraft(null)) : undefined)} disabled={urlDraft === null}>
            이동
          </ToolButton>
          <ToolButton addClass="shrink-0 whitespace-nowrap" onClick={() => nav!.back()} disabled={!nav!.canBack()}>
            ← 뒤로
          </ToolButton>
        </div>
      )}

      <div className="rounded-xl border-2 border-blue-600 bg-white p-4 min-h-[120px]">
        <Boundary key={`${nonce}-${mount}-${sc}-${level}-${JSON.stringify(variants)}`}>
          <QueryClientProvider client={rt.client}>{screen}</QueryClientProvider>
        </Boundary>
      </div>

      {alerts.length > 0 && <Notice items={alerts.map((a) => `alert: ${a}`)} />}

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semi text-gray-700">요청 기록 ({rt.exchanges.length})</span>
        {rt.exchanges.length === 0 ? (
          <span className="text-2xs text-gray-400">아직 보낸 요청이 없습니다. 화면에서 입력하고 제출 · 검색해 보세요.</span>
        ) : (
          <ol className="flex flex-col gap-1.5">
            {rt.exchanges.map((x, i) => (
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
    </div>
  );
}
