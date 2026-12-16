import { Field, Input, Section, SelectBox, TextArea, ToolButton } from '@/shared/ui';
import type { ApiInput } from '@/entities/api';
import type { ApiFormModel } from '../../model/useApiForm';
import { JsonStatus, SchemaStatus } from '../parts/JsonStatus';

/** ⑥ 응답 타입 · Response Example */
export function ResponseSection({ f }: { f: ApiFormModel }) {
  const { v, set, isMutation, formatJson, h } = f;
  return (
    <>
      <Section
        step={6}
        tone="green"
        title="응답 타입"
        sub="Response Example Value"
        aside={<ToolButton onClick={() => formatJson('responseExample')}>JSON 정렬</ToolButton>}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="타입 이름 (비우면 함수명 기반)">
            <Input mono value={v.typeName} onChange={(e) => set('typeName', e.target.value)} placeholder={h.type || `${(v.fnName || 'getProducts').replace(/^\w/, (c) => c.toUpperCase())}Response`} />
          </Field>
          <Field label="응답 처리">
            <SelectBox
              value={v.responseKind === 'auto' ? '' : v.responseKind}
              placeholder="자동 판단"
              options={[
                { value: 'json', label: 'JSON — response.json()' },
                { value: 'text', label: '텍스트 — response.text()' },
                { value: 'void', label: '응답 없음 — void' },
              ]}
              onChange={(val) => set('responseKind', (val || 'auto') as ApiInput['responseKind'])}
            />
          </Field>
          <Field label="공통 래퍼 해제 키" hint="{ code, message, data } 형태면 data">
            <Input mono value={v.unwrapKey} onChange={(e) => set('unwrapKey', e.target.value)} placeholder="비우면 래퍼 없음" />
          </Field>
        </div>
        <TextArea
          mono
          rows={10}
          value={v.responseExample}
          onChange={(e) => set('responseExample', e.target.value)}
          placeholder={'Swagger 의 Example Value 를 그대로 붙여넣기' + (h.response ? '\n' + h.response : '\n(응답 본문이 없는 API 면 비워 두세요)')}
        />
        {isMutation && (
          <p className="mt-2 text-2xs text-gray-500">
            응답 = 서버가 처리한 <b>뒤의 결과</b>입니다 — 보낸 요청 본문(⑦)과 합쳐진 값이 아니라, Swagger 의 응답 예시 그대로 넣습니다. (예: 상태 변경 요청은{' '}
            <code>{'{ status, reason }'}</code> 만 보내도 응답은 바뀐 주문 상세 전체)
          </p>
        )}
        <JsonStatus text={v.responseExample} emptyHint={isMutation ? '비워두면 응답 없음(void)으로 처리' : '비워두면 응답 타입이 unknown 이 됩니다'} />
        <SchemaStatus src={v.schema?.response} text={v.responseExample} />
      </Section>
    </>
  );
}
