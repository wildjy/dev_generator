import { CodeBlock, MethodPill, StatusBadge } from '@/shared/ui';
import type { Exchange } from '@/features/api-test';
import { pretty, statusTone } from '../lib/format';
import { Card, KV, Mini, UrlText } from './parts/Display';

export function ExchangeView({ ex, index, total }: { ex: Exchange; index: number; total: number }) {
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
