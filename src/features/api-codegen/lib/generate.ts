import { type ApiInput, type ApiSettings, buildSpec, pascalCase, settleKeyNames, type Spec } from '@/entities/api';
import type { GenerateResult, Level, OutputFile } from '@/shared/lib/generator';
import { declaredGuardNames, declaredTypeNames, genTypes } from './genTypes';
import { assembleQuery } from './genQuery';
import { assembleApi, assembleApiSplit, groupByDomain, type TypeSource, WARN_SHAPE_FILE } from './genApi';
import { importLine, joinBlocks } from './codeUtil';
import { needsWarn } from './api/entries';
import { type FileKind, pathOf, type StructureRule, structureOf } from '@/shared/config/structure';
import { importSpec } from '@/shared/lib/modulePath';
import { EMPTY_TYPES, isEmptyTypes, parseTypes, printTypes } from './typeStack';
import { cachePlan } from './query/mutations';
import { apiItemKey } from '@/entities/api';

/** 타입 선언의 모양만 (주석 · 공백 제외) — 예시값 주석만 다른 같은 구조를 같은 타입으로 본다 */
const shapeOf = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/\s+/g, ' ').trim();

/**
 * L4+ 공통 래퍼 타입 이름 — 처음 쌓인 래퍼 키는 ApiResponse, 키가 다르면 따로 (result → ApiResultResponse).
 * 이름으로 쓸 수 없는 키(한글 등)와 이미 쓰인 이름은 번호를 붙인다.
 */
function wrapperNameOf(key: string, names: Map<string, string>, used: (name: string) => boolean): string {
  const made = names.get(key);
  if (made) return made;
  const word = pascalCase(key);
  const base = names.size && /^[A-Za-z0-9]+$/.test(word) ? `Api${word}Response` : 'ApiResponse';
  const taken = (n: string) => [...names.values()].includes(n) || (n !== 'ApiResponse' && used(n));
  let name = base;
  for (let i = 2; taken(name); i++) name = `${base}${i}`;
  names.set(key, name);
  return name;
}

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
  /** 래퍼 키 → 공통 래퍼 타입 이름 (L4+) */
  const wrapperNames = new Map<string, string>();

  for (const input of inputs) {
    let taken: string[] = [];
    let spec = buildSpec(input, settings, level);
    const shared = level >= 4 && spec.wrapper ? wrapperNameOf(spec.wrapper.key, wrapperNames, (n) => registry.has(n)) : undefined;
    if (shared) spec = buildSpec(input, settings, level, taken, shared);
    let types = genTypes(spec);
    for (let tries = 0; tries < 4; tries++) {
      const clash = parseTypes(types)
        .flatMap((sec) => sec.chunks)
        .filter((c) => c.name && c.name !== shared && c.name !== 'isRecord' && registry.has(c.name) && registry.get(c.name) !== shapeOf(c.code))
        .map((c) => c.name);
      if (!clash.length) break;
      taken = [...new Set([...taken, ...clash])];
      spec = buildSpec(input, settings, level, taken, shared);
      types = genTypes(spec);
    }
    if (taken.length) warnings.push(`[${spec.fnName}] 타입 이름 ${taken.join(', ')} 이(가) 먼저 쌓인 API 와 모양이 달라 다른 이름으로 만들었습니다.`);
    for (const c of parseTypes(types).flatMap((sec) => sec.chunks)) if (c.name && !registry.has(c.name)) registry.set(c.name, shapeOf(c.code));
    if (inputs.length > 1) warnings.push(...spec.warnings.map((w) => `[${spec.fnName}] ${w}`));
    else warnings.push(...spec.warnings);
    specs.push(spec);
    typeCodes.push(types);
  }
  settleKeyNames(specs);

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

  const rule = structureOf(settings.structure);
  if (rule.id !== 'flat') {
    const files = splitFiles(rule, specs, groups.map((g) => g.map((x) => x.spec)), typeFiles, keyOfSpec, level, inputs.length, warnings);
    return { warnings: finishWarnings(specs, warnings), files, specs };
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

  return { warnings: finishWarnings(specs, warnings), files, specs };
}

/** 함수명이 겹치면 (도메인이 달라도 훅 이름이 겹친다) 경고 */
function finishWarnings(specs: Spec[], warnings: string[]): string[] {
  const names = specs.map((s) => s.hookName);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) warnings.push(`훅 이름이 겹칩니다: ${[...new Set(dup)].join(', ')} — 함수명을 다르게 지정하세요.`);
  return warnings;
}

const GUARD_HEADER = '// ── 런타임 타입 가드';
const baseName = (p: string) => p.split('/').pop()!;

/**
 * 나눠 넣는 구조(FSD · 도메인 폴더형 · 레이어형) — 도메인마다 타입 · 요청 함수 · 훅 파일,
 * L5 엔드포인트 상수 → config, 타입 가드 → lib, L4+ ApiResponse → 공통 파일, warnShape → 공통 파일, 도메인 공개 API index.ts.
 * import 는 파일 경로에서 계산한다.
 */
function splitFiles(
  rule: StructureRule,
  specs: Spec[],
  groups: Spec[][],
  typeFiles: { domain: string; code: string; items: string[] }[],
  keyOfSpec: Map<Spec, string>,
  level: Level,
  inputCount: number,
  warnings: string[],
): OutputFile[] {
  const P = (kind: FileKind, d = '', k = '') => pathOf(rule, kind, { d, kind: k })!;
  const shared: OutputFile[] = [];
  const out: OutputFile[] = [];
  const responsePath = P('response');
  const warnPath = P('warn');
  /** 공통 래퍼 타입 이름 → 코드 (래퍼 키마다 하나) */
  const responses = new Map<string, string>();
  const responseNames = [...new Set(specs.flatMap((s) => (level >= 4 && s.wrapper ? [s.wrapper.sharedName] : [])))];
  const keysOf = (ss: Spec[]) => ss.map((s) => keyOfSpec.get(s)!);
  const allQueries = specs.filter((s) => !s.isMutation);

  for (const s of specs) {
    if (!s.cacheMode || level < 4) continue;
    const plan = cachePlan(s, allQueries);
    if (typeof plan === 'string') warnings.push(`${inputCount > 1 ? `[${s.fnName}] ` : ''}${plan}`);
  }

  for (const [gi, g] of groups.entries()) {
    const d = g[0].domain;
    const tf = typeFiles[gi];
    const typesPath = P('types', d);
    // 타입 파일에서 ApiResponse · 타입 가드를 떼어 낸다
    const guardChunks: string[] = [];
    const sections = parseTypes(tf.code).map((sec) => {
      if (sec.header.startsWith(GUARD_HEADER)) {
        guardChunks.push(...sec.chunks.map((c) => c.code));
        return { ...sec, chunks: [] };
      }
      return {
        ...sec,
        chunks: sec.chunks.filter((c) => {
          if (!responseNames.includes(c.name)) return true;
          if (!responses.has(c.name)) responses.set(c.name, c.code);
          return false;
        }),
      };
    });
    let typesBody = isEmptyTypes(tf.code) ? '' : printTypes(sections);
    const typeNames = declaredTypeNames(typesBody);
    const respImport = (from: string, body: string) => importLine(body, responseNames, importSpec(rule, from, responsePath), true);
    typesBody = typesBody.trim()
      ? joinBlocks(respImport(typesPath, typesBody), typesBody)
      : `// 이 API 는 별도로 선언할 타입이 없습니다. (응답이 원시값/void, 파라미터가 원시값)\n${EMPTY_TYPES}\n`;
    const domainFiles: OutputFile[] = [{ label: baseName(typesPath), path: typesPath, code: typesBody, items: tf.items }];

    // 타입 가드 (L5)
    const guardsPath = P('guards', d);
    const guardsBody = [...new Set(guardChunks)].join('\n\n');
    const guardNames = declaredGuardNames(guardsBody);
    if (guardsBody.trim()) {
      const code = joinBlocks(importLine(guardsBody, typeNames, importSpec(rule, guardsPath, typesPath), true), `${GUARD_HEADER} (응답 구조 검증)\n${guardsBody}`);
      domainFiles.push({ label: baseName(guardsPath), path: guardsPath, code, items: tf.items });
    }

    // 요청 함수 + 엔드포인트 상수
    const apiPath = P('api', d);
    const endpointsPath = P('endpoints', d);
    const a = assembleApiSplit(g, {
      types: importSpec(rule, apiPath, typesPath),
      typeNames,
      guards: importSpec(rule, apiPath, guardsPath),
      guardNames,
      endpoints: importSpec(rule, apiPath, endpointsPath),
      warn: importSpec(rule, apiPath, warnPath),
      response: importSpec(rule, apiPath, responsePath),
      responseNames,
    });
    domainFiles.push({ label: baseName(apiPath), path: apiPath, code: a.api, items: keysOf(g) });
    if (a.endpoints) domainFiles.push({ label: baseName(endpointsPath), path: endpointsPath, code: a.endpoints, items: keysOf(g) });

    // 훅 (L1 은 컴포넌트 .tsx)
    for (const kind of ['queries', 'mutations'] as const) {
      const part = g.filter((s) => (kind === 'mutations') === s.isMutation);
      if (!part.length) continue;
      const path = level === 1 ? P('component', d, kind) : P(kind, d);
      const q = assembleQuery(part, typeNames, allQueries, {
        api: importSpec(rule, path, apiPath),
        types: importSpec(rule, path, typesPath),
        keys: (dom) => importSpec(rule, path, P('queries', dom)),
        response: importSpec(rule, path, responsePath),
        responseNames,
      });
      domainFiles.push({ label: baseName(path), path, code: q.code, items: keysOf(part) });
    }

    // 도메인 공개 API
    const indexPath = pathOf(rule, 'index', { d });
    if (indexPath) {
      const pub = domainFiles.filter((f) => f.path !== guardsPath && f.path !== endpointsPath);
      const code = `/** ${d} 도메인 공개 API — 밖에서는 이 파일로만 가져온다 */\n${pub.map((f) => `export * from '${importSpec(rule, indexPath, f.path)}';`).join('\n')}\n`;
      domainFiles.push({ label: baseName(indexPath), path: indexPath, code, items: keysOf(g) });
    }
    out.push(...domainFiles);
  }

  if (responses.size) shared.push({ label: baseName(responsePath), path: responsePath, code: `${[...responses.values()].join('\n\n')}\n`, items: keysOf(specs.filter((s) => s.wrapper)) });
  if (level >= 5 && specs.some(needsWarn)) shared.push({ label: baseName(warnPath), path: warnPath, code: WARN_SHAPE_FILE, items: keysOf(specs.filter(needsWarn)) });
  return [...shared, ...out];
}

export function generateApi(input: ApiInput, settings: ApiSettings, level: Level): GenerateResult {
  return generateApiStack([input], settings, level);
}
