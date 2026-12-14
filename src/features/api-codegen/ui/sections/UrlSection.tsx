import type { ReactNode } from 'react';
import { cn, Notice, PARAM_TONE, Section, TextArea, ToolButton } from '@/shared/ui';
import type { ApiFormModel } from '../../model/useApiForm';
import { UrlAnatomy } from '../parts/UrlAnatomy';
import { AnalyzeResult } from '../parts/AnalyzeResult';

/** ① API 주소 — 입력 · 구조 보기 · URL 분석 결과 · ky 상대경로 */
export function UrlSection({ f, top }: { f: ApiFormModel; top?: ReactNode }) {
  const { v, settings, set, rel, analysis, setAnalysis, analyzeUrl, h, unknownPathParams, prefixNotInUrl, clearPrefix } = f;
  return (
    <>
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
        {top}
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
          {settings.stripPrefix && !prefixNotInUrl && <span>prefix "{settings.stripPrefix}" 제거됨</span>}
          {!settings.stripPrefix && v.url.trim() && <span>공통 prefix 는 ⚙ 프로젝트 설정에서 제거할 수 있습니다</span>}
        </div>
        {prefixNotInUrl && (
          <Notice tone="warn">
            <div className="flex flex-col gap-1.5">
              <span>
                ⚙ 프로젝트 설정의 prefix <code className="font-mono">{settings.stripPrefix}</code> 가 이 주소에 없습니다. 생성 코드는 apiClient(prefix 포함) 기준이라 실제 요청은{' '}
                <code className="font-mono">
                  {settings.stripPrefix.replace(/\/+$/, '')}/{rel}
                </code>{' '}
                가 됩니다. 다른 프로젝트(Swagger 연결 등)에서 채워진 값이면 비우세요.
              </span>
              {clearPrefix && (
                <ToolButton addClass="self-start" onClick={clearPrefix}>
                  prefix 비우기
                </ToolButton>
              )}
            </div>
          </Notice>
        )}
        {unknownPathParams.length > 0 && (
          <Notice tone="warn" items={[`경로 파라미터 ${unknownPathParams.map((n) => `{${n}}`).join(', ')} 가 아직 파라미터 목록에 없습니다. "URL 분석"을 누르세요.`]} />
        )}
      </Section>
    </>
  );
}
