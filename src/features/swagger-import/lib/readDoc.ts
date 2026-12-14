/** 문서 해석 — OpenAPI 3.x / Swagger 2.0 → OpenApiDoc (API 목록 · 서버 주소 · 공통 prefix) */
import { METHODS } from '@/entities/api';
import type { Json, OpenApiDoc, Operation } from '../model/types';

/** 문서 해석. 지원하지 않는 형식이면 오류 */
export function readOpenApi(raw: Json): OpenApiDoc {
  if (!raw || typeof raw !== 'object' || !raw.paths) throw new Error('OpenAPI(Swagger) 문서가 아닙니다. paths 가 없습니다.');
  const version = String(raw.openapi ?? raw.swagger ?? '');
  if (!version) throw new Error('openapi / swagger 버전 정보가 없습니다.');
  const serverUrl = raw.servers?.[0]?.url
    ? String(raw.servers[0].url)
    : raw.host
      ? `${raw.schemes?.[0] ?? 'http'}://${raw.host}${raw.basePath ?? ''}`
      : raw.basePath ?? '';
  const globalSecured = Array.isArray(raw.security) && raw.security.length > 0;
  const ops: Operation[] = [];
  for (const [path, item] of Object.entries<Json>(raw.paths)) {
    for (const m of METHODS) {
      const node = item?.[m.toLowerCase()];
      if (!node) continue;
      ops.push({
        key: `${m} ${path}`,
        method: m,
        path,
        tag: node.tags?.[0] ?? '(태그 없음)',
        summary: node.summary ?? '',
        description: node.description ?? '',
        operationId: node.operationId ?? '',
        deprecated: !!node.deprecated,
        secured: Array.isArray(node.security) ? node.security.length > 0 : globalSecured,
        node,
        pathLevelParams: item.parameters ?? [],
      });
    }
  }
  return { raw, version, title: raw.info?.title ?? '', serverUrl, ops, commonPrefix: commonPrefix(ops.map((o) => o.path)) };
}

/** 경로들의 공통 앞부분 (세그먼트 단위, {param} 앞까지) */
export function commonPrefix(paths: string[]): string {
  if (!paths.length) return '';
  const split = paths.map((p) => p.split('/').filter(Boolean));
  const out: string[] = [];
  for (let i = 0; ; i++) {
    const seg = split[0][i];
    if (!seg || seg.startsWith('{') || !split.every((s) => s[i] === seg && s.length > i + 1)) break;
    out.push(seg);
  }
  return out.length ? `/${out.join('/')}` : '';
}
