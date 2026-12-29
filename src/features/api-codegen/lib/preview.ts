import { type ApiInput, buildSpec, camelCase, defaultApiSettings, type KeyStyle, type Shape } from '@/entities/api';

export function keyPreview(v: ApiInput, style: KeyStyle): string {
  const fn = `'${v.fnName || 'fnName'}'`;
  const renamed = buildSpec(v, defaultApiSettings(), 4).pathRenamed ?? {};
  const names = v.params.filter((p) => p.name.trim() && p.in !== 'body').map((p) => (p.in === 'path' && renamed[p.name.trim()]) || p.name.trim());
  if (v.bodyExample.trim() || v.params.some((p) => p.in === 'body' && p.name.trim())) names.push('body');
  switch (style) {
    case 'factory':
      return `['${camelCase(v.domain) || 'common'}', ${[`'${buildSpec(v, defaultApiSettings(), 4).keyName}'`, ...names].join(', ')}]`;
    case 'domainPrefix':
      return `['${camelCase(v.domain) || 'common'}', ${[fn, ...names].join(', ')}]`;
    case 'paramsObject':
      return names.length ? `[${fn}, { ${names.join(', ')} }]` : `[${fn}]`;
    case 'static':
      return `[${fn}]`;
    case 'hierarchical': {
      const scope = buildSpec(v, defaultApiSettings(), 4).keyScope;
      return `['${camelCase(v.domain) || 'common'}', '${scope}', ${[fn, ...names].join(', ')}]`;
    }
    default:
      return `[${[fn, ...names].join(', ')}]`;
  }
}

/** 예시 JSON 요약 (루트 형태 · 필드 수) */
export function describeShape(s: Shape): string {
  const count = (o: Shape): number =>
    o.kind === 'object' ? o.fields.length + o.fields.reduce((n, f) => n + count(f.shape), 0)
    : o.kind === 'array' ? count(o.item)
    : o.kind === 'union' ? o.options.reduce((n, x) => n + count(x), 0)
    : 0;
  const root =
    s.kind === 'array' ? `배열 (요소: ${s.item.kind === 'object' ? '객체' : s.item.kind === 'prim' ? s.item.t : s.item.kind})`
    : s.kind === 'object' ? '객체'
    : s.kind === 'prim' ? s.t
    : s.kind;
  return `루트: ${root} · 전체 필드 ${count(s)}개`;
}
