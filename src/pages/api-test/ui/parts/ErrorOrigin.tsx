/** 오류가 난 곳 표시 — 뱃지(요약 · 비교표 · 실행 기록)와 근거 상자 */
import { cva } from 'class-variance-authority';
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

/** 핵심 문구 상자 — 색은 오류가 난 곳 뱃지와 같은 뜻 */
const headlineVariants = cva('flex flex-col gap-0.5 rounded-md border border-l-4 px-3 py-2', {
  variants: {
    tone: {
      blue: 'border-blue-800 bg-blue-50 text-blue-900',
      amber: 'border-[#f5c46b] bg-[#fff7e6] text-[#8a5a00]',
      red: 'border-[#f3b4a2] bg-[#fff1ee] text-red-700',
      gray: 'border-gray-400 bg-white text-gray-900',
    },
  },
});

/**
 * 오류가 난 곳과 근거. 원인을 가장 바로 알려 주는 한 문구만 크게 — 서버가 적어 준 메시지, 없으면 판단 근거.
 * 나머지(근거 · 비교 · 확인할 것)는 작게.
 */
export function OriginPanel({ source, mock }: { source: ErrorSource; mock: boolean }) {
  const { origin, reason, check, serverMessage, issues } = source;
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-grayBlue-200 bg-grayBlue-50 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-2xs text-gray-500">오류가 난 곳</span>
        <OriginBadge origin={origin} />
        {mock && <span className="text-2xs text-gray-500">목 서버가 흉내 낸 상황입니다</span>}
      </div>
      <div className={headlineVariants({ tone: ORIGIN_LABEL[origin].tone })}>
        {serverMessage && <span className="text-2xs font-semi">서버 메시지</span>}
        <p className="text-md font-bold leading-snug [overflow-wrap:anywhere] md:text-lg">{serverMessage || reason}</p>
      </div>
      {serverMessage && <p className="text-xs text-gray-700">{reason}</p>}
      {issues && (
        <Mini label="보낸 요청 ↔ API 정보(Swagger · 1단계 입력)">
          {issues.length ? (
            <ul className="flex flex-col gap-1 text-xs font-semi text-red-700">
              {issues.map((x, i) => (
                <li key={i} className="flex flex-wrap items-center gap-1.5 [overflow-wrap:anywhere]">
                  <StatusBadge tone="red" size="sm" bold>
                    <span className="font-mono">{x.field || '본문'}</span>
                  </StatusBadge>
                  {x.message}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-gray-500">다른 칸 없음 (필수 · 형식 · 선택지 기준)</p>
          )}
        </Mini>
      )}
      <Mini label="다음에 확인할 것">
        <p className="text-xs text-gray-800">{check}</p>
      </Mini>
    </div>
  );
}
