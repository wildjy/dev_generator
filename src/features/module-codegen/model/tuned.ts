/** 화면형 모듈의 다듬은 설정 — 3단계에 저장한 화면이 있으면 가져오고, 여기서 고친 것은 이 모듈에만 둔다 */
import { type ApiInput, type ComponentInput, savedScreen } from '@/entities/api';
import type { ModuleItem, Tuned } from './types';

/** 3단계 입력 → API 를 뺀 설정 (입력 폼도 API 는 비운다 — 생성할 때 되붙인다) */
export function tunedOf(s: ComponentInput): Tuned {
  const { api: _a, source: _s, bulk: _b, detail: _d, linkDetail: _l, ...rest } = s;
  return { ...rest, form: s.form && { ...s.form, api: null } } as Tuned;
}
/** API 를 고를 때 — 3단계에서 다듬은 화면이 있으면 그 설정으로 */
export function withScreen(m: ModuleItem, api: ApiInput): ModuleItem {
  const saved = savedScreen(api);
  return { ...m, tuned: saved ? tunedOf(saved) : undefined };
}
