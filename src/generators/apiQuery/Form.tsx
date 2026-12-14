import { useMemo, useRef, useState } from 'react';
import {
  ChipGroup,
  Field,
  Input,
  MethodPill,
  Notice,
  PARAM_TONE,
  Section,
  SelectBox,
  TextArea,
  Toggle,
  ToolButton,
  cn,
} from '../../framework/ui';
import { infer, parseExample, type Shape } from './inferType';
import type { ApiInput, ApiSettings, KeyStyle, ParamRow, SchemaSource } from './model';
import { METHODS, emptyParam, schemaShape } from './model';
import { camelCase, toHookName } from './naming';
import { parseUrl, suggestFnName, toRelativePath } from './parseUrl';
import { analyzeApiUrl, type AnalyzeReport } from './analyze';

interface Props {
  value: ApiInput;
  onChange: (next: ApiInput) => void;
  settings: ApiSettings;
}

const STALE_PRESETS = [
  { label: '기본값 (설정 안 함)', value: '' },
  { label: '0 — 항상 새로 요청', value: '0' },
  { label: '1분', value: '1000 * 60' },
  { label: '5분', value: '1000 * 60 * 5' },
  { label: '10분', value: '1000 * 60 * 10' },
  { label: '1시간', value: '1000 * 60 * 60' },
  { label: '12시간', value: '1000 * 60 * 60 * 12' },
  { label: '24시간', value: '1000 * 60 * 60 * 24' },
  { label: 'Infinity — 다시 요청 안 함', value: 'Infinity' },
  { label: '직접 입력…', value: '__custom' },
];

const KEY_STYLES: { value: KeyStyle; label: string; hint: string }[] = [
  { value: 'fnName', label: '함수명 기반', hint: '기본' },
  { value: 'domainPrefix', label: '도메인 prefix', hint: '도메인 단위 일괄 무효화' },
  { value: 'paramsObject', label: '파라미터 객체', hint: '인자 순서 무관' },
  { value: 'static', label: '고정 키', hint: '파라미터 없는 API 전용' },
];

/** 메서드 · 용도에 맞춘 입력 예시 (placeholder) */
type Hint = { url: string; fn: string; desc: string; param: string; type: string; invalidate: string; body: string; response: string; note: string };
const HINTS: Record<string, Hint> = {
  'GET:query': {
    url: 'GET /api/v1/products?categoryId={categoryId}&page=1',
    fn: 'getProducts',
    desc: '상품 목록 조회',
    param: 'categoryId',
    type: 'ProductList',
    invalidate: '',
    body: '',
    response: '[\n  { "id": 101, "name": "무선 키보드", "price": 39000 }\n]',
    note: 'GET 은 조회용만 가능 — 파라미터는 path / query 로 전달',
  },
  'POST:query': {
    url: 'POST /api/v1/products/search',
    fn: 'searchProducts',
    desc: '상품 조건 검색',
    param: 'keyword',
    type: 'ProductSearchResult',
    invalidate: '',
    body: '{\n  "keyword": "키보드",\n  "categoryIds": [3, 7],\n  "page": 1\n}',
    response: '{\n  "total": 1,\n  "items": [{ "id": 101, "name": "무선 키보드" }]\n}',
    note: '검색 조건이 많아 body 로 받는 조회 API — useQuery 로 생성',
  },
  'POST:mutation': {
    url: 'POST /api/v1/orders',
    fn: 'createOrder',
    desc: '주문 생성',
    param: 'productId',
    type: 'CreateOrderResult',
    invalidate: 'getOrders, getProduct',
    body: '{\n  "productId": 101,\n  "quantity": 2\n}',
    response: '{\n  "orderId": "O-0001",\n  "status": "PENDING"\n}',
    note: '새 데이터 생성 — useMutation 으로 생성',
  },
  'PUT:mutation': {
    url: 'PUT /api/v1/products/{productId}',
    fn: 'updateProduct',
    desc: '상품 전체 수정',
    param: 'productId',
    type: 'ProductDetail',
    invalidate: 'getProducts, getProduct',
    body: '{\n  "name": "무선 키보드 v2",\n  "price": 42000,\n  "stock": 30\n}',
    response: '{\n  "id": 101,\n  "name": "무선 키보드 v2"\n}',
    note: '리소스 전체 교체 — 보통 path 로 대상 지정 + body 전체',
  },
  'PATCH:mutation': {
    url: 'PATCH /api/v1/products/{productId}/stock',
    fn: 'updateProductStock',
    desc: '재고만 수정',
    param: 'stock',
    type: '',
    invalidate: 'getProduct',
    body: '{\n  "stock": 30\n}',
    response: '',
    note: '일부 필드만 수정 — 바꿀 값만 body 로 전달',
  },
  'DELETE:mutation': {
    url: 'DELETE /api/v1/products/{productId}',
    fn: 'deleteProduct',
    desc: '상품 삭제',
    param: 'productId',
    type: '',
    invalidate: 'getProducts',
    body: '',
    response: '',
    note: '삭제 — 보통 path 로 대상 지정, 응답 없음(void)',
  },
};
const hintOf = (v: ApiInput): Hint => HINTS[`${v.method}:${v.purpose}`] ?? HINTS[`${v.method}:mutation`] ?? HINTS['GET:query'];

const TYPE_OPTIONS = [
  { value: 'string' as const, label: 'string' },
  { value: 'number' as const, label: 'number' },
  { value: 'boolean' as const, label: 'boolean' },
  { value: 'string[]' as const, label: 'string[]' },
  { value: 'number[]' as const, label: 'number[]' },
];

function keyPreview(v: ApiInput, style: KeyStyle): string {
  const fn = `'${v.fnName || 'fnName'}'`;
  const names = v.params.filter((p) => p.name.trim() && p.in !== 'body').map((p) => p.name.trim());
  if (v.bodyExample.trim() || v.params.some((p) => p.in === 'body' && p.name.trim())) names.push('body');
  switch (style) {
    case 'domainPrefix':
      return `['${camelCase(v.domain) || 'common'}', ${[fn, ...names].join(', ')}]`;
    case 'paramsObject':
      return names.length ? `[${fn}, { ${names.join(', ')} }]` : `[${fn}]`;
    case 'static':
      return `[${fn}]`;
    default:
      return `[${[fn, ...names].join(', ')}]`;
  }
}

/** 예시 JSON 요약 (루트 형태 · 필드 수) */
function describeShape(s: Shape): string {
  const count = (o: Shape): number =>
    o.kind === 'object' ? o.fields.length + o.fields.reduce((n, f) => n + count(f.shape), 0)
    : o.kind === 'array' ? count(o.item)
    : o.kind === 'union' ? o.options.reduce((n, x) => n + count(x), 0)
    : 0;
  const root =
    s.kind === 'array' ? `배열 (요소: ${s.item.kind === 'object' ? '객체' : s.item.kind === 'prim' ? s.item.t : s.item.kind})`
    : s.kind === 'object' ? '객체'
    : s.kind === 'prim' ? s.t
    : s.kind;
  return `루트: ${root} · 전체 필드 ${count(s)}개`;
}

function JsonStatus({ text, emptyHint }: { text: string; emptyHint: string }) {
  if (!text.trim()) return <span className="text-2xs text-gray-400">{emptyHint}</span>;
  const r = parseExample(text);
  if (!r.ok) return <span className="text-2xs text-[#c2410c]">JSON 이 아닙니다 → 텍스트 응답으로 처리 ({r.error})</span>;
  return <span className="text-2xs text-[#138a52]">✔ JSON 정상 · {describeShape(infer(r.value))}</span>;
}

/** Swagger 에서 가져온 구조를 쓰는 중인지 */
function SchemaStatus({ src, text }: { src?: SchemaSource; text: string }) {
  if (!src) return null;
  return schemaShape(src, text) ? (
    <span className="text-2xs text-[#6b3fc4]">◆ Swagger 스키마로 타입 생성 (nullable · 선택 필드 · enum · 설명 반영)</span>
  ) : (
    <span className="text-2xs text-[#8a5a00]">예시를 고쳐서 Swagger 스키마 대신 이 예시로 타입을 추론합니다. 되돌리려면 Swagger 연결에서 다시 쌓으세요.</span>
  );
}

/**
 * 주소를 부분별로 색칠해 보여 준다 (입력칸 아래 "구조 보기").
 * origin · 공통 prefix = 흐림, 경로 파라미터 = 보라, 쿼리 키 = 청록 (선택은 점선 밑줄), 값 = 회색
 */
function UrlAnatomy({ v, prefix }: { v: ApiInput; prefix: string }) {
  const p = parseUrl(v.url);
  if (!v.url.trim() || !p.fullPath) return null;
  const method = p.method ?? v.method;
  const origin = /^[a-z]+:\/\/[^/]+/i.exec(p.fullPath)?.[0] ?? '';
  const norm = prefix.trim().replace(/\/+$/, '');
  const normPrefix = norm && !norm.startsWith('/') ? `/${norm}` : norm;
  const hasPrefix = !!normPrefix && (p.path === normPrefix || p.path.startsWith(`${normPrefix}/`));
  const rest = hasPrefix ? p.path.slice(normPrefix.length) : p.path;
  const qIdx = p.normalized.indexOf('?');
  const query = qIdx >= 0 ? p.normalized.slice(qIdx + 1) : '';
  const rowOf = (name: string) => v.params.find((r) => r.name === name);

  return (
    <div className="flex flex-col gap-1.5 px-3 py-2 rounded-lg border border-grayBlue-200 bg-grayBlue-50">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <MethodPill method={method} />
        <code className="font-mono text-xs break-all leading-6">
          {origin && <span className="text-gray-400">{origin}</span>}
          {hasPrefix && (
            <span className="text-gray-400 line-through decoration-gray-300" title="공통 prefix — apiClient prefixUrl 에 포함되어 생성 코드에서 빠짐">
              {normPrefix}
            </span>
          )}
          {rest.split(/(\{[^}]+\}|:[A-Za-z_$][\w$]*)/).map((seg, i) =>
            /^\{.+\}$|^:/.test(seg) ? (
              <span key={i} className={cn('px-1 rounded font-semi', PARAM_TONE.path.chip)} title="경로 파라미터">
                {seg}
              </span>
            ) : (
              <span key={i} className="text-gray-900">
                {seg}
              </span>
            ),
          )}
          {query && <span className="text-gray-400">?</span>}
          {query.split('&').filter(Boolean).map((pair, i) => {
            const eq = pair.indexOf('=');
            const key = decodeURIComponent(eq >= 0 ? pair.slice(0, eq) : pair).replace(/\[\]$/, '');
            const val = eq >= 0 ? pair.slice(eq + 1) : '';
            const row = rowOf(key);
            const optional = row ? !row.required : false;
            return (
              <span key={i}>
                {i > 0 && <span className="text-gray-400">&amp;</span>}
                <span
                  className={cn('font-semi', PARAM_TONE.query.text, optional && 'underline decoration-dotted underline-offset-4')}
                  title={optional ? '선택 쿼리 — 값이 없으면 요청에서 빠짐' : '쿼리 파라미터'}
                >
                  {key}
                </span>
                {eq >= 0 && <span className="text-gray-400">=</span>}
                {val && <span className={/^\{.*\}$/.test(decodeURIComponent(val)) ? 'text-[#5fa8a0]' : 'text-gray-500'}>{decodeURIComponent(val)}</span>}
              </span>
            );
          })}
        </code>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-gray-500">
        <span className="flex items-center gap-1">
          <span className={cn('px-1 rounded font-semi font-mono', PARAM_TONE.path.chip)}>{'{path}'}</span> 경로 파라미터
        </span>
        <span className="flex items-center gap-1">
          <span className={cn('font-semi font-mono', PARAM_TONE.query.text)}>query</span> 쿼리 (점선 = 선택)
        </span>
        {(origin || hasPrefix) && (
          <span className="flex items-center gap-1">
            <span className="font-mono text-gray-400 line-through">prefix</span> 생성 코드에서 빠지는 부분
          </span>
        )}
      </div>
    </div>
  );
}

/** "URL 분석" 결과 — 무엇을 채우고 바꿨는지 보여 준다 */
function AnalyzeResult({ report: r, onClose, onPrune }: { report: AnalyzeReport; onClose: () => void; onPrune: (ids: string[]) => void }) {
  const Chip = ({ name, where, extra }: { name: string; where: ParamRow['in']; extra?: string }) => (
    <span className={cn('px-1.5 py-0.5 rounded font-mono font-semi', PARAM_TONE[where].chip)}>
      {name}
      {extra && <span className="font-normal opacity-80"> {extra}</span>}
    </span>
  );
  const rows: { label: string; body: React.ReactNode }[] = [];
  if (r.fromCurl) rows.push({ label: 'curl', body: <span>헤더 등은 빼고 "메서드 주소" 한 줄로 정리했습니다</span> });
  if (r.method) rows.push({ label: '메서드', body: <span className="flex items-center gap-1.5"><MethodPill method={r.method} />{r.methodChanged ? '로 바꿨습니다' : '(그대로)'}</span> });
  if (r.added.length)
    rows.push({
      label: `추가 ${r.added.length}`,
      body: <span className="flex flex-wrap gap-1">{r.added.map((a) => <Chip key={a.name} name={a.name} where={a.in} extra={a.type !== 'string' ? a.type : undefined} />)}</span>,
    });
  if (r.typeChanged.length)
    rows.push({
      label: '타입 변경',
      body: <span className="flex flex-wrap gap-1">{r.typeChanged.map((c) => <Chip key={c.name} name={c.name} where="query" extra={`${c.from} → ${c.to}`} />)}</span>,
    });
  if (r.movedToPath.length)
    rows.push({ label: '위치 변경', body: <span className="flex flex-wrap gap-1">{r.movedToPath.map((n) => <Chip key={n} name={n} where="path" extra="→ path" />)}</span> });
  if (r.kept.length) rows.push({ label: '기존 유지', body: <span className="font-mono text-gray-600">{r.kept.join(', ')}</span> });
  if (r.fnName) rows.push({ label: '함수명', body: <span className="font-mono"><span className="text-gray-400">{r.fnName.from || '(비어 있음)'}</span> → <b className="text-gray-900">{r.fnName.to}</b></span> });
  if (r.domain) rows.push({ label: '도메인', body: <span className="font-mono"><span className="text-gray-400">{r.domain.from || '(비어 있음)'}</span> → <b className="text-gray-900">{r.domain.to}</b></span> });
  if (r.bodyFilled) rows.push({ label: '요청 본문', body: <span>curl -d 의 JSON 을 ⑦ Request Body 예시에 넣었습니다</span> });

  return (
    <div className="flex flex-col gap-1.5 px-3 py-2.5 rounded-lg border border-blue-100 bg-[#2f6bff]/[0.04] text-2xs">
      <div className="flex items-center justify-between gap-2">
        <b className="text-blue-800 text-xs">URL 분석 결과</b>
        <button type="button" className="row-icon text-gray-400 hover:text-gray-700" title="닫기" onClick={onClose}>
          ✕
        </button>
      </div>
      {r.empty ? (
        <span className="text-[#b45309]">주소에서 경로나 파라미터를 찾지 못했습니다. "GET /api/v1/products?page=1" 이나 curl 명령 형태인지 확인하세요.</span>
      ) : rows.length === 0 && !r.stale.length ? (
        <span className="text-gray-600">바뀐 것이 없습니다. 입력이 이미 주소와 같습니다.</span>
      ) : (
        <dl className="grid grid-cols-[72px_1fr] gap-x-2 gap-y-1 items-center">
          {rows.map((row) => (
            <div key={row.label} className="contents">
              <dt className="text-gray-500">{row.label}</dt>
              <dd className="text-gray-800 min-w-0">{row.body}</dd>
            </div>
          ))}
        </dl>
      )}
      {r.stale.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-grayBlue-100">
          <span className="text-[#b45309]">주소에 없는 파라미터</span>
          {r.stale.map((s) => <Chip key={s.id} name={s.name} where={s.in} />)}
          <ToolButton addClass="ml-auto h-7 md:h-7 lg:h-7 px-2 text-2xs md:text-2xs lg:text-2xs whitespace-nowrap" onClick={() => onPrune(r.stale.map((s) => s.id))}>
            목록에서 정리
          </ToolButton>
        </div>
      )}
    </div>
  );
}

/** 파라미터 위치별 개수 칩 */
function ParamCounts({ params }: { params: ParamRow[] }) {
  const named = params.filter((p) => p.name.trim());
  const count = (w: ParamRow['in']) => named.filter((p) => p.in === w).length;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span>{named.length}개</span>
      {(['path', 'query', 'body'] as const).map((w) =>
        count(w) ? (
          <span key={w} className={cn('px-1.5 py-0.5 rounded font-mono font-semi', PARAM_TONE[w].chip)}>
            {w} {count(w)}
          </span>
        ) : null,
      )}
    </span>
  );
}

export function ApiForm({ value: v, onChange, settings }: Props) {
  const set = <K extends keyof ApiInput>(k: K, val: ApiInput[K]) => onChange({ ...v, [k]: val });
  const isMutation = v.method !== 'GET' && v.purpose === 'mutation';
  const parsed = useMemo(() => parseUrl(v.url), [v.url]);
  const rel = toRelativePath(parsed.path, settings.stripPrefix);

  /** URL 분석 결과 — 분석한 주소 그대로일 때만 보여 준다 */
  const [analysis, setAnalysis] = useState<{ url: string; report: AnalyzeReport } | null>(null);

  /** URL 에서 메서드 · 파라미터 · 함수명 · 도메인을 채운다 (기존 행은 유지, 규칙은 analyze.ts) */
  // 마지막으로 분석한 주소 — 주소 칸을 고친 뒤 분석해도 "자동으로 만든 이름"인지 판단하려고 기억한다
  const lastAnalyzed = useRef(v.url);
  const analyzeUrl = (raw = v.url) => {
    const { next, report } = analyzeApiUrl(v, raw, settings.stripPrefix, [lastAnalyzed.current, v.url]);
    lastAnalyzed.current = next.url;
    onChange(next);
    setAnalysis({ url: next.url, report });
  };

  const setParam = (id: string, patch: Partial<ParamRow>) =>
    set('params', v.params.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const moveParam = (id: string, dir: -1 | 1) => {
    const i = v.params.findIndex((p) => p.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= v.params.length) return;
    const next = [...v.params];
    [next[i], next[j]] = [next[j], next[i]];
    set('params', next);
  };

  const formatJson = (k: 'responseExample' | 'bodyExample') => {
    const r = parseExample(v[k]);
    if (r.ok) set(k, JSON.stringify(r.value, null, 2));
  };

  const h = hintOf(v);
  const staleIsPreset = STALE_PRESETS.some((s) => s.value === v.staleTime && s.value !== '__custom');
  const unknownPathParams = parsed.pathParams.filter((n) => !v.params.some((p) => p.name === n));

  return (
    <div className="flex flex-col gap-3">
      {/* ① API 주소 */}
      <Section
        step={1}
        tone="blue"
        title="API 주소"
        desc={'Swagger 의 "GET /path?x={x}" 형태나 curl 명령을 붙여넣으면 바로 분석해 메서드 · 파라미터 · 함수명 · 도메인을 채웁니다. 주소를 고친 뒤에는 "URL 분석"을 다시 누르세요 (기존 행은 유지, 바뀐 점은 결과 박스에 표시). 같은 쿼리가 여러 번 나오면(ids=1&ids=2) 배열로 잡습니다.'}
        aside={
          <ToolButton mode="tertiary" onClick={() => analyzeUrl()} disabled={!v.url.trim()} title="주소에서 메서드 · 파라미터 · 함수명 · 도메인을 읽어 아래 입력을 채웁니다">
            URL 분석
          </ToolButton>
        }
      >
        <TextArea
          mono
          rows={2}
          value={v.url}
          placeholder={h.url}
          onChange={(e) => set('url', e.target.value)}
          onPaste={(e) => {
            // 비어 있는 상태에서 붙여넣으면 바로 분석
            if (v.url.trim()) return;
            const text = e.clipboardData.getData('text');
            if (!text.trim()) return;
            e.preventDefault();
            analyzeUrl(text.trim());
          }}
        />
        <UrlAnatomy v={v} prefix={settings.stripPrefix} />
        {analysis && analysis.url === v.url && (
          <AnalyzeResult
            report={analysis.report}
            onClose={() => setAnalysis(null)}
            onPrune={(ids) => {
              set('params', v.params.filter((r) => !ids.includes(r.id)));
              setAnalysis({ ...analysis, report: { ...analysis.report, stale: [] } });
            }}
          />
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-gray-500">
          <span>
            ky 상대경로{' '}
            <code className="px-1.5 py-0.5 rounded bg-grayBlue-100 text-gray-800 font-mono">
              {rel
                ? rel.split(/(\{[^}]+\})/).map((seg, i) =>
                    seg.startsWith('{') ? (
                      <span key={i} className={cn('font-semi', PARAM_TONE.path.text)}>
                        {seg}
                      </span>
                    ) : (
                      seg
                    ),
                  )
                : '-'}
            </code>
          </span>
          {settings.stripPrefix && <span>prefix "{settings.stripPrefix}" 제거됨</span>}
          {!settings.stripPrefix && v.url.trim() && <span>공통 prefix 는 ⚙ 프로젝트 설정에서 제거할 수 있습니다</span>}
        </div>
        {unknownPathParams.length > 0 && (
          <Notice tone="warn" items={[`경로 파라미터 ${unknownPathParams.map((n) => `{${n}}`).join(', ')} 가 아직 파라미터 목록에 없습니다. "URL 분석"을 누르세요.`]} />
        )}
      </Section>

      {/* ② 메서드 · 용도 */}
      <Section step={2} tone="blue" title="메서드 · 용도" aside={<MethodPill method={v.method} addClass="text-xs" />}>
        <ChipGroup
          options={METHODS.map((m) => ({ value: m, label: m }))}
          value={v.method}
          onChange={(m) => onChange({ ...v, method: m, purpose: m === 'GET' ? 'query' : m === 'POST' ? v.purpose : 'mutation' })}
        />
        <div className="flex flex-wrap items-center gap-3">
          <ChipGroup
            options={[
              { value: 'query', label: '조회용 → useQuery' },
              { value: 'mutation', label: '변경용 → useMutation', disabled: v.method === 'GET' },
            ]}
            value={v.purpose}
            onChange={(p) => set('purpose', p)}
          />
          <span className="text-2xs text-gray-400">
            {h.note}
          </span>
        </div>
      </Section>

      {/* ③ 이름 · 설명 */}
      <Section step={3} tone="gray" title="이름 · 설명">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="도메인" hint={<>→ {camelCase(v.domain) || 'common'}Api · {camelCase(v.domain) || 'common'}Keys</>}>
            <Input value={v.domain} onChange={(e) => set('domain', e.target.value)} placeholder="common" />
          </Field>
          <Field label="API 함수명">
            <div className="flex gap-2">
              <Input value={v.fnName} onChange={(e) => set('fnName', e.target.value)} placeholder={h.fn} />
              <ToolButton addClass="shrink-0 whitespace-nowrap h-10 md:h-10 lg:h-10" onClick={() => set('fnName', suggestFnName(parsed.path, v.method, isMutation))}>
                제안
              </ToolButton>
            </div>
          </Field>
          <Field label="훅 이름 (비우면 자동)">
            <Input value={v.hookName} onChange={(e) => set('hookName', e.target.value)} placeholder={toHookName(camelCase(v.fnName) || 'callApi', isMutation)} />
          </Field>
          <Field label="설명 (주석에 들어감)">
            <Input value={v.description} onChange={(e) => set('description', e.target.value)} placeholder={h.desc} />
          </Field>
        </div>
      </Section>

      {/* ④ 파라미터 */}
      <Section
        step={4}
        tone="violet"
        title="파라미터"
        sub={<ParamCounts params={v.params} />}
        aside={
          <ToolButton mode="tertiary" onClick={() => set('params', [...v.params, emptyParam({ in: v.method === 'GET' ? 'query' : 'query' })])}>
            + 추가
          </ToolButton>
        }
      >
        {v.params.length === 0 ? (
          <Notice items={['파라미터가 없는 API 라면 그대로 두세요.', 'path / query / body 위치를 지정하면 레벨별로 알맞게 전달 코드를 만듭니다.']} />
        ) : (
          <div className="flex flex-col gap-2">
            <ul className="flex flex-col gap-0.5 text-2xs text-[#d92d20]">
              <li>※ URL 분석으로 추가된 파라미터는 모두 "필수"입니다. 선택 파라미터는 필수 스위치를 꺼 주세요.</li>
              <li>※ 한 번만 나온 쿼리(예: ids=1)는 단일 값으로 잡힙니다. 여러 값을 받는다면 타입을 number[] / string[] 로 바꿔 주세요.</li>
            </ul>
            <div className="hidden md:grid param-grid text-2xs text-gray-600 font-semi pl-3 pr-1">
              <span>이름</span>
              <span>타입</span>
              <span>위치</span>
              <span className="text-center">필수</span>
              <span>설명</span>
              <span />
            </div>
            {v.params.map((p, i) => (
              <div
                key={p.id}
                className={cn('param-grid items-center p-2 md:py-1.5 md:pr-1 md:pl-2 rounded-lg border-l-4', PARAM_TONE[p.in].bar, PARAM_TONE[p.in].row)}
              >
                <Input value={p.name} onChange={(e) => setParam(p.id, { name: e.target.value })} placeholder={h.param} mono addClass={`ptext-${p.in}`} />
                <SelectBox name={`type-${p.id}`} value={p.type} options={TYPE_OPTIONS} onChange={(t) => setParam(p.id, { type: t })} />
                <SelectBox
                  name={`in-${p.id}`}
                  value={p.in}
                  options={[
                    { value: 'path', label: 'path' },
                    { value: 'query', label: 'query' },
                    ...(v.method === 'GET' ? [] : [{ value: 'body' as const, label: 'body' }]),
                  ]}
                  onChange={(where) => setParam(p.id, { in: where, required: where === 'path' ? true : p.required })}
                />
                <div className="flex justify-center">
                  <Toggle
                    size="sm"
                    checked={p.in === 'path' ? true : p.required}
                    disabled={p.in === 'path'}
                    onChange={(e) => setParam(p.id, { required: e.target.checked })}
                    aria-label={`${p.name || '파라미터'} 필수`}
                  />
                </div>
                <Input value={p.desc} onChange={(e) => setParam(p.id, { desc: e.target.value })} placeholder="설명" />
                <div className="flex items-center gap-0.5 text-gray-400">
                  <button type="button" className="row-icon" title="위로" disabled={i === 0} onClick={() => moveParam(p.id, -1)}>
                    ↑
                  </button>
                  <button type="button" className="row-icon" title="아래로" disabled={i === v.params.length - 1} onClick={() => moveParam(p.id, 1)}>
                    ↓
                  </button>
                  <button type="button" className="row-icon hover:text-red-700" title="삭제" onClick={() => set('params', v.params.filter((x) => x.id !== p.id))}>
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {v.method !== 'GET' && <span className="text-2xs text-gray-400">body 필드가 많으면 아래 "Request Body 예시"에 JSON 을 붙여넣는 편이 빠릅니다.</span>}
      </Section>

      {/* ⑤ Query / Mutation 옵션 */}
      {!isMutation ? (
        <Section step={5} tone="teal" title="queryKey · useQuery 옵션" desc="queryKey 는 캐시 주소입니다. 파라미터가 바뀌면 키도 달라져야 합니다.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2" role="radiogroup">
            {KEY_STYLES.map((k) => {
              const on = v.keyStyle === k.value;
              return (
                <button
                  key={k.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set('keyStyle', k.value)}
                  className={cn(
                    'text-left px-3 py-2 rounded-lg border transition-colors',
                    on ? 'border-blue-800 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-400',
                  )}
                >
                  <span className={cn('text-sm', on ? 'text-blue-800 font-semi' : 'text-gray-800')}>{k.label}</span>
                  <span className="ml-2 text-2xs text-gray-400">{k.hint}</span>
                  <code className="block mt-1 text-[12px] text-gray-600 break-all font-mono">{keyPreview(v, k.value)}</code>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="staleTime" hint={!staleIsPreset && v.staleTime ? 'ms 단위 식을 그대로 입력' : undefined}>
              <SelectBox
                value={staleIsPreset ? v.staleTime : '__custom'}
                options={STALE_PRESETS.filter((s) => s.value !== '')}
                placeholder={STALE_PRESETS[0].label}
                onChange={(val) => set('staleTime', val === '__custom' ? '1000 * 30' : val)}
              />
              {!staleIsPreset && <Input mono value={v.staleTime} onChange={(e) => set('staleTime', e.target.value)} placeholder="1000 * 30" />}
            </Field>
            <Field label="refetchOnWindowFocus">
              <SelectBox
                value={v.refetchOnWindowFocus === 'default' ? '' : v.refetchOnWindowFocus}
                placeholder="기본값 (true)"
                options={[
                  { value: 'false', label: 'false — 탭 복귀 시 재요청 안 함' },
                  { value: 'true', label: 'true — 명시' },
                ]}
                onChange={(val) => set('refetchOnWindowFocus', (val || 'default') as ApiInput['refetchOnWindowFocus'])}
              />
            </Field>
            <Field label="추가 enabled 조건" hint="훅 인자로 추가되고 값이 있을 때만 요청">
              <Input mono value={v.enabledBy} onChange={(e) => set('enabledBy', e.target.value)} placeholder="userId" />
            </Field>
          </div>
        </Section>
      ) : (
        <Section step={5} tone="rose" title="useMutation 옵션" desc="저장 후 다시 불러와야 하는 조회 API 를 적으면 성공 시 캐시를 무효화합니다. (L3 이상)">
          <Field label="무효화할 조회 함수명 (쉼표 구분)">
            <Input mono value={v.invalidateKeys} onChange={(e) => set('invalidateKeys', e.target.value)} placeholder={h.invalidate || 'getProducts, getProduct'} />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-2xs text-gray-500">무효화 키 방식</span>
            <ChipGroup
              options={KEY_STYLES.filter((k) => k.value === 'fnName' || k.value === 'domainPrefix').map((k) => ({ value: k.value, label: k.label }))}
              value={v.keyStyle === 'domainPrefix' ? 'domainPrefix' : 'fnName'}
              onChange={(k) => set('keyStyle', k)}
            />
          </div>
        </Section>
      )}

      {/* ⑥ 응답 타입 */}
      <Section
        step={6}
        tone="green"
        title="응답 타입"
        sub="Response Example Value"
        aside={<ToolButton onClick={() => formatJson('responseExample')}>JSON 정렬</ToolButton>}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="타입 이름 (비우면 함수명 기반)">
            <Input mono value={v.typeName} onChange={(e) => set('typeName', e.target.value)} placeholder={h.type || `${(v.fnName || 'getProducts').replace(/^\w/, (c) => c.toUpperCase())}Response`} />
          </Field>
          <Field label="응답 처리">
            <SelectBox
              value={v.responseKind === 'auto' ? '' : v.responseKind}
              placeholder="자동 판단"
              options={[
                { value: 'json', label: 'JSON — response.json()' },
                { value: 'text', label: '텍스트 — response.text()' },
                { value: 'void', label: '응답 없음 — void' },
              ]}
              onChange={(val) => set('responseKind', (val || 'auto') as ApiInput['responseKind'])}
            />
          </Field>
          <Field label="공통 래퍼 해제 키" hint="{ code, message, data } 형태면 data">
            <Input mono value={v.unwrapKey} onChange={(e) => set('unwrapKey', e.target.value)} placeholder="비우면 래퍼 없음" />
          </Field>
        </div>
        <TextArea
          mono
          rows={10}
          value={v.responseExample}
          onChange={(e) => set('responseExample', e.target.value)}
          placeholder={'Swagger 의 Example Value 를 그대로 붙여넣기' + (h.response ? '\n' + h.response : '\n(응답 본문이 없는 API 면 비워 두세요)')}
        />
        <JsonStatus text={v.responseExample} emptyHint={isMutation ? '비워두면 응답 없음(void)으로 처리' : '비워두면 응답 타입이 unknown 이 됩니다'} />
        <SchemaStatus src={v.schema?.response} text={v.responseExample} />
      </Section>

      {/* ⑦ Body */}
      {v.method !== 'GET' && (
        <Section
          step={7}
          tone="amber"
          title="Request Body 예시"
          sub="선택"
          aside={<ToolButton onClick={() => formatJson('bodyExample')}>JSON 정렬</ToolButton>}
        >
          <TextArea
            mono
            rows={6}
            value={v.bodyExample}
            onChange={(e) => set('bodyExample', e.target.value)}
            placeholder={h.body || '{\n  "field": "value"\n}'}
          />
          <JsonStatus text={v.bodyExample} emptyHint="비워두면 body 위치 파라미터 행으로 요청 본문을 만듭니다" />
          <SchemaStatus src={v.schema?.body} text={v.bodyExample} />
        </Section>
      )}
    </div>
  );
}

export function ApiSettingsForm({ value: s, onChange }: { value: ApiSettings; onChange: (n: ApiSettings) => void }) {
  const set = <K extends keyof ApiSettings>(k: K, val: ApiSettings[K]) => onChange({ ...s, [k]: val });
  return (
    <div className="flex flex-col gap-4">
      <Field label="apiClient import 문">
        <Input mono value={s.apiClientImport} onChange={(e) => set('apiClientImport', e.target.value)} />
      </Field>
      <Field label="ky 인스턴스 호출식" hint="예: apiClient() / apiClientFor(process.env.NEXT_PUBLIC_API_URL)">
        <Input mono value={s.apiClientCall} onChange={(e) => set('apiClientCall', e.target.value)} />
      </Field>
      <Field label="타입 파일 import 경로" hint="{domain} 은 도메인명으로 치환">
        <Input mono value={s.typesImportPath} onChange={(e) => set('typesImportPath', e.target.value)} />
      </Field>
      <Field label="api 파일 import 경로 (queries 파일 기준)">
        <Input mono value={s.apiImportPath} onChange={(e) => set('apiImportPath', e.target.value)} />
      </Field>
      <Field label="URL 에서 제거할 prefix" hint="apiClient 의 prefixUrl 에 이미 포함된 경로">
        <Input mono value={s.stripPrefix} onChange={(e) => set('stripPrefix', e.target.value)} placeholder="/api/v1" />
      </Field>
    </div>
  );
}
