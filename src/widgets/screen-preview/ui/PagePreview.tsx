import { QueryClientProvider } from '@tanstack/react-query';
import { useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { Provider as ReduxProvider } from 'react-redux';
import { type PageInput, type PageSettings, screensOf } from '@/features/page-codegen';
import type { PreviewProps } from '@/shared/lib/generator';
import { ChipGroup, Notice, ToolButton } from '@/shared/ui';
import { canGrow, COMPONENT_SCENARIOS, errorScenarios } from '../model/buildComponentPreview';
import { buildPagePreview, type PagePreviewRuntime } from '../model/buildPagePreview';
import { fillPage } from '../model/fillPage';
import type { PreviewScenario } from '../model/runtime';
import { clearDrafts, useSavedFill } from '../model/useSavedFill';
import { AddressBar, Boundary, ExchangeList, FilterNote, RowCountNote, RowCountPicker, SavedFillNote, useRowCount } from './parts';

/** 지금 주소의 페이지 */
function CurrentPage({ rt, url }: { rt: PagePreviewRuntime; url: string }) {
  const page = rt.pageAt(url);
  if (!page) return <Notice tone="warn" items={['이 주소의 페이지가 없습니다 (실제 Next.js 에서는 404).']} />;
  return <page.View />;
}

/**
 * 페이지 조립 미리 보기 — 만든 라우트 파일을 주소에 맞춰 그리고, 화면의 버튼 · 행으로 페이지를 오간다.
 * 1 · 2 · 3단계 코드를 같은 레벨로 함께 만들어 쓰고, 요청은 목 서버(응답 예시)로 간다.
 */
export function PagePreview({ input, settings, level, variants, result }: PreviewProps<PageInput, PageSettings>) {
  const [scenario, setScenario] = useState<PreviewScenario>('ok');
  const [nonce, setNonce] = useState(0);
  const [alerts, setAlerts] = useState<string[]>([]);
  const [, tick] = useReducer((x: number) => x + 1, 0);
  const tickRef = useRef(tick);
  tickRef.current = tick;
  const scenarios = COMPONENT_SCENARIOS.filter((s) => (!s.form || !!input.form || !!input.edit) && (!s.bulk || !!input.main?.bulk)).concat(errorScenarios(screensOf(input)));
  const sc = scenarios.some((s) => s.value === scenario) ? scenario : 'ok';
  const growable = useMemo(() => canGrow(input.main?.api ?? null), [input.main]);
  const rowCount = useRowCount(growable);
  const { rows } = rowCount;

  // 검색 조건 · 등록 · 수정 칸과 주소 값 — API 테스트 저장값으로 채우기 (2 · 3단계 미리 보기와 같은 규칙)
  const { fill, setFill, seq: savedSeq } = useSavedFill();
  const filled = useMemo(() => {
    const r = fillPage(input);
    return fill ? r : { input, applied: r.applied };
    // savedSeq: API 테스트에서 저장값이 바뀌면 다시 읽는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, fill, savedSeq]);
  const fillable = filled.applied.length > 0 || !!input.main?.withSearch || !!input.form || !!input.edit || !input.main;

  const built = useMemo(() => {
    try {
      clearDrafts();
      return {
        rt: buildPagePreview({
          input: filled.input,
          item: filled.item,
          settings,
          level,
          variants,
          files: result.files,
          scenario: sc,
          rows,
          onChange: () => queueMicrotask(() => tickRef.current()),
          onAlert: (m) => setAlerts((a) => [...a, m]),
        }),
      };
    } catch (e) {
      return { error: (e as Error).message };
    }
    // nonce: "처음부터" 로 다시 만든다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filled, settings, level, variants, result, sc, rows, nonce]);

  const rt = built.rt;
  const url = useSyncExternalStore(rt?.nav.subscribe ?? (() => () => {}), rt?.nav.getUrl ?? (() => ''));
  if (!rt) return <Notice tone="error" items={[`미리 보기를 만들지 못했습니다: ${built.error}`]} />;
  const page = <CurrentPage rt={rt} url={url} />;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="w-16 shrink-0 text-2xs text-gray-500">목 서버</span>
        <ChipGroup options={scenarios.map(({ value, label }) => ({ value, label }))} value={sc} onChange={setScenario} />
      </div>
      {growable && <RowCountPicker {...rowCount} />}
      <ul className="flex flex-col gap-0.5 text-2xs text-gray-500">
        <li>※ 같은 레벨의 1 · 2 · 3단계 코드({rt.screenFiles}개)와 함께 브라우저에서 실행합니다. 행 · 버튼을 누르거나 주소를 바꿔 페이지를 오가 보세요.</li>
        <li>※ 목 서버는 응답 예시만 돌려줍니다 — 상세는 어느 행을 눌러도 같은 내용이고, 등록 · 수정한 값은 다시 불러오면 보이지 않습니다. 삭제한 항목은 목록에서 빠집니다.</li>
        <RowCountNote rows={rows} />
        {input.main?.withSearch && <FilterNote filters={rt.filters} />}
        {fillable && <SavedFillNote applied={filled.applied} fill={fill} onFill={setFill} />}
        {sc === 'validation' && <li>※ {input.form ? '등록' : '수정'}하면 서버가 "{rt.serverField}" 칸에 오류를 돌려줍니다.</li>}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semi text-gray-700">실제 페이지</span>
        <ToolButton
          mode="tertiary"
          onClick={() => {
            setAlerts([]);
            setNonce((n) => n + 1);
          }}
        >
          처음부터
        </ToolButton>
      </div>
      <AddressBar key={nonce} nav={rt.nav} url={url} />

      <div className="min-h-[120px] rounded-xl border-2 border-blue-600 bg-white">
        <Boundary key={`${nonce}-${fill}-${savedSeq}-${sc}-${rows}-${level}-${JSON.stringify(variants)}-${url.split('?')[0]}`}>
          <QueryClientProvider client={rt.client}>{rt.store ? <ReduxProvider store={rt.store}>{page}</ReduxProvider> : page}</QueryClientProvider>
        </Boundary>
      </div>

      {alerts.length > 0 && <Notice items={alerts.map((a) => `알림: ${a}`)} />}
      <ExchangeList exchanges={rt.exchanges} empty="아직 보낸 요청이 없습니다." />
    </div>
  );
}
