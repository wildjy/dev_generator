import { Section, TextArea, ToolButton } from '@/shared/ui';
import type { ApiFormModel } from '../../model/useApiForm';
import { JsonStatus, SchemaStatus } from '../parts/JsonStatus';

/** ⑦ Request Body 예시 (GET 이 아닐 때) */
export function BodySection({ f }: { f: ApiFormModel }) {
  const { v, set, formatJson, h } = f;
  return (
    <>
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
          {h.req && <p className="mt-2 text-2xs text-gray-500">{h.req}</p>}
          <JsonStatus text={v.bodyExample} emptyHint="비워두면 body 위치 파라미터 행으로 요청 본문을 만듭니다" />
          <SchemaStatus src={v.schema?.body} text={v.bodyExample} />
        </Section>
      )}
    </>
  );
}
