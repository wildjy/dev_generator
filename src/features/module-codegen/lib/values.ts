/** 요청 값이 무엇인지 — ID 처럼 이름만으로 알 수 없는 값을 어느 API 의 어느 필드에서 보는지 · 예시 값 */
import { analyzeScreen, type ApiInput, buildApiGuide, buildSpec, defaultApiSettings, isPagingParam, isWordParam, pascalCase, roleOf, screenName } from '@/entities/api';

const ID_LIKE = /(^|_)(id|ids|code|no|key|uuid|sn|seq)$|(Id|Ids|Code|No|Key|Uuid|Sn|Seq)$/;
/** 목록에서 골라 와야 하는 값 — productId · category_code */
export const isIdName = (name: string) => ID_LIKE.test(name) && !/^(is|has)[A-Z]|keyword$/i.test(name);

/** Swagger 구조로 만든 예시(0 · string)는 알려 주는 것이 없다 */
const useful = (x: unknown): string => {
  const s = typeof x === 'string' || typeof x === 'number' ? String(x).trim() : '';
  return !s || s === '0' || s === 'string' || s.length > 40 ? '' : s;
};
/** 예시(응답 · 요청 본문)에 있는 그 필드의 값들 — 나오는 차례로, 같은 값은 한 번만. 그 이름을 가진 객체의 안쪽은 보지 않는다 (상품 id 를 찾는데 안쪽 분류의 id 가 섞이지 않게) */
function samplesOf(api: ApiInput, key: string, text = api.responseExample): string[] {
  const find = (x: unknown): string[] => {
    if (Array.isArray(x)) return x.flatMap(find);
    if (!x || typeof x !== 'object') return [];
    const o = x as Record<string, unknown>;
    const own = useful(o[key]);
    return own ? [own] : Object.values(o).flatMap(find);
  };
  try {
    return [...new Set(find(JSON.parse(text)))];
  } catch {
    return [];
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
    if (hit) found.push({ api, field: hit.key, example: samplesOf(api, hit.key)[0] ?? '', score: (own ? 4 : 0) + (exact ? 2 : 0) + (api === self ? 0 : 1) });
  }
  return found.sort((x, y) => y.score - x.score)[0] ?? null;
}

/** 예시 값 — 문서의 예시가 먼저, 없으면 그 값이 나오는 목록의 응답 예시 */
export const exampleOf = (name: string, self: ApiInput, apis: ApiInput[]): string => useful(self.params.find((p) => p.name.trim() === name)?.example) || (whereFrom(name, self, apis)?.example ?? '');

export const apiTitle = (api: ApiInput) => `${api.description.split(/ — |\n/)[0].trim() || pascalCase(api.fnName)} (${api.fnName})`;

/** 보일 값의 수 */
const TRY_MAX = 6;
export interface TryValue {
  name: string;
  label: string;
  required: boolean;
  values: string[];
  /** 값을 어디서 가져왔는지 · 어떻게 고르는지 */
  note: string;
}
/**
 * 검색 · 필터 · 요청에 넣어 볼 값 — 문서의 선택지와 예시, 응답 예시에 실제로 있는 값에서만 고른다.
 * 찾지 못하면 지어내지 않고 없다고 알린다. 페이지 번호 · 개수처럼 화면이 채우는 값은 뺀다.
 */
export function tryValues(api: ApiInput, apis: ApiInput[]): TryValue[] {
  const g = buildApiGuide(api, buildSpec(api, defaultApiSettings(), 1));
  const a = analyzeScreen(api);
  const own = new Set([a.pageParam?.name, a.sizeParam?.name]);
  const sorts = new Set((a.sortParams ?? []).flatMap((h) => [h.param.name, h.dir?.param.name]));
  const cols = a.fields.filter((f) => f.path.length === 1 && f.shape.kind === 'prim');
  return [...g.required, ...g.optional]
    .filter((x) => !own.has(x.name) && (sorts.has(x.name) || !isPagingParam(x.name)))
    .map((x): TryValue => {
      const made = (values: string[], note: string): TryValue => ({ name: x.name, label: x.desc.split(/ — |\n/)[0].trim() || x.name, required: x.required, values: values.slice(0, TRY_MAX), note });
      if (x.options.length) return { ...made(x.options, '이 중에서 고릅니다.'), values: x.options };
      if (x.exampleFrom && x.exampleFrom !== 'response') return made([x.example], '문서에 적힌 예시 값입니다.');
      if (isWordParam(x.name)) {
        const title = cols.find((f) => roleOf(f.key, f.shape).role === 'title') ?? cols.find((f) => roleOf(f.key, f.shape).role === 'text');
        const words = title ? samplesOf(api, title.key) : [];
        if (words.length) return made(words, `응답 예시의 ${title!.key} 에 있는 글자입니다. 일부만 적어도 찾는지는 서버에 따라 다릅니다.`);
      }
      const from = whereFrom(x.name, api, apis);
      if (from) return made(samplesOf(from.api, from.field), `${from.api === api ? '이 목록' : `"${apiTitle(from.api)}"`} 응답의 ${from.field} 값입니다. 먼저 그 목록을 불러 확인하세요.`);
      const edge = /^(min|max|from|to|start|end)(?=[A-Z_]|$)|(Min|Max|From|To|Start|End)$/;
      if (edge.test(x.name)) {
        const stem = x.name.replace(edge, '').replace(/_/g, '').toLowerCase();
        const f = cols.find((c) => c.key.toLowerCase() === stem) ?? cols.find((c) => (stem ? c.key.toLowerCase().includes(stem) : roleOf(c.key, c.shape).role === 'date'));
        const day = x.rules.some((t) => /YYYY-MM-DD\)?$/.test(t));
        const all = f ? samplesOf(api, f.key).map((t) => (day && /^\d{4}-\d\d-\d\dT/.test(t) ? t.slice(0, 10) : t)).sort((p, q) => (Number.isNaN(Number(p)) ? p.localeCompare(q) : Number(p) - Number(q))) : [];
        if (f && all.length) return made([...new Set([all[0], all[all.length - 1]])], `응답 예시의 ${f.key} 는 이 사이입니다.`);
      }
      const sent = api.purpose === 'mutation' ? samplesOf(api, x.name, api.bodyExample) : [];
      if (sent.length) return made(sent, '요청 본문 예시에 있는 값입니다.');
      const same = samplesOf(api, x.name);
      if (same.length) return made(same, `응답 예시의 ${x.name} 에 있는 값입니다.`);
      return made([], [`형식: ${x.type}`, ...x.rules, '문서와 응답 예시에 값이 없습니다. 1단계 파라미터의 예시 값에 적어 두면 여기에 나옵니다.'].join(' · '));
    });
}
