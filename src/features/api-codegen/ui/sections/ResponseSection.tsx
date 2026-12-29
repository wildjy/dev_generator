import { DropSelect, type DropSelectOption, Field, Input, Section, SelectBox, TextArea, ToolButton } from '@/shared/ui';
import type { ApiInput } from '@/entities/api';
import type { ApiFormModel } from '../../model/useApiForm';
import type { ResponseShapeOption } from '../../model/types';
import { RESPONSE_TEMPLATES } from '../../model/responseTemplates';
import { JsonStatus, SchemaStatus } from '../parts/JsonStatus';

/**
 * ⑥ 응답 타입 · Response Example.
 * "예시 모양 넣기" — 이 API 의 Swagger 응답 예시(있을 때) · 넘겨받은 항목(연결한 Swagger 문서의 스키마, 주소와 이름이 맞는 것 먼저) · 기본 틀.
 * Swagger 문서에 응답 정의가 빠진 API(200 설명만 있음)도 문서의 스키마나 틀로 바로 채운다.
 */
export function ResponseSection({ f, shapes = [] }: { f: ApiFormModel; shapes?: ResponseShapeOption[] }) {
  const { v, set, onChange, isMutation, formatJson, h } = f;
  const own = v.schema?.response;
  const fills: (DropSelectOption<string> & { apply: () => void })[] = [
    ...(own && own.example.trim() && own.example !== v.responseExample
      ? [{ value: 'own', label: '이 API 의 Swagger 응답 예시', desc: 'Swagger 문서의 응답 스키마로 만든 예시 (지운 것을 되돌릴 때)', apply: () => onChange({ ...v, responseExample: own.example, responseKind: 'auto' }) }]
      : []),
    ...shapes.map((o) => ({
      value: `s:${o.id}`,
      label: o.label,
      desc: o.desc,
      apply: () => onChange({ ...v, responseExample: o.source.example, responseKind: 'auto', typeName: v.typeName.trim() || o.typeName || '', schema: { ...v.schema, response: o.source } }),
    })),
    ...RESPONSE_TEMPLATES.map((t) => ({
      value: `t:${t.id}`,
      label: t.label,
      desc: `기본 틀 — ${t.desc}`,
      apply: () => onChange({ ...v, responseExample: JSON.stringify(t.example, null, 2), responseKind: 'auto', unwrapKey: t.unwrapKey ?? v.unwrapKey }),
    })),
  ];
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
            <Input mono value={v.typeName} onChange={(e) => set('typeName', e.target.value)} placeholder={h.type || `${(v.fnName || 'fetchProducts').replace(/^\w/, (c) => c.toUpperCase())}Response`} />
          </Field>
          <Field label="응답 처리">
            <SelectBox
              value={v.responseKind === 'auto' ? '' : v.responseKind}
              placeholder="자동 판단"
              options={[
                { value: 'json', label: 'JSON — response.json()' },
                { value: 'text', label: '텍스트 — response.text()' },
                { value: 'blob', label: '파일 · 이미지 — response.blob()' },
                { value: 'void', label: '응답 없음 — void' },
              ]}
              onChange={(val) => set('responseKind', (val || 'auto') as ApiInput['responseKind'])}
            />
          </Field>
          <Field label="공통 래퍼 해제 키" hint="{ code, message, data } 형태면 data">
            <Input mono value={v.unwrapKey} onChange={(e) => set('unwrapKey', e.target.value)} placeholder="비우면 래퍼 없음" />
          </Field>
        </div>
        <div className="mb-2 flex flex-col gap-1 md:flex-row md:items-center md:gap-3">
          <DropSelect
            addClass="md:w-96"
            float
            singleLine
            value=""
            placeholder={`예시 모양 넣기 (${fills.length})`}
            options={fills.map(({ apply: _apply, ...o }) => o)}
            onChange={(id) => fills.find((x) => x.value === id)?.apply()}
          />
          <span className="text-2xs text-gray-500">{shapes.some((o) => o.id.startsWith('rec:')) ? 'Swagger 문서에서 이 주소와 이름이 맞는 스키마를 맨 위에 두었습니다' : '고르면 아래 칸을 그 모양으로 바꿉니다 — 필드는 실제 응답에 맞게 고치세요'}</span>
        </div>
        <TextArea
          mono
          rows={10}
          value={v.responseExample}
          onChange={(e) => set('responseExample', e.target.value)}
          placeholder={'Swagger 의 Example Value 를 그대로 붙여넣기' + (h.response ? '\n' + h.response : '\n(응답 본문이 없는 API 면 비워 두세요)')}
        />
        {h.resp && <p className="mt-2 text-2xs text-gray-500">{h.resp}</p>}
        <JsonStatus text={v.responseExample} emptyHint={isMutation ? '비워두면 응답 없음(void)으로 처리' : '비워두면 응답 타입이 unknown 이 됩니다 — 위 "예시 모양 넣기" 로 채울 수 있습니다'} />
        <SchemaStatus src={v.schema?.response} text={v.responseExample} />
      </Section>
    </>
  );
}
