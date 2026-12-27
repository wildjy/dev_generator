import { QueryClientProvider } from '@tanstack/react-query';
import { useMemo, useReducer, useRef, useState } from 'react';
import { Provider as ReduxProvider } from 'react-redux';
import { analyzeScreen, loadSavedTestValues } from '@/entities/api';
import { withTestValues } from '@/features/form-codegen';
import type { ComponentInput, ComponentSettings } from '@/features/component-codegen';
import type { PreviewProps } from '@/shared/lib/generator';
import { DEFAULT_SIZE, MAX_ROWS } from '@/features/api-test';
import { ChipGroup, Input, Notice, ToolButton } from '@/shared/ui';
import { buildComponentPreview, canGrow, COMPONENT_SCENARIOS } from '../model/buildComponentPreview';
import type { PreviewScenario } from '../model/runtime';
import { useSavedFill } from '../model/useSavedFill';
import { Boundary, ExchangeList, FilterNote, SavedFillNote } from './parts';

/** 목 서버의 목록 데이터 개수 — 미리 보기에만 쓰고 생성 코드 · 응답 예시는 바꾸지 않는다 */
const ROW_CHOICES = [
  { value: 'example', label: '예시 그대로' },
  { value: '0', label: '0개' },
  { value: '30', label: '30개' },
  { value: '100', label: '100개' },
  { value: 'custom', label: '직접 입력' },
];

/**
 * UI 컴포넌트 미리 보기 — 생성된 목록 · 상세 · 입력 화면을 실제로 그린다.
 * 요청은 목 서버(응답 예시), 시나리오로 느린 응답(로딩) · 500 · 네트워크 오류(오류 + 다시 시도)를 본다.
 */
export function ComponentPreview({ input, settings, level, variants, result }: PreviewProps<ComponentInput, ComponentSettings>) {
  const [scenario, setScenario] = useState<PreviewScenario>('ok');
  const [rowChoice, setRowChoice] = useState('example');
  const [customRows, setCustomRows] = useState('50');
  const [nonce, setNonce] = useState(0);
  const [alerts, setAlerts] = useState<string[]>([]);
  const [, tick] = useReducer((x: number) => x + 1, 0);
  const tickRef = useRef(tick);
  tickRef.current = tick;
  const kind = input.api ? analyzeScreen(input.api).kind : 'none';
  const scenarios = COMPONENT_SCENARIOS.filter((s) => (!s.form || kind === 'form') && (!s.bulk || (kind === 'list' && !!input.bulk)));
  const sc = scenarios.some((s) => s.value === scenario) ? scenario : 'ok';

  const growable = useMemo(() => canGrow(input.api), [input.api]);
  const rows = !growable || rowChoice === 'example' ? null : Math.min(MAX_ROWS, Number(rowChoice === 'custom' ? customRows : rowChoice));

  // 입력 · 검색 화면의 2단계 폼 — API 테스트 저장값으로 채우기 (상태 · 폼 미리 보기와 같은 규칙)
  const { fill, setFill, seq: savedSeq } = useSavedFill();
  const filled = useMemo(() => {
    const r = input.form && input.api ? withTestValues(input.form, loadSavedTestValues(input.api)) : null;
    return { input: fill && r?.applied.length ? { ...input, form: r.input } : input, applied: r?.applied ?? [] };
    // savedSeq: API 테스트에서 저장값이 바뀌면 다시 읽는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, fill, savedSeq]);

  const built = useMemo(() => {
    try {
      return {
        rt: buildComponentPreview({
          input: filled.input,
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
  if (!rt) return <Notice tone="error" items={[`미리 보기를 만들지 못했습니다: ${built.error}`]} />;
  const View = rt.View;
  const screen = rt.store ? (
    <ReduxProvider store={rt.store}>
      <View {...rt.props} />
    </ReduxProvider>
  ) : (
    <View {...rt.props} />
  );
  const shownProps = Object.entries(rt.props).filter(([k]) => k !== 'onSelect');

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="w-16 shrink-0 text-2xs text-gray-500">목 서버</span>
        <ChipGroup options={scenarios.map(({ value, label }) => ({ value, label }))} value={sc} onChange={setScenario} />
      </div>
      {growable && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="w-16 shrink-0 text-2xs text-gray-500">데이터 개수</span>
          <ChipGroup options={ROW_CHOICES} value={rowChoice} onChange={setRowChoice} />
          {rowChoice === 'custom' && (
            <div className="w-24">
              <Input mono inputMode="numeric" value={customRows} onChange={(e) => setCustomRows(e.target.value.replace(/\D/g, '') && String(Math.min(MAX_ROWS, Number(e.target.value.replace(/\D/g, '')))))} aria-label={`데이터 개수 (최대 ${MAX_ROWS})`} />
            </div>
          )}
        </div>
      )}
      <ul className="flex flex-col gap-0.5 text-2xs text-gray-500">
        <li>※ 같은 레벨의 1단계 코드{rt.formFiles ? ` · 2단계 코드(${rt.formFiles}개 — ${input.flavor} · ${input.store})` : ''}와 함께 브라우저에서 실행합니다. 요청은 목 서버로 가고, 응답은 API 의 응답 예시입니다.</li>
        <li>※ 목 서버는 받은 값을 API 정보(필수 · 형식 · 선택지 · 규칙)로 검사해 틀리면 400 오류로, 검색 조건에 맞는 항목만 (없으면 빈 목록) 돌려줍니다. 정렬 · 페이지도 응답 예시의 행 안에서 흉내 냅니다.</li>
        <FilterNote filters={rt.filters} />
        {rows !== null && <li>※ 데이터 개수: 응답 예시의 행을 돌려써 {rows.toLocaleString()}개로 만든 것입니다 (최대 {MAX_ROWS.toLocaleString()}개). 미리 보기에만 쓰고 생성 코드 · 응답 예시는 바뀌지 않습니다. 요청에 페이지 크기가 없으면 {DEFAULT_SIZE}개씩 나눕니다.</li>}
        {shownProps.length > 0 && (
          <li>
            ※ 화면 props: <code className="font-mono break-all">{shownProps.map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(' · ')}</code> ("실행 테스트" 저장값, 없으면 필수 값만 예시로)
          </li>
        )}
        {rt.formFiles > 0 && <SavedFillNote applied={filled.applied} fill={fill} onFill={setFill} />}
        <li>※ Swagger 에서 가져온 응답 예시는 배열마다 1건입니다. {growable ? '여러 행 · 페이지는 위 "데이터 개수" 로 늘려 보거나, ' : '여러 행을 보려면 '}"실행 테스트" 에서 받은 응답을 응답 예시로 저장하세요.</li>
        {sc === 'validation' && <li>※ 서버가 "{rt.serverField}" 칸에 오류를 돌려줍니다. L4 부터 그 입력칸 아래에 보입니다.</li>}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semi text-gray-700">
          실제 화면 — <code className="font-mono">{rt.name}</code>
        </span>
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

      <div className="min-h-[120px] rounded-xl border-2 border-blue-600 bg-white p-4">
        <Boundary key={`${nonce}-${sc}-${rows}-${level}-${JSON.stringify(variants)}`}>
          <QueryClientProvider client={rt.client}>{screen}</QueryClientProvider>
        </Boundary>
      </div>

      {alerts.length > 0 && <Notice items={alerts.map((a) => `알림: ${a}`)} />}
      <ExchangeList exchanges={rt.exchanges} empty="아직 보낸 요청이 없습니다." />
    </div>
  );
}
