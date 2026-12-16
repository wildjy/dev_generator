import { type ApiInput, type ApiSettings, buildSpec, type Spec } from '@/entities/api';
import type { GenerateResult, Level, OutputFile } from '@/shared/lib/generator';
import { declaredGuardNames, declaredTypeNames, genTypes } from './genTypes';
import { assembleQuery } from './genQuery';
import { assembleApi, groupByDomain, type TypeSource } from './genApi';
import { EMPTY_TYPES, isEmptyTypes, parseTypes, printTypes } from './typeStack';
import { cachePlan } from './query/mutations';
import { apiItemKey } from './item';

/** 타입 선언의 모양만 (주석 · 공백 제외) — 예시값 주석만 다른 같은 구조를 같은 타입으로 본다 */
const shapeOf = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/\s+/g, ' ').trim();

/**
 * 여러 API 를 한 번에 생성. 같은 도메인끼리 파일을 합친다.
 *   - types : 도메인별 한 파일에 API 별 타입이 차례로 쌓인다. 똑같은 선언은 한 번만,
 *             이름이 같은데 모양이 다르면 그 API 의 타입을 다른 이름으로 다시 만든다.
 *   - api   : 도메인 객체(xxxApi) / 엔드포인트 상수에 항목 추가
 *   - query : queryKeys · queryOptions 객체에 항목 추가 + 훅 추가
 *   - mutation : 훅 추가. 무효화 키는 함께 쌓인 조회 API 의 queryKey 방식을 따른다.
 */
/** 쌓기 결과 + API 마다 실제로 쓴 명세 (타입 이름 충돌로 바뀐 이름 포함, inputs 와 같은 순서) */
export type StackResult = GenerateResult & { specs: Spec[] };

export function generateApiStack(inputs: ApiInput[], settings: ApiSettings, level: Level): StackResult {
  const warnings: string[] = [];
  const specs: Spec[] = [];
  const typeCodes: string[] = [];
  /** 이름 → 처음 선언한 코드의 모양 (주석 제외, 비교용) */
  const registry = new Map<string, string>();

  for (const input of inputs) {
    let taken: string[] = [];
    let spec = buildSpec(input, settings, level);
    let types = genTypes(spec);
    for (let tries = 0; tries < 4; tries++) {
      const clash = parseTypes(types)
        .flatMap((sec) => sec.chunks)
        .filter((c) => c.name && c.name !== 'ApiResponse' && c.name !== 'isRecord' && registry.has(c.name) && registry.get(c.name) !== shapeOf(c.code))
        .map((c) => c.name);
      if (!clash.length) break;
      taken = [...new Set([...taken, ...clash])];
      spec = buildSpec(input, settings, level, taken);
      types = genTypes(spec);
    }
    if (taken.length) warnings.push(`[${spec.fnName}] 타입 이름 ${taken.join(', ')} 이(가) 먼저 쌓인 API 와 모양이 달라 다른 이름으로 만들었습니다.`);
    for (const c of parseTypes(types).flatMap((sec) => sec.chunks)) if (c.name && !registry.has(c.name)) registry.set(c.name, shapeOf(c.code));
    if (inputs.length > 1) warnings.push(...spec.warnings.map((w) => `[${spec.fnName}] ${w}`));
    else warnings.push(...spec.warnings);
    specs.push(spec);
    typeCodes.push(types);
  }

  /** 명세 → 쌓기 항목 키 (출력 패널이 API 별로 파일을 거른다) */
  const keyOfSpec = new Map(specs.map((s, i) => [s, apiItemKey(inputs[i])]));
  const groups = groupByDomain(specs.map((s, i) => ({ domain: s.domain, spec: s, types: typeCodes[i] })));
  const multiDomain = groups.length > 1;
  const typeFiles: { domain: string; code: string; from: string; typeNames: string[]; guardNames: string[]; items: string[] }[] = [];

  for (const g of groups) {
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const item of g) {
      if (isEmptyTypes(item.types)) continue;
      const sections = parseTypes(item.types).map((sec) => ({
        header: sec.header,
        chunks: sec.chunks.filter((c) => {
          if (!c.name) return true;
          if (seen.has(c.name)) return false; // 같은 파일에 이미 있는 선언
          seen.add(c.name);
          return true;
        }),
      }));
      const text = printTypes(sections);
      if (text.trim()) merged.push(text);
    }
    const code = merged.length
      ? `${merged.join('\n\n')}\n`
      : `// 이 API 는 별도로 선언할 타입이 없습니다. (응답이 원시값/void, 파라미터가 원시값)\n${EMPTY_TYPES}\n`;
    typeFiles.push({ domain: g[0].domain, code, from: g[0].spec.typesImport, typeNames: declaredTypeNames(code), guardNames: declaredGuardNames(code), items: g.map((x) => keyOfSpec.get(x.spec)!) });
  }

  // api 파일에서 같은 이름을 두 도메인에서 import 하지 않도록 (처음 선언한 도메인에서만)
  const owner = new Map<string, string>();
  for (const f of typeFiles) for (const n of [...f.typeNames, ...f.guardNames]) if (!owner.has(n)) owner.set(n, f.domain);
  const sources: TypeSource[] = typeFiles.map((f) => ({
    from: f.from,
    typeNames: f.typeNames.filter((n) => owner.get(n) === f.domain),
    guardNames: f.guardNames.filter((n) => owner.get(n) === f.domain),
  }));

  const files: OutputFile[] = [];
  const label = (base: string, domain: string) => (multiDomain ? `${domain}.${base}` : base);
  for (const f of typeFiles) files.push({ label: label('types.ts', f.domain), path: `model/${f.domain}.types.ts`, code: f.code, items: f.items });
  files.push({ label: 'api.ts', path: 'api/index.ts', code: assembleApi(specs, sources), items: specs.map((s) => keyOfSpec.get(s)!) });

  const allQueries = specs.filter((s) => !s.isMutation);
  // 캐시 직접 갱신을 만들 수 없는 경우 (대상이 안 쌓였거나 키 · 타입이 안 맞음)
  for (const s of specs) {
    if (!s.cacheMode || level < 4) continue;
    const plan = cachePlan(s, allQueries);
    if (typeof plan === 'string') warnings.push(`${inputs.length > 1 ? `[${s.fnName}] ` : ''}${plan}`);
  }
  for (const g of groups) {
    const domSpecs = g.map((x) => x.spec);
    const typeNames = typeFiles.find((f) => f.domain === g[0].domain)!.typeNames;
    for (const kind of ['queries', 'mutations'] as const) {
      const part = domSpecs.filter((s) => (kind === 'mutations') === s.isMutation);
      if (!part.length) continue;
      const q = assembleQuery(part, typeNames, allQueries);
      const ext = q.tsx ? 'tsx' : 'ts';
      files.push({ label: label(`${kind}.${ext}`, g[0].domain), path: `${q.tsx ? 'ui' : 'queries'}/${g[0].domain}.${kind}.${ext}`, code: q.code, items: part.map((s) => keyOfSpec.get(s)!) });
    }
  }

  // 함수명이 겹치면 (도메인이 달라도 훅 이름이 겹친다) 경고
  const names = specs.map((s) => s.hookName);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) warnings.push(`훅 이름이 겹칩니다: ${[...new Set(dup)].join(', ')} — 함수명을 다르게 지정하세요.`);

  return { warnings, files, specs };
}

export function generateApi(input: ApiInput, settings: ApiSettings, level: Level): GenerateResult {
  return generateApiStack([input], settings, level);
}
