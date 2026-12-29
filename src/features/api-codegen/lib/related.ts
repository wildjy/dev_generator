import type { ApiInput } from '@/entities/api';
import type { StackNeed } from '@/shared/lib/generator';

const names = (s: string | undefined) => (s ?? '').split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);

/**
 * 쌓인 변경 API 가 필요로 하는데 목록에 없는 조회 API (함수명 기준 — 예시 · Swagger · 직접 입력 어디서 왔든 같다).
 *   필수 = 캐시 직접 갱신 대상 (없으면 그 코드를 만들지 못함)
 *   권장 = 무효화 대상 (없으면 키를 함수명으로 짐작 — 쌓으면 그 API 의 키 방식에 정확히 맞춤)
 * 쌓는 순서는 상관없다 — 생성할 때 목록 전체에서 찾는다.
 */
export function stackNeeds(inputs: ApiInput[]): StackNeed[] {
  const queries = new Set(inputs.filter((i) => i.purpose !== 'mutation').map((i) => i.fnName));
  const out = new Map<string, StackNeed>();
  const add = (name: string, by: string, required: boolean) => {
    if (queries.has(name)) return;
    const cur = out.get(name) ?? { name, required, by: [], why: '' };
    cur.required ||= required;
    if (!cur.by.includes(by)) cur.by.push(by);
    out.set(name, cur);
  };
  for (const m of inputs.filter((i) => i.purpose === 'mutation')) {
    if (m.cacheMode && m.cacheTarget?.trim()) add(m.cacheTarget.trim(), m.fnName, true);
    for (const n of names(m.invalidateKeys)) add(n, m.fnName, false);
  }
  return [...out.values()].map((n) => ({
    ...n,
    why: n.required
      ? `${n.by.join(' · ')} 의 캐시 직접 갱신 대상 — 쌓아야 그 코드가 만들어집니다 (L4 이상)`
      : `${n.by.join(' · ')} 의 무효화 대상 — 쌓으면 이 API 의 queryKey 에 정확히 맞춥니다 (지금은 정확한 키를 알 수 없음)`,
  }));
}
