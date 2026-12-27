/** 브라우저에 저장된 2 · 3단계 입력 읽기 — 3단계는 2단계 것을, 4단계는 둘 다 읽는다 */
import { COMPONENT_ID, STATE_FORM_ID, workspaceKeys } from '@/shared/config/storage';
import { readDraft, stashDraft } from '@/shared/lib/drafts';
import type { Variants } from '@/shared/lib/generator';
import { loadRaw, save } from '@/shared/lib/io';
import { FLAVORS, STORES } from '../../model/form.defaults';
import type { FormInput } from '../../model/form.types';
import type { ComponentInput } from '../../model/screen.types';
import type { ApiInput } from '../../model/types';
import { apiItemKey } from '../item';
import { refreshFormLabels } from '../form';
import { componentFromApi, defaultComponentInput, refreshScreenLabels } from './fromApi';

/** 2단계 상태 · 폼에 저장된 입력 · 출력 방식 (입력 · 검색 화면의 바탕) */
export const savedForm = (api: ApiInput): FormInput | null => {
  const cur = loadRaw<FormInput | null>(workspaceKeys(STATE_FORM_ID).input, null);
  // 2단계가 지금 다른 API 를 하고 있으면 이 API 로 보관해 둔 입력
  const form = cur?.api && apiItemKey(cur.api) === apiItemKey(api) ? cur : (readDraft<FormInput>(workspaceKeys(STATE_FORM_ID).drafts, apiItemKey(api)) ?? cur);
  return form && refreshFormLabels(form);
};
export function savedVariants(): Pick<ComponentInput, 'flavor' | 'store'> | null {
  const x = loadRaw<Variants>(workspaceKeys(STATE_FORM_ID).variants, {});
  const flavor = FLAVORS.find((o) => o.value === x.flavor)?.value;
  const store = STORES.find((o) => o.value === x.store)?.value;
  return flavor && store ? { flavor, store } : null;
}

/** 3단계에 저장된 이 API 의 화면 입력 (지금 하고 있는 것 → API 별 보관) — 없으면 null */
export function savedScreen(api: ApiInput): ComponentInput | null {
  const keys = workspaceKeys(COMPONENT_ID);
  const cur = loadRaw<ComponentInput | null>(keys.input, null);
  const screen = cur?.api && apiItemKey(cur.api) === apiItemKey(api) ? cur : readDraft<ComponentInput>(keys.drafts, apiItemKey(api));
  return screen && refreshScreenLabels(screen);
}

/** 4단계에서 고친 화면을 3단계에 되돌려 저장 — 지금 하고 있는 API 면 그 자리, 아니면 API 별 보관 자리 */
export function saveScreen(screen: ComponentInput) {
  const keys = workspaceKeys(COMPONENT_ID);
  const cur = loadRaw<ComponentInput | null>(keys.input, null);
  const key = apiItemKey(screen.api!);
  if (cur?.api && apiItemKey(cur.api) === key) save(keys.input, screen);
  else stashDraft(keys.drafts, key, screen);
}

/** 4단계가 쓸 화면 입력 — 3단계에 저장된 것, 없으면 3단계에서 가져올 때와 같은 값 */
export const screenInputOf = (api: ApiInput, stack: ApiInput[]): ComponentInput => {
  const saved = savedScreen(api);
  return saved ? { ...defaultComponentInput(), openForm: undefined, ...saved } : { ...defaultComponentInput(), ...componentFromApi(api, stack, savedForm(api)), ...savedVariants() };
};
