import { loadRaw, save } from './io';

/** 보관할 최대 개수 — 넘으면 오래된 것부터 버린다 */
const MAX = 30;
type Drafts<T> = Record<string, T>;

/**
 * API 별 입력 보관 (2 · 3단계) — 단계 이동으로 다른 API 를 들고 오면 하던 입력을 API 키(apiItemKey)로 두었다가, 그 API 로 돌아오면 되살린다.
 * key = workspaceKeys(…).drafts. 초기화하면 함께 지운다 (useGeneratorWorkspace resetAll).
 */
export function stashDraft<T>(key: string, apiKey: string, input: T) {
  const { [apiKey]: _old, ...rest } = loadRaw<Drafts<T>>(key, {});
  save(key, Object.fromEntries([...Object.entries(rest), [apiKey, input]].slice(-MAX)));
}
export const readDraft = <T,>(key: string, apiKey: string): T | null => loadRaw<Drafts<T>>(key, {})[apiKey] ?? null;
