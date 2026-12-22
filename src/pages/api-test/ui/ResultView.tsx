import { useEffect, useState } from 'react';
import { cn, CodeBlock, CopyButton, Notice, StatusBadge, ToolButton } from '@/shared/ui';
import type { Spec } from '@/entities/api';
import { type RunResult, SCENARIOS } from '@/features/api-test';
import { CATEGORY_LABEL } from '../model/constants';
import { pretty, show, statusTone } from '../lib/format';
import { BlobPreview, Card, Mini } from './parts/Display';
import { OriginBadge, OriginPanel } from './parts/ErrorOrigin';
import { ExchangeView } from './ExchangeView';

/**
 * 실행 결과 한 건.
 * onApply — 실제 서버 응답이 타입과 다를 때 "받은 응답을 응답 예시로 반영" (반영했으면 true)
 */
export function ResultView({ r, spec, onApply }: { r: RunResult; spec?: Spec; onApply?: (r: RunResult) => boolean }) {
  const typeSummary = r.typeRows && {
    ok: r.typeRows.filter((x) => x.status === 'ok').length,
    missing: r.typeRows.filter((x) => x.status === 'missing').length,
    type: r.typeRows.filter((x) => x.status === 'type').length,
    extra: r.typeRows.filter((x) => x.status === 'extra').length,
  };
  const typeBad = typeSummary && typeSummary.missing + typeSummary.type > 0;
  const last = r.exchanges[r.exchanges.length - 1];
  /** 응답 예시 반영 결과 (결과가 바뀌면 처음 상태로) */
  const [applied, setApplied] = useState<'ok' | 'fail' | null>(null);
  useEffect(() => setApplied(null), [r]);
  /** 응답 전체 모양부터 다른 경우 (객체라던 응답이 배열 등) — 실사용 화면이 값을 하나도 못 그린다 */
  const rootBad = r.typeRows?.find((x) => x.path === '(응답 전체)' && x.status === 'type');
  const canApply = !!onApply && r.ok && r.scenario === 'real' && typeBad;
  /** 타입은 맞지만 실제 값(행 수 · 값)을 응답 예시로 — 목 서버 · 상태 · 폼 미리 보기가 실제 값으로 그린다 (Swagger 예시는 배열마다 1건) */
  const canKeep = !!onApply && r.ok && r.scenario === 'real' && !!r.typeRows && !typeBad;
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
          {r.ok ? (typeBad ? '⚠ 성공했지만 서버 응답이 문서(응답 타입)와 다릅니다' : '✓ 성공') : `✕ ${r.error?.name ?? '오류'}`}
        </b>
        <span className="text-xs text-gray-700">{r.ok ? `${r.kind === 'query' ? 'useQuery' : 'useMutation'} 가 데이터를 받았습니다` : r.error?.title}</span>
        <span className="flex-1" />
        <span className="flex flex-wrap items-center gap-1.5">
          {r.error?.source && <OriginBadge origin={r.error.source.origin} />}
          <StatusBadge tone="gray">L{r.level}</StatusBadge>
          <StatusBadge tone="gray">{r.scenario === 'real' ? '실제 서버' : `목 · ${SCENARIOS.find((s) => s.id === r.scenario)?.label}`}</StatusBadge>
          {last?.status !== undefined && (
            <StatusBadge tone={statusTone(last.status)} bold>
              HTTP {last.status}
            </StatusBadge>
          )}
          {r.error && <StatusBadge tone="gray">{CATEGORY_LABEL[r.error.category]}</StatusBadge>}
          <StatusBadge tone="gray">{r.ms}ms</StatusBadge>
        </span>
      </div>

      {r.autoFixed && <Notice tone="info">{r.autoFixed}</Notice>}

      {r.error?.source && <OriginPanel source={r.error.source} mock={r.scenario !== 'real'} />}

      {r.exchanges.map((ex, i) => (
        <ExchangeView key={i} ex={ex} index={i} total={r.exchanges.length} />
      ))}
      {!r.exchanges.length && r.error && <Notice tone="warn">요청이 서버로 나가기 전에 멈췄습니다.</Notice>}

      {/* 반환값 / 오류 */}
      {r.ok ? (
        <Card title={r.kind === 'query' ? '반환값 — 훅의 data' : '반환값 — mutate 결과'} tone="ok" aside={
            <>
              {spec && <span className="text-2xs font-mono text-gray-500">타입: {spec.respExpr}</span>}
              <CopyButton text={() => show(r.data)} />
            </>
          }
        >
          {r.data instanceof Blob ? <BlobPreview blob={r.data} /> : <CodeBlock code={show(r.data)} />}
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
          {canApply && (
            <Notice tone="warn">
              <div className="flex flex-col gap-2">
                <span>
                  {rootBad ? (
                    <>
                      응답 전체 모양부터 다릅니다 — 기대 <b className="font-mono">{rootBad.expected}</b>, 받은 값 <b className="font-mono">{rootBad.actual}</b>. Swagger 문서의 응답 스키마가 실제와 달라 실사용 화면이 값을 그리지 못합니다.
                    </>
                  ) : (
                    '실제 서버 응답이 응답 예시(Swagger 문서)와 다릅니다.'
                  )}{' '}
                  받은 응답을 이 API 의 응답 예시로 바꾸면 타입 · 훅 · 실사용 화면을 실제 모양으로 다시 만듭니다 ("API 연동" 의 쌓기 목록에도 저장).
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <ToolButton addClass="h-8 text-xs" disabled={applied === 'ok'} onClick={() => setApplied(onApply(r) ? 'ok' : 'fail')}>
                    받은 응답을 응답 예시로 반영
                  </ToolButton>
                  {applied === 'ok' && <span className="text-xs text-[#1d7a46]">반영했습니다 ✓ "테스트 실행" 을 다시 누르면 새 타입으로 검사하고 실사용 화면을 그립니다.</span>}
                  {applied === 'fail' && <span className="text-xs text-red-700">반영하지 못했습니다 (응답 본문이 JSON 이 아니거나 API 를 찾지 못함).</span>}
                </span>
              </div>
            </Notice>
          )}
          {canKeep && (
            <Notice tone="info">
              <div className="flex flex-col gap-2">
                <span>타입은 응답 예시와 같습니다. 받은 값을 응답 예시로 저장하면 목 서버 · 실사용 화면 · 상태 · 폼 미리 보기가 이 값(배열은 앞 20건)으로 그립니다 ("API 연동" 의 쌓기 목록에도 저장).</span>
                <span className="flex flex-wrap items-center gap-2">
                  <ToolButton addClass="h-8 text-xs" disabled={applied === 'ok'} onClick={() => setApplied(onApply(r) ? 'ok' : 'fail')}>
                    받은 응답을 응답 예시로 저장
                  </ToolButton>
                  {applied === 'ok' && <span className="text-xs text-[#1d7a46]">저장했습니다 ✓ 상태 · 폼 미리 보기도 이 값으로 그립니다.</span>}
                  {applied === 'fail' && <span className="text-xs text-red-700">저장하지 못했습니다 (응답 본문이 JSON 이 아니거나 API 를 찾지 못함).</span>}
                </span>
              </div>
            </Notice>
          )}
          {/* 모바일 — 최소 30rem 으로 두고 가로 스크롤 (값이 글자 단위로 쪼개지지 않게) */}
          <div className="max-h-[320px] overflow-auto scrollbar-thin rounded-lg border border-grayBlue-100">
            <table className="plain-table w-full min-w-[30rem] md:min-w-0 text-2xs">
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
