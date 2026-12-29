import { useState } from 'react';
import type { ApiInput } from '@/entities/api';
import { ChipChecks, Field, Input, RowActions, ToolButton } from '@/shared/ui';
import { partReason } from '../lib/flows/custom';
import { saveMine } from '../model/mine';
import { CUSTOM_PARTS, type CustomPart, customParts } from '../model/modules';
import { moved } from '../model/edit';
import type { ModuleItem } from '../model/types';
import { Choice } from './ContentEditor';

const ALL = Object.keys(CUSTOM_PARTS) as CustomPart[];

/** 조합 모듈 — 목록 모양 · 붙일 부품과 순서 · 내 모듈로 저장 */
export function CustomParts({ item: m, api, apis, opt, onMine }: { onMine?: () => void; item: ModuleItem; api: ApiInput | undefined; apis: Record<string, ApiInput>; opt: (k: string, v: string) => void }) {
  const [name, setName] = useState('');
  const [saved, setSaved] = useState('');
  const parts = customParts(m);
  const why = (p: CustomPart) => (api ? partReason(api, p) : null);
  const off = ALL.filter(why);
  const shown = parts.filter((p) => !off.includes(p));
  const put = (list: CustomPart[]) => opt('parts', list.join(','));
  /** 새로 켠 것은 늘 놓는 자리에 — 페이지 번호는 맨 아래, 나머지는 목록 위 */
  const check = (next: string[]) => {
    const add = ALL.filter((p) => next.includes(p) && !parts.includes(p));
    const rest = parts.filter((p) => p === 'list' || off.includes(p) || next.includes(p));
    put([...add.filter((p) => p !== 'pages'), ...rest, ...add.filter((p) => p === 'pages')]);
  };
  return (
    <>
      <Choice label="목록 모양" value={String(m.options.look ?? 'thumb')} options={[['thumb', '썸네일 카드'], ['row', '썸네일 목록'], ['text', '글 목록']]} onChange={(x) => opt('look', x)} />
      <Field label="붙일 부품">
        <ChipChecks label="붙일 부품" options={ALL.filter((p) => p !== 'list').map((p) => ({ value: p, label: CUSTOM_PARTS[p], disabled: !!why(p) }))} values={shown} onChange={check} />
        {off.length > 0 && (
          <ul className="mt-1 text-2xs text-gray-500">
            {off.map((p) => (
              <li key={p}>
                {CUSTOM_PARTS[p]}: {why(p)}
              </li>
            ))}
          </ul>
        )}
      </Field>
      {shown.length > 1 && (
        <Field label="놓는 순서">
          <ol className="flex flex-col gap-1">
            {shown.map((p, i) => (
              <li key={p} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {i + 1}. {CUSTOM_PARTS[p]}
                </span>
                <RowActions first={i === 0} last={i === shown.length - 1} name={CUSTOM_PARTS[p]} onMove={(d) => put([...moved(shown, i, d), ...parts.filter((x) => off.includes(x))])} />
              </li>
            ))}
          </ol>
        </Field>
      )}
      <Field label="내 모듈로 저장" hint={saved ? `"${saved}" 을(를) 저장했습니다. 모듈 목록의 조합 묶음에 있습니다.` : '이 브라우저에 저장해 다른 페이지 · 사이트에서도 씁니다. 갈 페이지는 빼고 저장합니다.'}>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 상품 썸네일 목록" aria-label="내 모듈 이름" />
          </div>
          <ToolButton
            disabled={!api || !name.trim()}
            onClick={() => {
              saveMine(name.trim(), m, apis);
              onMine?.();
              setSaved(name.trim());
              setName('');
            }}
          >
            저장
          </ToolButton>
        </div>
      </Field>
    </>
  );
}
