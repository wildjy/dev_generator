/**
 * API 테스트 페이지.
 * "API 연동" 에서 쌓은 API 의 생성 코드를 그대로 실행해 결과 · 오류 · 타입을 눈으로 확인한다.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CodeBlock } from '../framework/CodeBlock';
import { loadRaw, save } from '../framework/io';
import { ChipGroup, cn, Field, Input, Notice, PrimaryButton, Section, SelectBox, StatusBadge, TextArea, ToolButton } from '../framework/ui';
import type { Level } from '../framework/types';
import { apiItemKey, generateApiStack } from '../generators/apiQuery/generate';
import { defaultApiInput, defaultApiSettings, type ApiInput, type ApiSettings, type ParamRow } from '../generators/apiQuery/model';
import { buildSpec, type Spec } from '../generators/apiQuery/spec';
import { hasGate } from '../framework/gate';
import { defaultValue, runTest, SCENARIOS, type ErrorCategory, type Exchange, type RunResult, type Scenario } from './runtime';

const LEVELS: Level[] = [1, 2, 3, 4, 5];

/* ───────────────────────────── 작은 표시 부품 ───────────────────────────── */

const pretty = (text: string | undefined | null) => {
  if (text === undefined || text === null) return '';
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
};
const show = (v: unknown) => (v === undefined ? 'undefined' : JSON.stringify(v, null, 2));

const CATEGORY_LABEL: Record<ErrorCategory, string> = {
  http: 'HTTP 오류',
  network: '네트워크',
  timeout: '시간 초과',
  parse: '응답 형식',
  code: '코드 오류',
  runner: '응답 없음',
  unknown: '기타',
};

function Card({ title, aside, children, tone }: { title: string; aside?: ReactNode; children: ReactNode; tone?: 'ok' | 'err' }) {
  return (
    <section
      className={cn(
        'bg-white border rounded-xl px-4 py-3.5 flex flex-col gap-2.5 min-w-0',
        tone === 'err' ? 'border-[#f3b4a2]' : tone === 'ok' ? 'border-[#9fd8b8]' : 'border-grayBlue-200',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <b className="text-sm text-gray-900">{title}</b>
        {aside && <div className="flex items-center gap-1.5">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

const statusTone = (status?: number) => (status === undefined ? 'gray' : status < 300 ? 'teal' : status < 500 ? 'amber' : 'red');

export function MethodPill({ method }: { method: string }) {
  const color: Record<string, string> = { GET: 'bg-[#e3f4ea] text-[#1d7a46]', POST: 'bg-blue-50 text-blue-800', PUT: 'bg-[#fff4e0] text-[#b26b00]', PATCH: 'bg-[#f1e9ff] text-[#6b3fc4]', DELETE: 'bg-[#ffecea] text-red-700' };
  return <span className={cn('px-1.5 py-0.5 rounded text-2xs font-bold font-mono', color[method] ?? 'bg-gray-100')}>{method}</span>;
}

function KV({ rows }: { rows: [string, string][] }) {
  if (!rows.length) return <p className="text-2xs text-gray-400">없음</p>;
  return (
    <table className="plain-table w-full text-2xs font-mono">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k} className="border-t border-grayBlue-100 first:border-0">
            <td className="py-1 pr-3 text-gray-500 whitespace-nowrap align-top">{k}</td>
            <td className="py-1 text-gray-800 break-all">{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Mini({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <span className="text-3xs md:text-2xs font-semi text-gray-500">{label}</span>
      {children}
    </div>
  );
}

/** 쿼리스트링을 강조한 URL */
function UrlText({ url }: { url: string }) {
  const [base, qs] = url.split('?');
  return (
    <span className="font-mono text-xs break-all text-gray-900">
      {base}
      {qs !== undefined && (
        <>
          ?
          {qs.split('&').map((p, i) => {
            const [k, v = ''] = p.split('=');
            return (
              <span key={i}>
                {i > 0 && '&'}
                <span className="text-blue-800">{decodeURIComponent(k)}</span>=
                <span className={v === '' ? 'px-1 rounded bg-[#fff4e0] text-[#b26b00]' : 'text-gray-900'} title={v === '' ? '빈 값으로 전송됨' : undefined}>
                  {v === '' ? '(빈 값)' : decodeURIComponent(v)}
                </span>
              </span>
            );
          })}
        </>
      )}
    </span>
  );
}

/* ───────────────────────────── 결과 화면 ───────────────────────────── */

function ExchangeView({ ex, index, total }: { ex: Exchange; index: number; total: number }) {
  return (
    <div className="grid md:grid-cols-2 gap-3">
      <Card title={`요청${total > 1 ? ` ${index + 1}` : ''}`} aside={<MethodPill method={ex.method} />}>
        <UrlText url={ex.url} />
        <Mini label="요청 헤더">
          <KV rows={ex.reqHeaders} />
        </Mini>
        <Mini label="요청 본문">{ex.reqBody ? <CodeBlock code={pretty(ex.reqBody)} /> : <p className="text-2xs text-gray-400">없음</p>}</Mini>
      </Card>
      <Card
        title="응답"
        tone={ex.failed ? 'err' : undefined}
        aside={
          <>
            {ex.status !== undefined && (
              <StatusBadge tone={statusTone(ex.status)} bold>
                {ex.status} {ex.statusText}
              </StatusBadge>
            )}
            <span className="text-2xs text-gray-500">{ex.ms}ms</span>
          </>
        }
      >
        {ex.failed ? (
          <p className="text-xs text-red-700 font-mono">연결 실패 — {ex.failed}</p>
        ) : (
          <>
            <Mini label="응답 헤더">
              <KV rows={ex.resHeaders ?? []} />
            </Mini>
            <Mini label="응답 본문 (서버가 보낸 그대로)">{ex.resBody ? <CodeBlock code={pretty(ex.resBody)} /> : <p className="text-2xs text-gray-400">비어 있음</p>}</Mini>
          </>
        )}
      </Card>
    </div>
  );
}

function ResultView({ r, spec }: { r: RunResult; spec?: Spec }) {
  const typeSummary = r.typeRows && {
    ok: r.typeRows.filter((x) => x.status === 'ok').length,
    missing: r.typeRows.filter((x) => x.status === 'missing').length,
    type: r.typeRows.filter((x) => x.status === 'type').length,
    extra: r.typeRows.filter((x) => x.status === 'extra').length,
  };
  const typeBad = typeSummary && typeSummary.missing + typeSummary.type > 0;
  const last = r.exchanges[r.exchanges.length - 1];
  return (
    <div className="flex flex-col gap-3">
      {/* 요약 */}
      <div
        className={cn(
          'flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 rounded-xl border',
          r.ok ? (typeBad || r.warns.length ? 'bg-[#fff7e6] border-[#f5c46b]' : 'bg-[#eaf7ef] border-[#9fd8b8]') : 'bg-[#fff1ee] border-[#f3b4a2]',
        )}
      >
        <b className={cn('text-md', r.ok ? (typeBad ? 'text-[#8a5a00]' : 'text-[#1d7a46]') : 'text-red-700')}>
          {r.ok ? (typeBad ? '⚠ 성공했지만 응답 타입이 다릅니다' : '✓ 성공') : `✕ ${r.error?.name ?? '오류'}`}
        </b>
        <span className="text-xs text-gray-700">{r.ok ? `${r.kind === 'query' ? 'useQuery' : 'useMutation'} 가 데이터를 받았습니다` : r.error?.title}</span>
        <span className="flex-1" />
        <span className="flex flex-wrap items-center gap-1.5">
          <StatusBadge tone="gray">L{r.level}</StatusBadge>
          <StatusBadge tone="gray">{r.scenario === 'real' ? '실제 서버' : `목 · ${SCENARIOS.find((s) => s.id === r.scenario)?.label}`}</StatusBadge>
          {last?.status !== undefined && (
            <StatusBadge tone={statusTone(last.status)} bold>
              HTTP {last.status}
            </StatusBadge>
          )}
          {r.error && <StatusBadge tone="red">{CATEGORY_LABEL[r.error.category]}</StatusBadge>}
          <StatusBadge tone="gray">{r.ms}ms</StatusBadge>
        </span>
      </div>

      {r.exchanges.map((ex, i) => (
        <ExchangeView key={i} ex={ex} index={i} total={r.exchanges.length} />
      ))}
      {!r.exchanges.length && r.error && <Notice tone="warn">요청이 서버로 나가기 전에 멈췄습니다.</Notice>}

      {/* 반환값 / 오류 */}
      {r.ok ? (
        <Card title={r.kind === 'query' ? '반환값 — 훅의 data' : '반환값 — mutate 결과'} tone="ok" aside={spec && <span className="text-2xs font-mono text-gray-500">타입: {spec.respExpr}</span>}>
          <CodeBlock code={show(r.data)} />
          {spec?.wrapper && <p className="text-2xs text-gray-500">공통 래퍼에서 "{spec.wrapper.key}" 를 꺼낸 값입니다.</p>}
        </Card>
      ) : (
        r.error && (
          <Card title="오류" tone="err" aside={<StatusBadge tone="red" bold>{r.error.name}</StatusBadge>}>
            <p className="text-sm font-semi text-red-700">{r.error.title}</p>
            <Mini label="오류 메시지 (error.message)">
              <p className="font-mono text-xs text-gray-800 break-all">{r.error.message}</p>
            </Mini>
            {r.error.causes.length > 0 && (
              <Mini label="원인 / 동작">
                <ul className="list-disc pl-5 text-xs text-gray-700 flex flex-col gap-0.5">
                  {r.error.causes.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </Mini>
            )}
            {r.error.serverBody && (
              <Mini label="서버가 보낸 오류 본문 (error.response)">
                <CodeBlock code={pretty(r.error.serverBody)} />
              </Mini>
            )}
            {r.error.handling && (
              <Mini label="화면에서 처리하는 예">
                <CodeBlock code={r.error.handling} />
              </Mini>
            )}
          </Card>
        )
      )}

      {/* 타입 검사 */}
      {r.typeRows && typeSummary && (
        <Card
          title="응답 타입 검사"
          tone={typeBad ? 'err' : 'ok'}
          aside={
            <>
              <StatusBadge tone="teal">일치 {typeSummary.ok}</StatusBadge>
              {typeSummary.missing > 0 && <StatusBadge tone="red">누락 {typeSummary.missing}</StatusBadge>}
              {typeSummary.type > 0 && <StatusBadge tone="red">타입 다름 {typeSummary.type}</StatusBadge>}
              {typeSummary.extra > 0 && <StatusBadge tone="amber">추가 필드 {typeSummary.extra}</StatusBadge>}
            </>
          }
        >
          <p className="text-2xs text-gray-500">
            받은 값을 생성된 타입 <b className="font-mono">{r.expectedType}</b> (응답 예시 기준)과 비교했습니다. TypeScript 타입은 실행 중에 검사되지 않으므로, 다르면 화면에서 undefined 를 읽는 오류로 이어질 수 있습니다.
          </p>
          <div className="max-h-[320px] overflow-auto rounded-lg border border-grayBlue-100">
            <table className="plain-table w-full text-2xs">
              <thead className="sticky top-0 bg-grayBlue-50 text-gray-600">
                <tr>
                  <th className="text-left font-semi px-2 py-1.5">필드</th>
                  <th className="text-left font-semi px-2 py-1.5">기대 타입</th>
                  <th className="text-left font-semi px-2 py-1.5">받은 값</th>
                  <th className="text-left font-semi px-2 py-1.5 w-[72px]">결과</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {r.typeRows.map((row, i) => (
                  <tr key={i} className={cn('border-t border-grayBlue-100', row.status === 'missing' || row.status === 'type' ? 'bg-[#fff1ee]' : row.status === 'extra' ? 'bg-[#fff7e6]' : '')}>
                    <td className="px-2 py-1 text-gray-900">{row.path}</td>
                    <td className="px-2 py-1 text-blue-800">{row.expected}</td>
                    <td className="px-2 py-1 text-gray-700 break-all">{row.actual}</td>
                    <td className="px-2 py-1 font-sans">
                      {row.status === 'ok' ? (
                        <span className="text-[#1d7a46]">✓ 일치</span>
                      ) : row.status === 'missing' ? (
                        <span className="text-red-700 font-semi">✕ 누락</span>
                      ) : row.status === 'type' ? (
                        <span className="text-red-700 font-semi">✕ 타입 다름</span>
                      ) : (
                        <span className="text-[#b26b00]">＋ 추가</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* React Query */}
      <div className="grid md:grid-cols-2 gap-3">
        <Card title="React Query">
          <Mini label={r.kind === 'query' ? 'queryKey' : 'mutationKey'}>
            <p className="font-mono text-xs text-gray-900 break-all">{JSON.stringify(r.kind === 'query' ? r.queryKey : r.mutationKey) ?? '없음'}</p>
          </Mini>
          <div className="flex gap-6">
            <Mini label="상태 (status)">
              <span className="font-mono text-xs">{r.rqStatus ?? '-'}</span>
            </Mini>
            <Mini label="실패 횟수">
              <span className="font-mono text-xs">{r.failureCount ?? 0}</span>
            </Mini>
          </div>
          {r.invalidated && r.invalidated.length > 0 && (
            <Mini label="저장 후 무효화된 조회 캐시">
              <ul className="flex flex-col gap-1">
                {r.invalidated.map((x) => (
                  <li key={x.fn} className="flex items-center gap-2 text-xs">
                    <span className={x.invalidated ? 'text-[#1d7a46]' : 'text-red-700'}>{x.invalidated ? '✓' : '✕'}</span>
                    <b className="font-mono">{x.fn}</b>
                    <span className="font-mono text-gray-500 break-all">{JSON.stringify(x.key)}</span>
                  </li>
                ))}
              </ul>
            </Mini>
          )}
          {r.kind === 'mutation' && r.ok && !r.invalidated?.length && <p className="text-2xs text-gray-400">무효화할 조회(같이 쌓인 API)가 없거나 L1·L2 입니다.</p>}
          {r.warns.length > 0 && (
            <Mini label="응답 구조 경고 (L5 warnShape → console.warn)">
              {r.warns.map((w, i) => (
                <p key={i} className="text-2xs font-mono text-[#8a5a00] break-all">
                  {w}
                </p>
              ))}
            </Mini>
          )}
        </Card>
        <Card title="실행 순서">
          <ol className="flex flex-col gap-1">
            {r.steps.map((st, i) => (
              <li key={i} className="flex gap-2 text-2xs">
                <span className="w-4 shrink-0 text-right text-gray-400">{i + 1}</span>
                <span className={cn('font-mono break-all', /✕/.test(st) ? 'text-red-700' : /✓/.test(st) ? 'text-[#1d7a46]' : 'text-gray-700')}>{st}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}

/* ───────────────────────────── 요청 값 입력 ───────────────────────────── */

type Texts = Record<string, string>;

const rowsOf = (s: Spec): ParamRow[] => [...s.pathParams, ...s.queryParams, ...(s.bodyMode === 'rows' ? s.bodyRows : [])];

function initialTexts(input: ApiInput, s: Spec): Texts {
  const t: Texts = {};
  for (const r of rowsOf(s)) {
    const d = defaultValue(r.type);
    t[r.name] = r.required ? (Array.isArray(d) ? d.join(', ') : String(d)) : '';
  }
  if (s.enabledBy) t[s.enabledBy] = 'test';
  if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole') t.__body = pretty(input.bodyExample);
  return t;
}

function toValues(s: Spec, t: Texts): { values: Record<string, unknown>; errors: string[] } {
  const values: Record<string, unknown> = {};
  const errors: string[] = [];
  for (const r of rowsOf(s)) {
    const raw = (t[r.name] ?? '').trim();
    if (raw === '') {
      if (r.required) errors.push(`${r.name} 은(는) 필수입니다.`);
      continue;
    }
    if (r.type.endsWith('[]')) {
      // 배열: 쉼표로 구분 (예: 2026, 2025)
      const items = raw.split(',').map((x) => x.trim()).filter(Boolean);
      if (r.type === 'number[]') {
        if (items.some((x) => Number.isNaN(Number(x)))) errors.push(`${r.name} 은(는) 쉼표로 구분한 숫자여야 합니다.`);
        values[r.name] = items.map(Number);
      } else values[r.name] = items;
    } else if (r.type === 'number') {
      if (Number.isNaN(Number(raw))) errors.push(`${r.name} 은(는) 숫자여야 합니다.`);
      values[r.name] = Number(raw);
    } else if (r.type === 'boolean') values[r.name] = raw === 'true';
    else values[r.name] = raw;
  }
  if (s.enabledBy) values[s.enabledBy] = t[s.enabledBy] ?? '';
  if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole') {
    try {
      values.body = JSON.parse(t.__body || 'null');
    } catch (e) {
      errors.push(`요청 본문 JSON 오류: ${(e as Error).message}`);
    }
  }
  return { values, errors };
}

/* ───────────────────────────── 페이지 ───────────────────────────── */

export function ApiTester() {
  const settings = useMemo<ApiSettings>(() => ({ ...defaultApiSettings(), ...loadRaw<Partial<ApiSettings>>('api-query:settings', {}) }), []);
  const stack = useMemo(() => loadRaw<ApiInput[]>('api-query:stack', []), []);
  const fallback = useMemo(() => ({ ...defaultApiInput(), ...loadRaw<Partial<ApiInput>>('api-query:input', {}) }), []);
  const inputs = stack.length ? stack : [fallback];

  const [level, setLevel] = useState<Level>(() => loadRaw('tester:level', loadRaw<Level>('api-query:level', 3)));
  const [selKey, setSelKey] = useState(() => loadRaw('tester:selected', apiItemKey(inputs[0])));
  const [mode, setMode] = useState<'mock' | 'real'>(() => loadRaw('tester:mode', 'mock'));
  const [scenario, setScenario] = useState<Scenario>('ok');
  const [baseUrl, setBaseUrl] = useState(() => loadRaw('tester:baseUrl', 'http://localhost:8080'));
  const [headersText, setHeadersText] = useState(() => loadRaw('tester:headers', 'Authorization: Bearer '));
  const [textsByApi, setTextsByApi] = useState<Record<string, Texts>>({});
  const [history, setHistory] = useState<RunResult[]>([]);
  const [shown, setShown] = useState(0);
  const [matrix, setMatrix] = useState<RunResult[] | null>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [showCode, setShowCode] = useState(false);

  useEffect(() => save('tester:level', level), [level]);
  useEffect(() => save('tester:selected', selKey), [selKey]);
  useEffect(() => save('tester:mode', mode), [mode]);
  useEffect(() => save('tester:baseUrl', baseUrl), [baseUrl]);
  useEffect(() => save('tester:headers', headersText), [headersText]);

  const all = useMemo(() => inputs.map((input) => ({ input, spec: buildSpec(input, settings, level) })), [inputs, settings, level]);
  const files = useMemo(() => generateApiStack(inputs, settings, level).files, [inputs, settings, level]);
  const idx = Math.max(0, all.findIndex((x) => apiItemKey(x.input) === selKey));
  const cur = all[idx];
  const texts = textsByApi[apiItemKey(cur.input)] ?? initialTexts(cur.input, cur.spec);
  const setText = (k: string, v: string) => setTextsByApi({ ...textsByApi, [apiItemKey(cur.input)]: { ...texts, [k]: v } });

  const headers = useMemo(() => {
    const h: Record<string, string> = {};
    for (const line of headersText.split('\n')) {
      const m = line.match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
      if (m && m[2]) h[m[1]] = m[2];
    }
    return h;
  }, [headersText]);

  const prepare = () => {
    const { values, errors } = toValues(cur.spec, texts);
    setFormErrors(errors);
    if (mode === 'real' && !/^https?:\/\//.test(baseUrl)) errors.push('서버 주소는 http:// 또는 https:// 로 시작해야 합니다.');
    setFormErrors(errors);
    return errors.length ? null : values;
  };

  const run = async () => {
    const values = prepare();
    if (!values) return;
    setRunning('run');
    setMatrix(null);
    const r = await runTest({ files, settings, level, spec: cur.spec, input: cur.input, all, values, mode, scenario, baseUrl, headers });
    setHistory((h) => [r, ...h].slice(0, 20));
    setShown(0);
    setRunning(null);
  };

  const runAll = async () => {
    const values = prepare();
    if (!values) return;
    setRunning('all');
    const out: RunResult[] = [];
    for (const sc of SCENARIOS) {
      setMatrix([...out]);
      out.push(await runTest({ files, settings, level, spec: cur.spec, input: cur.input, all, values, mode: 'mock', scenario: sc.id, baseUrl, headers }));
    }
    setMatrix(out);
    setHistory((h) => [...out.slice().reverse(), ...h].slice(0, 30));
    setShown(-1);
    setRunning(null);
  };

  const current = shown >= 0 ? history[shown] : undefined;
  const apiFile = files.find((f) => f.path === 'api/index.ts');

  return (
    <div className="split">
      {/* 왼쪽: 설정 */}
      <div className="flex flex-col gap-3 min-w-0">
        <Section step={1} title="테스트할 API" desc={stack.length ? `"API 연동" 에서 쌓은 API ${stack.length}개` : '쌓인 API 가 없어 "API 연동" 의 현재 입력을 씁니다.'}>
          <ul className="flex flex-col gap-1.5">
            {all.map(({ input, spec }) => {
              const k = apiItemKey(input);
              const on = k === apiItemKey(cur.input);
              return (
                <li key={k}>
                  <button
                    type="button"
                    onClick={() => setSelKey(k)}
                    className={cn('w-full flex items-center gap-2 px-3 py-2 rounded-lg border text-left', on ? 'border-blue-800 bg-blue-50' : 'border-grayBlue-200 hover:bg-grayBlue-50')}
                  >
                    <MethodPill method={spec.method} />
                    <span className={cn('font-mono text-xs', on ? 'text-blue-800 font-semi' : 'text-gray-900')}>{spec.fnName}</span>
                    <span className="text-2xs text-gray-500 truncate">{input.description}</span>
                    <span className="flex-1" />
                    <StatusBadge tone={spec.isMutation ? 'amber' : 'teal'} size="sm">
                      {spec.isMutation ? 'useMutation' : 'useQuery'}
                    </StatusBadge>
                  </button>
                </li>
              );
            })}
          </ul>
          <Field label="실행할 생성 코드 레벨">
            <ChipGroup options={LEVELS.map((l) => ({ value: l, label: `L${l}` }))} value={level} onChange={(l) => setLevel(l as Level)} />
          </Field>
        </Section>

        <Section
          step={2}
          title="요청 값"
          desc={
            <>
              <span className="font-mono">{cur.spec.method} {cur.spec.rawPath}</span> — 선택 파라미터는 비워 두면 넘기지 않습니다.
            </>
          }
        >
          {rowsOf(cur.spec).length === 0 && !cur.spec.enabledBy && cur.spec.bodyMode !== 'exampleFields' && cur.spec.bodyMode !== 'exampleWhole' && (
            <p className="text-xs text-gray-500">넘길 값이 없는 API 입니다.</p>
          )}
          <div className="grid grid-cols-2 gap-3">
            {rowsOf(cur.spec).map((r) => (
              <Field
                key={r.name}
                label={`${r.name}${r.required ? ' *' : ''}`}
                hint={
                  <>
                    {r.in} · {r.type}
                    {r.type.endsWith('[]') ? ' · 쉼표로 구분' : ''}
                    {r.desc ? ` · ${r.desc}` : ''}
                  </>
                }
              >
                {r.type === 'boolean' ? (
                  <SelectBox
                    value={(texts[r.name] ?? '') as 'true' | 'false' | ''}
                    placeholder={r.required ? undefined : '(넘기지 않음)'}
                    options={[
                      { value: 'true', label: 'true' },
                      { value: 'false', label: 'false' },
                    ]}
                    onChange={(v) => setText(r.name, v)}
                  />
                ) : (
                  <Input mono value={texts[r.name] ?? ''} placeholder={r.required ? '' : '(넘기지 않음)'} onChange={(e) => setText(r.name, e.target.value)} />
                )}
              </Field>
            ))}
            {cur.spec.enabledBy && (
              <Field label={`${cur.spec.enabledBy} (enabled 조건)`} hint="빈 값이면 화면에서는 요청하지 않는 조건">
                <Input mono value={texts[cur.spec.enabledBy] ?? ''} onChange={(e) => setText(cur.spec.enabledBy, e.target.value)} />
              </Field>
            )}
          </div>
          {(cur.spec.bodyMode === 'exampleFields' || cur.spec.bodyMode === 'exampleWhole') && (
            <Field label="요청 본문 (JSON)" hint={`타입 ${cur.spec.bodyTypeName}`}>
              <TextArea mono rows={8} value={texts.__body ?? ''} onChange={(e) => setText('__body', e.target.value)} />
            </Field>
          )}
          <button type="button" className="self-start text-2xs text-gray-500 underline" onClick={() => setTextsByApi({ ...textsByApi, [apiItemKey(cur.input)]: initialTexts(cur.input, cur.spec) })}>
            기본값으로
          </button>
        </Section>

        <Section step={3} title="서버">
          <ChipGroup
            options={[
              { value: 'mock', label: '목 서버 (응답 예시로 흉내)' },
              { value: 'real', label: '실제 서버' },
            ]}
            value={mode}
            onChange={setMode}
          />
          {mode === 'mock' ? (
            <Field label="응답 시나리오" hint={SCENARIOS.find((s) => s.id === scenario)?.desc}>
              <ChipGroup options={SCENARIOS.map((s) => ({ value: s.id, label: s.label }))} value={scenario} onChange={setScenario} />
            </Field>
          ) : (
            <>
              <Field label="서버 주소 (origin)" hint={`요청 주소 = 서버 주소 + ${settings.stripPrefix || ''}/ + 경로`}>
                <Input mono value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="http://localhost:8080" />
              </Field>
              <Field label="요청 헤더 (한 줄에 하나, 이름: 값)" hint="값이 빈 줄은 보내지 않습니다">
                <TextArea mono rows={3} value={headersText} onChange={(e) => setHeadersText(e.target.value)} />
              </Field>
              <Notice
                tone="warn"
                items={[
                  hasGate()
                    ? '게이트를 거쳐 호출합니다. CORS 제약이 없고, 게이트가 보관한 로그인 쿠키가 함께 전송됩니다 (Swagger 연결 › 인증).'
                    : '브라우저에서 바로 호출하므로 서버가 CORS 를 허용해야 합니다. 막히면 "네트워크 오류" 로 보입니다. npm run gate 로 열면 게이트가 대신 호출합니다.',
                  '변경용(POST/PUT/PATCH/DELETE) API 는 실제 데이터가 바뀝니다. 테스트 서버에서만 실행하세요.',
                ]}
              />
            </>
          )}
        </Section>

        <div className="sticky bottom-0 pt-3 pb-1 bg-gradient-to-t from-[#f4f5f7] via-[#f4f5f7] to-transparent flex flex-col gap-2">
          {formErrors.length > 0 && <Notice tone="error" items={formErrors} />}
          <div className="flex gap-2">
            <PrimaryButton onClick={run} disabled={!!running}>
              {running === 'run' ? '실행 중…' : '테스트 실행 ▶'}
            </PrimaryButton>
            <ToolButton onClick={runAll} disabled={!!running} addClass="shrink-0 h-auto">
              {running === 'all' ? '실행 중…' : `시나리오 전체 (${SCENARIOS.length})`}
            </ToolButton>
          </div>
        </div>
      </div>

      {/* 오른쪽: 결과 */}
      <div className="flex flex-col gap-3 min-w-0">
        {matrix && (
          <Card title={`시나리오 전체 — ${cur.spec.method} ${cur.spec.fnName} · L${level}`} aside={running === 'all' && <span className="text-2xs text-gray-500">{matrix.length}/{SCENARIOS.length}</span>}>
            <p className="text-2xs text-gray-500">같은 요청에 서버가 다르게 응답할 때 생성 코드가 어떻게 동작하는지 보여 줍니다. 행을 누르면 자세히 봅니다.</p>
            <table className="plain-table w-full text-xs">
              <thead className="text-gray-500 text-2xs">
                <tr className="text-left">
                  <th className="font-semi py-1">시나리오</th>
                  <th className="font-semi py-1">HTTP</th>
                  <th className="font-semi py-1">결과</th>
                  <th className="font-semi py-1">오류 타입</th>
                  <th className="font-semi py-1 text-right">시간</th>
                </tr>
              </thead>
              <tbody>
                {matrix.map((r, i) => {
                  const st = r.exchanges[r.exchanges.length - 1]?.status;
                  const typeBad = r.typeRows?.some((x) => x.status === 'missing' || x.status === 'type');
                  const active = shown === -1 - i - 1;
                  return (
                    <tr
                      key={i}
                      onClick={() => setShown(-1 - i - 1)}
                      className={cn('border-t border-grayBlue-100 cursor-pointer hover:bg-grayBlue-50', active && 'bg-blue-50')}
                    >
                      <td className="py-1.5">{SCENARIOS.find((s) => s.id === r.scenario)?.label}</td>
                      <td className="py-1.5">{st !== undefined ? <StatusBadge tone={statusTone(st)} size="sm">{st}</StatusBadge> : <span className="text-gray-400">-</span>}</td>
                      <td className="py-1.5">
                        {r.ok ? (
                          typeBad || r.warns.length ? (
                            <span className="text-[#b26b00]">⚠ 성공 · 타입 다름{r.warns.length ? ' · 경고' : ''}</span>
                          ) : (
                            <span className="text-[#1d7a46]">✓ 성공</span>
                          )
                        ) : (
                          <span className="text-red-700">✕ {r.error ? CATEGORY_LABEL[r.error.category] : '오류'}</span>
                        )}
                      </td>
                      <td className="py-1.5 font-mono text-2xs text-gray-700">{r.error?.name ?? '-'}</td>
                      <td className="py-1.5 text-right text-2xs text-gray-500">{r.ms}ms</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}

        {(() => {
          const r = shown <= -2 && matrix ? matrix[-shown - 2] : current;
          if (!r)
            return (
              <div className="bg-white border border-dashed border-grayBlue-300 rounded-xl px-6 py-10 text-center">
                <p className="text-md font-semi text-gray-800">왼쪽에서 값을 넣고 테스트를 실행하세요</p>
                <p className="mt-2 text-xs text-gray-500 leading-relaxed">
                  "API 연동" 에서 만든 코드를 그대로 실행합니다.
                  <br />
                  요청 · 응답 · 반환값 · 오류 타입 · 응답 타입 검사 · queryKey · 캐시 무효화를 보여 줍니다.
                </p>
              </div>
            );
          return <ResultView r={r} spec={cur.spec} />;
        })()}

        {history.length > 0 && (
          <Card title="실행 기록" aside={<button type="button" className="text-2xs text-gray-500 underline" onClick={() => { setHistory([]); setMatrix(null); }}>지우기</button>}>
            <ul className="flex flex-col gap-1">
              {history.map((r, i) => (
                <li key={r.at + i}>
                  <button
                    type="button"
                    onClick={() => setShown(i)}
                    className={cn('w-full flex items-center gap-2 px-2 py-1 rounded text-left text-2xs hover:bg-grayBlue-50', shown === i && 'bg-blue-50')}
                  >
                    <span className={r.ok ? 'text-[#1d7a46]' : 'text-red-700'}>{r.ok ? '✓' : '✕'}</span>
                    <span className="font-mono text-gray-900">{r.api}</span>
                    <span className="text-gray-500">L{r.level} · {r.scenario === 'real' ? '실제 서버' : SCENARIOS.find((s) => s.id === r.scenario)?.label}</span>
                    <span className="flex-1" />
                    <span className="font-mono text-gray-500">{r.error?.name ?? `HTTP ${r.exchanges[r.exchanges.length - 1]?.status ?? '-'}`}</span>
                    <span className="text-gray-400">{new Date(r.at).toLocaleTimeString()}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {apiFile && (
          <Card title="실행한 생성 코드" aside={<button type="button" className="text-2xs text-gray-500 underline" onClick={() => setShowCode(!showCode)}>{showCode ? '접기' : `펼치기 (${files.length}개 파일)`}</button>}>
            {showCode ? (
              files.map((f) => (
                <Mini key={f.path} label={f.path}>
                  <CodeBlock code={f.code} />
                </Mini>
              ))
            ) : (
              <p className="text-2xs text-gray-500">"API 연동" 의 L{level} 출력과 같은 코드입니다 ({files.map((f) => f.path).join(', ')}).</p>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
