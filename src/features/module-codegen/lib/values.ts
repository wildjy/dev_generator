/** 요청 값이 무엇인지 — ID 처럼 이름만으로 알 수 없는 값을 어느 API 의 어느 필드에서 보는지 · 예시 값 */
import { analyzeScreen, type ApiInput, pascalCase, screenName } from '@/entities/api';

const ID_LIKE = /(^|_)(id|ids|code|no|key|uuid|sn|seq)$|(Id|Ids|Code|No|Key|Uuid|Sn|Seq)$/;
/** 목록에서 골라 와야 하는 값 — productId · category_code */
export const isIdName = (name: string) => ID_LIKE.test(name) && !/^(is|has)[A-Z]|keyword$/i.test(name);

/** Swagger 구조로 만든 예시(0 · string)는 알려 주는 것이 없다 */
const useful = (x: unknown): string => {
  const s = typeof x === 'string' || typeof x === 'number' ? String(x).trim() : '';
  return !s || s === '0' || s === 'string' || s.length > 40 ? '' : s;
};
/** 응답 예시에서 처음 나오는 그 필드의 값 */
function sampleOf(api: ApiInput, key: string): string {
  const find = (x: unknown): string => {
    if (Array.isArray(x)) return x.map(find).find(Boolean) ?? '';
    if (!x || typeof x !== 'object') return '';
    const o = x as Record<string, unknown>;
    return useful(o[key]) || (Object.values(o).map(find).find(Boolean) ?? '');
  };
  try {
    return find(JSON.parse(api.responseExample));
  } catch {
    return '';
  }
}

export interface ValueSource {
  api: ApiInput;
  field: string;
  example: string;
}
/** 이 값이 나오는 목록 API — 같은 이름의 필드가 먼저, 없으면 같은 자원의 행 ID (productId ← 상품 목록의 id). 자기 자신은 맨 나중 */
export function whereFrom(name: string, self: ApiInput, apis: ApiInput[]): ValueSource | null {
  if (!isIdName(name)) return null;
  const same = (x: string) => x.replace(/_/g, '').toLowerCase();
  const stem = same(name.replace(/[_-]?(ids?|code|no|key|uuid|sn|seq)$/i, ''));
  const found: (ValueSource & { score: number })[] = [];
  for (const api of apis) {
    if (api.purpose !== 'query') continue;
    const a = analyzeScreen(api);
    if (a.kind !== 'list') continue;
    const top = a.fields.filter((f) => f.path.length === 1 && f.shape.kind === 'prim' && f.shape.t !== 'boolean');
    const base = same(screenName(api, 'list').replace(/List$/, ''));
    const own = !!stem && base === stem;
    const exact = top.find((f) => same(f.key) === same(name).replace(/ids$/, 'id'));
    const field = own ? (exact ?? top.find((f) => f.key === a.idKey)) : stem ? exact : undefined;
    // 이름이 id 뿐이면 어느 자원인지 알 수 없어 이 API 의 행 ID 로만 본다
    const row = !stem && api === self ? top.find((f) => f.key === a.idKey) : undefined;
    const hit = field ?? row;
    if (hit) found.push({ api, field: hit.key, example: sampleOf(api, hit.key), score: (own ? 4 : 0) + (exact ? 2 : 0) + (api === self ? 0 : 1) });
  }
  return found.sort((x, y) => y.score - x.score)[0] ?? null;
}

/** 예시 값 — 문서의 예시가 먼저, 없으면 그 값이 나오는 목록의 응답 예시 */
export const exampleOf = (name: string, self: ApiInput, apis: ApiInput[]): string => useful(self.params.find((p) => p.name.trim() === name)?.example) || (whereFrom(name, self, apis)?.example ?? '');

/** 문서의 설명 — 라벨과 같으면 비운다 */
export const docOf = (name: string, self: ApiInput, label = ''): string => {
  const desc = self.params.find((p) => p.name.trim() === name)?.desc.trim() ?? '';
  return desc === label ? '' : desc;
};
export const apiTitle = (api: ApiInput) => `${api.description.split(/ — |\n/)[0].trim() || pascalCase(api.fnName)} (${api.fnName})`;
