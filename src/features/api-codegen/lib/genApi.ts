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

/** 나눠 넣는 구조(FSD 등)의 import 경로 — 파일 경로에서 계산한 값 */
export interface SplitImports {
  types: string;
  typeNames: string[];
  guards: string;
  guardNames: string[];
  endpoints: string;
  warn: string;
  response: string;
  /** 공통 응답 래퍼 이름들 (래퍼 키마다 하나) */
  responseNames: string[];
}

/**
 * 도메인 하나의 api 파일 (나눠 넣는 구조). 엔드포인트 상수는 config 파일, warnShape 는 공통 파일,
 * 타입 가드는 lib 파일, ApiResponse 는 공통 응답 파일에서 가져온다.
 */
export function assembleApiSplit(specs: Spec[], imp: SplitImports): { api: string; endpoints: string } {
  const L = specs[0].level;
  const entry = L === 1 ? level1 : L === 2 ? level2 : L === 3 ? entry3 : L === 4 ? entry4 : entry5;
  const body = L <= 2 ? specs.map(entry).join('\n\n') : `export const ${specs[0].apiObj} = {\n${specs.map(entry).join('\n')}\n};`;
  const endpoints =
    L >= 5 ? `/** 엔드포인트 경로 모음 — 경로 변경 시 이곳만 수정 */\nexport const ${endpointsName(specs[0])} = {\n${specs.map(endpointLine).join('\n')}\n} as const;\n` : '';
  const imports = [
    L >= 2 ? specs[0].settings.apiClientImport : '',
    endpoints ? importLine(body, [endpointsName(specs[0])], imp.endpoints, false) : '',
    importLine(body, ['warnShape'], imp.warn, false),
    importLine(body, imp.guardNames, imp.guards, false),
    importLine(body, imp.responseNames, imp.response, true),
    importLine(body, imp.typeNames, imp.types, true),
  ].filter(Boolean);
  return { api: joinBlocks(imports.join('\n'), body), endpoints };
}

/** 공통 warnShape 파일 (나눠 넣는 구조) */
export const WARN_SHAPE_FILE = `${WARN_SHAPE.replace('const warnShape', 'export const warnShape')}\n`;
