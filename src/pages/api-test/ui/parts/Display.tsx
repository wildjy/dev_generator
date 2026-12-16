/** 결과 화면의 작은 표시 부품 (카드 · 키-값 표 · 작은 제목 · 주소) */
import type { ReactNode } from 'react';
import { cn } from '@/shared/ui';

export function Card({ title, aside, children, tone }: { title: string; aside?: ReactNode; children: ReactNode; tone?: 'ok' | 'err' }) {
  return (
    <section
      className={cn(
        'bg-white border rounded-xl px-4 py-3.5 flex flex-col gap-2.5 min-w-0',
        tone === 'err' ? 'border-[#f3b4a2]' : tone === 'ok' ? 'border-[#9fd8b8]' : 'border-grayBlue-200',
      )}
    >
      {/* 머리 — 좁으면 aside 가 다음 줄로 (제목 · 버튼 글자가 쪼개지지 않게) */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <b className="min-w-0 text-sm text-gray-900 break-keep">{title}</b>
        {aside && <div className="ml-auto flex flex-wrap items-center gap-1.5 whitespace-nowrap">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

export function KV({ rows }: { rows: [string, string][] }) {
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

export function Mini({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <span className="text-3xs md:text-2xs font-semi text-gray-500">{label}</span>
      {children}
    </div>
  );
}

/** 쿼리스트링을 강조한 URL */
export function UrlText({ url }: { url: string }) {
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
