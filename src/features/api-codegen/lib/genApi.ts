import type { Spec } from '@/entities/api';
import { importLine, joinBlocks } from './codeUtil';
import { endpointLine, endpointsName, entry3, entry4, entry5, level1, level2, needsWarn, WARN_SHAPE } from './api/entries';

/** 같은 도메인끼리 묶기 (처음 나온 순서 유지) */
export function groupByDomain<T extends { domain: string }>(items: T[]): T[][] {
  const map = new Map<string, T[]>();
  for (const it of items) {
    if (!map.has(it.domain)) map.set(it.domain, []);
    map.get(it.domain)!.push(it);
  }
  return [...map.values()];
}

/** 파일 하나에 들어갈 import 할 이름 — 도메인별 타입 파일 */
export interface TypeSource {
  from: string;
  typeNames: string[];
  guardNames: string[];
}

/**
 * api 파일 조립. 여러 API 를 쌓으면 도메인 객체(xxxApi) · 엔드포인트 상수에 항목이 추가된다.
 * sources: 이 파일이 import 할 타입 파일들 (도메인 순서대로)
 */
export function assembleApi(specs: Spec[], sources: TypeSource[]): string {
  const L = specs[0].level;
  let body: string;
  if (L <= 2) body = specs.map((s) => (L === 1 ? level1(s) : level2(s))).join('\n\n');
  else {
    const groups = groupByDomain(specs);
    const entry = L === 3 ? entry3 : L === 4 ? entry4 : entry5;
    const objects = groups.map((g) => `export const ${g[0].apiObj} = {\n${g.map(entry).join('\n')}\n};`);
    if (L < 5) body = objects.join('\n\n');
    else {
      const endpoints = groups.map(
        (g) => `/** 엔드포인트 경로 모음 — 경로 변경 시 이곳만 수정 */\nconst ${endpointsName(g[0])} = {\n${g.map(endpointLine).join('\n')}\n} as const;`,
      );
      body = [...endpoints, specs.some(needsWarn) ? WARN_SHAPE : '', ...objects].filter(Boolean).join('\n\n');
    }
  }
  const imports = [
    L >= 2 ? specs[0].settings.apiClientImport : '',
    ...sources.flatMap((src) => [importLine(body, src.guardNames, src.from, false), importLine(body, src.typeNames, src.from, true)]),
  ].filter(Boolean);
  return joinBlocks(imports.join('\n'), body);
}
