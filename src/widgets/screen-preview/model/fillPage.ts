/** 페이지 조립(4단계) 미리 보기 — API 테스트에서 저장한 요청 값을 묶음의 화면마다 채운다 (2 · 3단계와 같은 규칙) */
import { type ApiInput, type ComponentInput, isPropField, loadSavedTestValues, propInfos, screenCall } from '@/entities/api';
import type { AppliedValue } from '@/features/form-codegen';
import type { PageInput } from '@/features/page-codegen';
import { fillScreen } from './fillScreen';

export interface FilledPage {
  input: PageInput;
  /** 채운 값 — 여러 화면이면 이름 앞에 어느 화면인지 */
  applied: AppliedValue[];
  /** 목록 없이 상세 · 수정부터 여는 묶음의 주소 값 */
  item?: string;
}

/** 상세 · 수정의 주소 값으로 저장한 것 — 상세 → 수정이 읽는 조회 → 수정 순서 */
function savedItem(v: PageInput, load: (api: ApiInput) => Record<string, string>): AppliedValue | undefined {
  const pathOf = (s: ComponentInput) => screenCall(s, 3).spec.pathParams[0]?.name;
  const at: [ApiInput, string | undefined][] = [];
  if (v.detail?.api) at.push([v.detail.api, pathOf(v.detail)]);
  if (v.edit?.source) at.push([v.edit.source, pathOf({ ...v.edit, api: v.edit.source, form: null })]);
  if (v.edit?.api && v.edit.form) at.push([v.edit.api, propInfos(v.edit.form)[0]?.key]);
  for (const [api, name] of at) {
    const value = name && load(api)[name]?.trim();
    if (name && value) return { name, value };
  }
  return undefined;
}

export function fillPage(v: PageInput, load: (api: ApiInput) => Record<string, string> = loadSavedTestValues): FilledPage {
  const input = { ...v };
  const found: { where: string; values: AppliedValue[] }[] = [];
  for (const [slot, where] of [['main', '첫 화면'], ['form', '등록'], ['edit', '수정']] as const) {
    const s = v[slot];
    if (!s?.api || !s.form) continue;
    // 경로 값은 주소에서 받는다
    const props = new Set(s.form.fields.filter((f) => isPropField(s.form!, f)).map((f) => f.name.trim()));
    const r = fillScreen(s, load(s.api), (name) => props.has(name));
    if (!r.applied.length) continue;
    input[slot] = r.input;
    found.push({ where, values: r.applied });
  }
  const item = v.main?.api || v.form?.api ? undefined : savedItem(v, load);
  if (item) found.unshift({ where: '주소', values: [item] });
  return { input, applied: found.flatMap((f) => f.values.map((a) => (found.length > 1 ? { ...a, name: `${f.where} ${a.name}` } : a))), item: item?.value };
}
