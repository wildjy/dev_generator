import type { ReactNode } from 'react';
import { cn, MethodPill, PARAM_TONE, RemoveButton, ToolButton } from '@/shared/ui';
import type { ParamRow } from '@/entities/api';
import type { AnalyzeReport } from '../../model/analyze';

/** "URL 분석" 결과 — 무엇을 채우고 바꿨는지 보여 준다 */
export function AnalyzeResult({ report: r, onClose, onPrune }: { report: AnalyzeReport; onClose: () => void; onPrune: (ids: string[]) => void }) {
  const Chip = ({ name, where, extra }: { name: string; where: ParamRow['in']; extra?: string }) => (
    <span className={cn('px-1.5 py-0.5 rounded font-mono font-semi', PARAM_TONE[where].chip)}>
      {name}
      {extra && <span className="font-normal opacity-80"> {extra}</span>}
    </span>
  );
  const rows: { label: string; body: ReactNode }[] = [];
  if (r.fromCurl) rows.push({ label: 'curl', body: <span>헤더 등은 빼고 "메서드 주소" 한 줄로 정리했습니다</span> });
  if (r.method) rows.push({ label: '메서드', body: <span className="flex items-center gap-1.5"><MethodPill method={r.method} />{r.methodChanged ? '로 바꿨습니다' : '(그대로)'}</span> });
  if (r.purpose) rows.push({ label: '용도', body: <span><b className="text-gray-900">{r.purpose.to === 'query' ? '조회용 → useQuery' : '변경용 → useMutation'}</b> 로 바꿨습니다{r.method === 'POST' && ' — 다르면 ② 에서 고르세요'}</span> });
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
        <RemoveButton title="닫기" addClass="text-gray-400 hover:text-gray-700" onClick={onClose} />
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
