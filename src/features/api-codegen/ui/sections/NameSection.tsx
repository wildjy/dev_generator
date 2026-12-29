import { Field, Input, Section, ToolButton } from '@/shared/ui';
import { camelCase, suggestFnName, toHookName } from '@/entities/api';
import type { ApiFormModel } from '../../model/useApiForm';

/** ③ 도메인 · 함수명 · 훅 이름 · 설명 */
export function NameSection({ f }: { f: ApiFormModel }) {
  const { v, set, isMutation, parsed, h } = f;
  return (
    <>
      <Section step={3} tone="gray" title="이름 · 설명">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="도메인" hint={<>→ {camelCase(v.domain) || 'common'}Api · {camelCase(v.domain) || 'common'}{!isMutation && v.keyStyle === 'factory' ? 'Queries' : 'Keys'}</>}>
            <Input value={v.domain} onChange={(e) => set('domain', e.target.value)} placeholder="common" />
          </Field>
          <Field label="API 함수명">
            <div className="flex gap-2">
              <Input value={v.fnName} onChange={(e) => set('fnName', e.target.value)} placeholder={h.fn} />
              <ToolButton addClass="shrink-0 whitespace-nowrap h-10 md:h-10 lg:h-10" onClick={() => set('fnName', suggestFnName(parsed.path, v.method, isMutation, f.settings.stripPrefix))}>
                제안
              </ToolButton>
            </div>
          </Field>
          <Field label="훅 이름 (비우면 자동)">
            <Input value={v.hookName} onChange={(e) => set('hookName', e.target.value)} placeholder={toHookName(camelCase(v.fnName) || 'callApi', isMutation)} />
          </Field>
          <Field label="설명 (주석에 들어감)">
            <Input value={v.description} onChange={(e) => set('description', e.target.value)} placeholder={h.desc} />
          </Field>
        </div>
      </Section>
    </>
  );
}
