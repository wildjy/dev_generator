/** 오류가 난 곳 표시 — 뱃지(요약 · 비교표 · 실행 기록)와 근거 상자 */
import { StatusBadge } from '@/shared/ui';
import type { ErrorOrigin, ErrorSource } from '@/features/api-test';
import { ORIGIN_LABEL } from '../../model/constants';
import { Mini } from './Display';

export function OriginBadge({ origin, size }: { origin: ErrorOrigin; size?: 'sm' | 'md' }) {
  const { label, tone } = ORIGIN_LABEL[origin];
  return (
    <StatusBadge tone={tone} size={size} bold>
      {label}
    </StatusBadge>
  );
}

export function OriginPanel({ source, mock }: { source: ErrorSource; mock: boolean }) {
  const { origin, reason, check, serverMessage, issues } = source;
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-grayBlue-200 bg-grayBlue-50 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-2xs text-gray-500">오류가 난 곳</span>
        <OriginBadge origin={origin} />
        {mock && <span className="text-2xs text-gray-500">목 서버가 흉내 낸 상황입니다</span>}
      </div>
      <p className="text-sm text-gray-900">{reason}</p>
      {serverMessage && (
        <Mini label="서버 메시지">
          <p className="text-xs text-gray-800 break-all">{serverMessage}</p>
        </Mini>
      )}
      {issues && (
        <Mini label="보낸 요청 ↔ API 정보(Swagger · 1단계 입력)">
          {issues.length ? (
            <ul className="list-disc pl-5 text-xs text-red-700">
              {issues.map((x, i) => (
                <li key={i} className="break-all">
                  <b className="font-mono">{x.field || '본문'}</b> — {x.message}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-gray-700">다른 칸 없음 (필수 · 형식 · 선택지 기준)</p>
          )}
        </Mini>
      )}
      <Mini label="다음에 확인할 것">
        <p className="text-xs text-gray-800">{check}</p>
      </Mini>
    </div>
  );
}
