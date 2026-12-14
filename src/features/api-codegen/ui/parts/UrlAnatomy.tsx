import { cn, MethodPill, PARAM_TONE } from '@/shared/ui';
import { type ApiInput, parseUrl } from '@/entities/api';

/**
 * 주소를 부분별로 색칠해 보여 준다 (입력칸 아래 "구조 보기").
 * origin · 공통 prefix = 흐림, 경로 파라미터 = 보라, 쿼리 키 = 청록 (선택은 점선 밑줄), 값 = 회색
 */
export function UrlAnatomy({ v, prefix }: { v: ApiInput; prefix: string }) {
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
