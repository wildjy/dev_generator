import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { type ApiInput, ApiGuideModal, buildSpec, defaultApiSettings } from '@/entities/api';
import { IconButton } from '@/shared/ui';
import { tryValues } from '../lib/values';

/** 넣어 볼 값 — 값마다 고를 수 있는 것 · 응답에 실제로 있는 것 · 어디서 보는지 */
function TryValues({ api, apis, body }: { api: ApiInput; apis: ApiInput[]; /** 본문을 JSON 통째로 보낸다 — 값마다 나누지 못해 예시를 가리킨다 */ body: boolean }) {
  const list = useMemo(() => tryValues(api, apis), [api, apis]);
  const whole = body && <p className="text-xs text-gray-700">본문은 JSON 통째로 보냅니다. 아래 &quot;조건 · 요청 본문&quot; 의 예시를 보세요.</p>;
  if (!list.length && whole) return whole;
  if (!list.length) return <p className="text-xs text-gray-500">넣을 값이 없습니다. 부르기만 하면 됩니다.</p>;
  return (
    <>
      <ul data-try-values className="flex flex-col divide-y divide-grayBlue-200 rounded-lg border border-grayBlue-200 px-3">
        {list.map((x) => (
          <li key={x.name} className="flex flex-col gap-1 py-2 text-xs">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <b className="text-gray-900">{x.label}</b>
              <span className="font-mono text-2xs text-gray-500">{x.name}</span>
              {x.required && <span className="text-2xs text-red-600">꼭 필요한 값</span>}
            </span>
            {x.values.length > 0 && (
              <span className="flex flex-wrap gap-1">
                {x.values.map((t) => (
                  <code key={t} className="select-all rounded bg-blue-50 px-1.5 py-0.5 font-sans text-blue-800">
                    {t}
                  </code>
                ))}
              </span>
            )}
            <span className="break-keep text-2xs text-gray-500">{x.note}</span>
          </li>
        ))}
      </ul>
      {whole}
    </>
  );
}

/** API 상자 오른쪽의 도움말 — 누르면 이 API 의 상세 설명과 넣어 볼 값을 창으로 */
export function ApiHelp({ api, apis }: { api: ApiInput; /** 값이 어디서 오는지 찾아볼 API */ apis: ApiInput[] }) {
  const [open, setOpen] = useState(false);
  const spec = useMemo(() => buildSpec(api, defaultApiSettings(), 1), [api]);
  return (
    <>
      <IconButton icon="help" size="md" tone="outline" label="API 설명 · 넣어 볼 값 보기" onClick={() => setOpen(true)} />
      {/* 휴대폰의 아래 창(transform) 안에서는 화면 전체를 덮지 못해 앱 바로 아래에 그린다 */}
      {open && createPortal(<ApiGuideModal open onClose={() => setOpen(false)} input={api} spec={spec} context="module" tryValues={<TryValues api={api} apis={apis} body={spec.bodyMode === 'exampleWhole'} />} />, document.querySelector('.app') ?? document.body)}
    </>
  );
}
