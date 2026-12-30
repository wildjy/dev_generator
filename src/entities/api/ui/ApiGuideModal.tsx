/**
 * API 사용 가이드 팝업 — 가져온 API 의 분석 결과(buildApiGuide)를 표 · 따라하기로 보여 준다.
 * API 테스트(context 'api-test'): 지금 넣은 값 점검 열 + "예시 값으로 채우기".
 * 상태 · 폼(context 'state-form'): 이 값들이 입력칸 · 검증 규칙이 되는 흐름.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { cn, CodeBlock, InBadge, MethodPill, Modal, Notice, StatusBadge, ToolButton } from '@/shared/ui';
import { buildApiGuide, checkGuideValue, GUIDE_WHERE_LABEL, type ApiGuide, type GuideItem, type GuideOverride } from '../lib/guide';
import { parseExample } from '../lib/inferType';
import type { Spec } from '../model/spec.types';
import type { ApiInput } from '../model/types';

export type ApiGuideContext = 'api-test' | 'state-form' | 'module';

/** 본문 JSON 에서 a.b 경로의 값 → 입력칸 글자 */
function bodyText(body: unknown, path: string): string | undefined {
  let v: unknown = body;
  for (const k of path.split('.')) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
    v = (v as Record<string, unknown>)[k];
  }
  if (v === undefined || v === null) return undefined;
  if (Array.isArray(v)) return v.every((x) => typeof x !== 'object') ? v.map(String).join(', ') : JSON.stringify(v);
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

function Where({ it }: { it: GuideItem }) {
  return (
    <span className="flex flex-col items-start gap-0.5">
      {it.where === 'gate' ? (
        <StatusBadge tone="amber" size="sm">
          조건
        </StatusBadge>
      ) : (
        <InBadge where={it.where} />
      )}
      <span className="text-gray-500 font-sans whitespace-nowrap">{GUIDE_WHERE_LABEL[it.where]}</span>
    </span>
  );
}

function Block({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semi text-gray-900">
        {title}
        {sub && <span className="ml-2 text-2xs font-normal text-gray-500">{sub}</span>}
      </h3>
      {children}
    </section>
  );
}

function ItemTable({ items, check, showEmpty, realOnly }: { /** 지어낸 예시 값은 보이지 않는다 */ realOnly?: boolean; items: GuideItem[]; check?: (it: GuideItem) => { text: string; tone: 'ok' | 'bad' | 'none' }; showEmpty?: boolean }) {
  const th = 'text-left font-semi px-2 py-1.5 whitespace-nowrap';
  return (
    <div className="overflow-x-auto scrollbar-thin rounded-lg border border-grayBlue-100">
      <table className="plain-table w-full text-2xs">
        <thead className="bg-grayBlue-50 text-gray-600">
          <tr>
            <th className={th}>이름</th>
            <th className={th}>들어가는 곳</th>
            <th className={th}>타입</th>
            <th className={th}>설명</th>
            <th className={th}>규칙 · 고를 수 있는 값</th>
            <th className={th}>예시 값</th>
            {showEmpty && <th className={th}>비워 두면</th>}
            {check && <th className={th}>지금 넣은 값</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((it) => {
            const c = check?.(it);
            return (
              <tr key={`${it.where}-${it.name}`} className={cn('border-t border-grayBlue-100 align-top', c?.tone === 'bad' && 'bg-[#fff1ee]')}>
                <td className="px-2 py-1.5 font-mono text-gray-900 whitespace-nowrap">
                  {it.name}
                  {it.required && <span className="text-red-600"> *</span>}
                </td>
                <td className="px-2 py-1.5">
                  <Where it={it} />
                </td>
                <td className="px-2 py-1.5 font-mono text-gray-700 whitespace-nowrap">{it.type}</td>
                <td className="px-2 py-1.5 text-gray-700 min-w-[120px]">{it.desc || <span className="text-gray-400">—</span>}</td>
                <td className="px-2 py-1.5 text-gray-700 min-w-[120px]">
                  {it.rules.length === 0 && it.options.length === 0 && <span className="text-gray-400">없음</span>}
                  {it.rules.length > 0 && <div>{it.rules.join(' · ')}</div>}
                  {it.options.length > 0 && (
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {it.options.map((o) => (
                        <code key={o} className="rounded bg-grayBlue-50 px-1 font-mono text-gray-800">
                          {o}
                        </code>
                      ))}
                    </div>
                  )}
                  {it.raw.array && it.raw.prim !== 'other' && <div className="text-gray-500">여러 개는 쉼표로 구분</div>}
                </td>
                <td className="px-2 py-1.5 font-mono text-blue-800 break-all min-w-[90px]">
                  {realOnly && !it.exampleFrom && !it.options.length ? <span className="text-gray-400">—</span> : it.example}
                  {it.exampleFrom && <span className="ml-1 font-sans text-2xs text-gray-500">{it.exampleFrom === 'swagger' ? '(문서 예시)' : it.exampleFrom === 'desc' ? '(설명에 적힌 값)' : '(응답 예시의 값)'}</span>}
                </td>
                {showEmpty && <td className="px-2 py-1.5 text-gray-600 whitespace-nowrap">{it.ifEmpty}</td>}
                {c && (
                  <td className={cn('px-2 py-1.5 min-w-[120px]', c.tone === 'ok' ? 'text-[#0f766e]' : c.tone === 'bad' ? 'text-red-700' : 'text-gray-400')}>{c.text}</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function steps(g: ApiGuide, context: ApiGuideContext, canFill: boolean): ReactNode[] {
  const req = g.required.map((r) => r.name);
  if (context === 'api-test') {
    return [
      <>
        ② <b>요청 값</b>에 아래 <b>꼭 넣어야 하는 값</b>
        {req.length ? <> ({req.join(', ')})</> : ''}을 채웁니다.{canFill && <> 아래 <b>예시 값으로 채우기</b>를 누르면 한 번에 들어갑니다.</>}
      </>,
      g.optional.length ? <>선택 값은 필요할 때만 넣습니다. 비워 두면 요청에서 빠집니다.</> : <>선택 값은 없습니다.</>,
      ...(g.gate ? [<><span className="font-mono">{g.gate.name}</span> {g.gate.type === 'boolean' ? ' 은(는) true 로 둡니다. false 면 실제 화면에서는 요청하지 않습니다.' : ' 에는 아무 값(예: test)을 넣습니다. 비우면 실제 화면에서는 요청하지 않습니다.'}</>] : []),
      ...(g.body?.mode === 'whole' ? [<><b>요청 본문 (JSON)</b> 칸의 예시를 고쳐서 보냅니다.</>] : g.body?.mode === 'fields' ? [<>본문 필드는 <b>요청 본문 (JSON)</b> 칸 안에서 고칩니다 (표의 &quot;요청 본문&quot; 값).</>] : []),
      <>
        ③ <b>서버</b>에서 목 서버(응답 예시로 대답)나 실제 서버 주소를 고릅니다.{g.isMutation && <> 변경 API 라 실제 서버로 보내면 데이터가 정말 바뀝니다.</>}
      </>,
      <>
        <b>테스트 실행</b>을 누르고 오른쪽 결과에서 상태 · 응답 · 타입 점검을 봅니다. 타입 표의 빨간 줄은 응답이 예시와 다른 필드입니다.
      </>,
    ];
  }
  const all = [...g.required, ...g.optional];
  return [
    <>
      ② <b>종류</b>는 {g.isMutation ? <b>입력 폼 (변경 → useMutation)</b> : <b>검색 조건 (조회 → useQuery)</b>}
      {!g.isMutation && all.length === 0 && <> — 넣을 값이 없어 목록 화면(불러와 하나 고르기)으로 만들어집니다</>}.
    </>,
    all.length ? (
      <>
        ③ <b>입력칸</b> 표에 아래 값들이 입력칸으로 들어갑니다. <b>*</b> 표시가 필수 입력칸이 되고, 규칙 · 고를 수 있는 값은 검증 규칙 · 선택 상자가 됩니다. 라벨 · 오류 문구를 화면에 맞게 바꾸세요.
      </>
    ) : (
      <>넣을 값이 없어 입력칸이 생기지 않습니다.</>
    ),
    ...(g.gate ? [<><span className="font-mono">{g.gate.name}</span> 은(는) 입력칸이 아니라 화면(…View)이 props 로 받습니다. 쓰는 곳에서 로그인 상태 · 상위 화면 값을 넘기세요.</>] : []),
    <>
      <b>출력</b>을 누르면 오른쪽에 코드가 나오고, <b>보기 › 미리 보기</b>에서 실제로 입력하고 {g.isMutation ? '등록' : '검색'}해 볼 수 있습니다 (요청은 목 서버로).
    </>,
  ];
}

export function ApiGuideModal({
  open,
  onClose,
  input,
  spec,
  context,
  current,
  onFill,
  overrides,
  tryValues,
}: {
  open: boolean;
  onClose: () => void;
  input: ApiInput;
  spec: Spec;
  context: ApiGuideContext;
  /** API 테스트의 지금 입력 값 (이름 → 글자, 본문 JSON 은 __body) — 주면 "지금 넣은 값" 열을 보인다 */
  current?: Record<string, string>;
  /** 예시 값으로 채우기 */
  onFill?: (fill: Record<string, string>) => void;
  /** 사람이 고친 설정 (상태 · 폼의 ③ 입력칸) — 이름이 같은 값의 필수 · 규칙 · 선택지 · 라벨 */
  overrides?: Record<string, GuideOverride>;
  /** 넣어 볼 값 (모듈 조립) — 주면 "따라하기" 자리에 보인다 */
  tryValues?: ReactNode;
}) {
  const realOnly = context === 'module';
  const g = useMemo(() => buildApiGuide(input, spec, overrides), [input, spec, overrides]);
  const body = useMemo(() => {
    if (!current?.__body) return undefined;
    const p = parseExample(current.__body);
    return p.ok ? p.value : undefined;
  }, [current]);

  const check = current
    ? (it: GuideItem): { text: string; tone: 'ok' | 'bad' | 'none' } => {
        // 본문 필드는 본문 JSON 안에서 읽는다 (본문 행은 입력칸 그대로)
        const text = it.where === 'body' && g.body?.mode === 'fields' ? bodyText(body, it.name) : current[it.name];
        const err = checkGuideValue(it, text);
        if (err) return { text: err, tone: 'bad' };
        if (!(text ?? '').trim()) return { text: '비어 있음 (넣지 않아도 됨)', tone: 'none' };
        return { text: `✓ ${text}`, tone: 'ok' };
      }
    : undefined;
  const bad = check ? [...g.required, ...g.optional, ...(g.gate ? [g.gate] : [])].filter((it) => check(it).tone === 'bad').length : 0;
  /** 채우기 결과 안내 — 바뀐 칸이 없으면 이미 예시 값이라고 알린다 (눌러도 아무 일 없어 보이지 않게) */
  const [filled, setFilled] = useState<string | null>(null);
  useEffect(() => setFilled(null), [open, input]);
  const fill = () => {
    const changed = Object.keys(g.fill).filter((k) => (current?.[k] ?? '').trim() !== g.fill[k].trim());
    onFill!(g.fill);
    setFilled(
      changed.length
        ? `${changed.length}개 칸을 예시 값으로 채웠습니다 (${changed.map((k) => (k === '__body' ? '본문' : k)).join(', ')}).`
        : '이미 모두 예시 값입니다. 실제 서버가 오류를 돌려주면 그 값의 데이터가 서버에 없을 수 있습니다 — 설명 · 응답 예시에서 있는 값을 찾아 넣어 보세요.',
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="md:w-[960px]"
      title={`사용 가이드 — ${g.title}`}
      desc={
        <span className="flex flex-wrap items-center gap-2">
          <MethodPill method={g.method} />
          <span className="font-mono break-all">{g.path}</span>
        </span>
      }
      footer={
        <>
          {filled && (
            <span role="status" className="mr-auto text-2xs text-gray-600">
              {filled}
            </span>
          )}
          {onFill && (
            <ToolButton mode="primary" onClick={fill}>
              예시 값으로 채우기
            </ToolButton>
          )}
          <ToolButton onClick={onClose}>닫기</ToolButton>
        </>
      }
    >
      <div className="flex flex-col gap-5 max-h-[64vh] overflow-y-auto scrollbar-thin pr-1">
        <Block title="① 한눈에 보기">
          <Notice items={g.summary} />
          {!realOnly && <div className="flex flex-wrap items-center gap-2 text-2xs">
            <span className="text-gray-500">예시 값으로 보내면</span>
            <code className="rounded bg-grayBlue-50 px-2 py-1 font-mono text-gray-900 break-all">{g.requestLine}</code>
          </div>}
          {g.warnings.length > 0 && <Notice tone="warn" items={g.warnings} />}
        </Block>

        {tryValues && <Block title="② 넣어 볼 값" sub="검색 · 필터 · 입력칸에 넣어 볼 수 있는 값입니다">{tryValues}</Block>}
        {!tryValues && <Block title="② 따라하기" sub={context === 'api-test' ? 'API 테스트에서' : '상태 · 폼에서'}>
          <ol className="flex flex-col gap-1 text-xs text-gray-800 list-decimal pl-5">
            {steps(g, context, !!onFill).map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          {check && (
            <p className={cn('text-xs', bad ? 'text-red-700' : 'text-[#0f766e]')}>
              {bad ? `지금 넣은 값 중 ${bad}개가 맞지 않습니다 — 아래 표의 빨간 줄을 보세요.` : '지금 넣은 값이 모두 규칙에 맞습니다.'}
            </p>
          )}
        </Block>}

        <Block title="③ 꼭 넣어야 하는 값" sub={g.required.length ? `${g.required.length}개 — 비우면 요청이 막히거나 서버가 거절합니다` : undefined}>
          {g.required.length ? <ItemTable items={g.required} check={check} realOnly={realOnly} /> : <p className="text-xs text-gray-500">없습니다.</p>}
        </Block>

        <Block title="④ 넣어도 되는 값 (선택)" sub={g.optional.length ? `${g.optional.length}개` : undefined}>
          {g.optional.length ? <ItemTable items={g.optional} check={check} showEmpty realOnly={realOnly} /> : <p className="text-xs text-gray-500">없습니다.</p>}
        </Block>

        {(g.gate || g.body) && (
          <Block title="⑤ 조건 · 요청 본문">
            {g.gate && <ItemTable items={[g.gate]} check={check} showEmpty />}
            {g.body?.mode === 'whole' && (
              <>
                <p className="text-xs text-gray-700">
                  본문은 JSON 통째로 보냅니다 (타입 <span className="font-mono">{g.body.typeName}</span>). 예시:
                </p>
                <CodeBlock code={g.body.example} />
              </>
            )}
            {g.body?.mode === 'fields' && (
              <p className="text-xs text-gray-700">
                본문(JSON, 타입 <span className="font-mono">{g.body.typeName}</span>)의 필드는 위 표에 &quot;요청 본문&quot; 으로 나와 있습니다.
              </p>
            )}
            {g.body?.mode === 'rows' && <p className="text-xs text-gray-700">본문 값은 위 표의 &quot;요청 본문&quot; 항목을 하나의 JSON 객체로 묶어 보냅니다.</p>}
          </Block>
        )}

        <Block title={g.gate || g.body ? '⑥ 돌려받는 값 (응답)' : '⑤ 돌려받는 값 (응답)'} sub={g.response.shape}>
          {g.response.unwrap && (
            <p className="text-xs text-gray-700">
              서버 응답의 공통 래퍼에서 <span className="font-mono">{g.response.unwrap}</span> 안의 값을 꺼내 씁니다.
            </p>
          )}
          {g.response.fields.length > 0 && (
            <div className="overflow-x-auto scrollbar-thin rounded-lg border border-grayBlue-100">
              <table className="plain-table w-full text-2xs">
                <thead className="bg-grayBlue-50 text-gray-600">
                  <tr>
                    <th className="text-left font-semi px-2 py-1.5">필드</th>
                    <th className="text-left font-semi px-2 py-1.5">타입</th>
                    <th className="text-left font-semi px-2 py-1.5">항상 있음</th>
                    <th className="text-left font-semi px-2 py-1.5">설명</th>
                  </tr>
                </thead>
                <tbody>
                  {g.response.fields.map((f) => (
                    <tr key={f.name} className="border-t border-grayBlue-100">
                      <td className="px-2 py-1 font-mono text-gray-900">{f.name}</td>
                      <td className="px-2 py-1 font-mono text-gray-700">{f.type}</td>
                      <td className="px-2 py-1 text-gray-700">{f.required ? '예' : '없을 수 있음'}</td>
                      <td className="px-2 py-1 text-gray-700">{f.desc || <span className="text-gray-400">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {g.response.example ? (
            <details className="text-xs">
              <summary className="cursor-pointer text-gray-600">응답 예시 보기</summary>
              <div className="mt-2">
                <CodeBlock code={g.response.example} />
              </div>
            </details>
          ) : (
            g.response.kind === 'json' && <p className="text-xs text-gray-500">응답 예시가 없어 모양을 알 수 없습니다. 1단계 &quot;응답 예시&quot; 를 넣으면 여기에 보입니다.</p>
          )}
        </Block>
      </div>
    </Modal>
  );
}
