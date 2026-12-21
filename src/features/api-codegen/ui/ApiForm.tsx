import { UrlSection } from './sections/UrlSection';
import { MethodSection } from './sections/MethodSection';
import { NameSection } from './sections/NameSection';
import { ParamsSection } from './sections/ParamsSection';
import { OptionsSection } from './sections/OptionsSection';
import { ResponseSection } from './sections/ResponseSection';
import { BodySection } from './sections/BodySection';
import type { ApiFormProps } from '../model/types';
import { useApiForm } from '../model/useApiForm';

/**
 * API 연동 입력 화면 — 단계 ①~⑦ 섹션을 위에서 아래로 쌓는다.
 * 상태 · 동작은 useApiForm, 각 섹션은 ui/sections, 작은 화면 조각은 ui/parts.
 */
export function ApiForm(props: ApiFormProps) {
  const f = useApiForm(props);
  return (
    <div className="flex flex-col gap-3">
      <UrlSection f={f} top={props.urlTop} />
      <MethodSection f={f} />
      <NameSection f={f} />
      <ParamsSection f={f} />
      <OptionsSection f={f} />
      <ResponseSection f={f} shapes={props.responseShapes} />
      <BodySection f={f} />
    </div>
  );
}
