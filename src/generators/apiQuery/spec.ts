import type { Level } from '../../framework/types';
import type { Shape } from './inferType';
import { infer, parseExample } from './inferType';
import type { ApiInput, ApiSettings, ParamRow } from './model';
import { schemaShape } from './model';
import { camelCase, isIdent, pascalCase, toHookName } from './naming';
import { parseUrl, toRelativePath } from './parseUrl';
import type { TypeModel } from './printType';
import { buildModel } from './printType';

export type BodyMode = 'none' | 'rows' | 'exampleFields' | 'exampleWhole';

/** 입력값 → 코드 생성에 필요한 정규화된 명세 */
export interface Spec {
  level: Level;
  settings: ApiSettings;
  method: ApiInput['method'];
  isMutation: boolean;
  domain: string;
  apiObj: string;
  keysObj: string;
  queriesObj: string;
  fnName: string;
  hookName: string;
  desc: string;
  /** 원본 경로 (예: /api/v1/products/{productId}/reviews) */
  rawPath: string;
  /** origin 포함 원본 경로 (L1 fetch 용) */
  fullPath: string;
  /** ky 상대 경로 (예: products/{productId}/reviews) */
  relPath: string;
  pathParams: ParamRow[];
  queryParams: ParamRow[];
  bodyRows: ParamRow[];
  /** 위치 인자 순서 (path+query, 필수 먼저) */
  posArgs: ParamRow[];
  bodyMode: BodyMode;
  bodyTypeName: string;
  bodyModel?: TypeModel;
  paramsTypeName: string;
  /** L4+ 단일 인자 타입 (없으면 '') */
  paramsArgType: string;
  respKind: 'json' | 'text' | 'void';
  /** 응답(래퍼 해제 후) 타입식 */
  respExpr: string;
  respModel?: TypeModel;
  /** 래퍼 정보 */
  wrapper?: { key: string; fields: { key: string; shape: Shape }[]; concreteName: string };
  typesImport: string;
  enabledBy: string;
  invalidate: string[];
  keyStyle: ApiInput['keyStyle'];
  staleTime: string;
  refetchOnWindowFocus: ApiInput['refetchOnWindowFocus'];
  warnings: string[];
}

const cleanRows = (rows: ParamRow[]) =>
  rows.filter((r) => r.name.trim()).map((r) => ({ ...r, name: r.name.trim() }));

/**
 * @param taken 이미 다른 API 가 다른 모양으로 쓰고 있는 타입 이름 (쌓기 시 충돌 회피)
 */
export function buildSpec(input: ApiInput, settings: ApiSettings, level: Level, taken: string[] = []): Spec {
  const warnings: string[] = [];
  const parsed = parseUrl(input.url);
  const isMutation = input.method !== 'GET' && input.purpose === 'mutation';
  const fnName = camelCase(input.fnName) || 'callApi';
  const domain = camelCase(input.domain) || 'common';
  const P = pascalCase(fnName);

  const rows = cleanRows(input.params);
  for (const r of rows) if (!isIdent(r.name)) warnings.push(`파라미터 이름 "${r.name}" 은(는) 식별자로 쓸 수 없습니다.`);
  const pathParams = rows.filter((r) => r.in === 'path').map((r) => ({ ...r, required: true }));
  const queryParams = rows.filter((r) => r.in === 'query');
  const bodyRows = rows.filter((r) => r.in === 'body');

  for (const pp of parsed.pathParams)
    if (!pathParams.some((r) => r.name === pp)) warnings.push(`URL 의 경로 파라미터 {${pp}} 가 파라미터 목록에 없습니다.`);
  for (const r of pathParams)
    if (!parsed.pathParams.includes(r.name)) warnings.push(`경로 파라미터 "${r.name}" 이(가) URL 에 {${r.name}} 로 없습니다.`);

  const posArgs = [...pathParams, ...queryParams].sort((a, b) => Number(b.required) - Number(a.required));

  // ── 요청 Body
  // 쌓기에서 다른 API 가 이미 다른 모양으로 쓰는 이름이면 번호를 붙인다
  const uniqName = (n: string) => {
    let c = n;
    for (let i = 2; taken.includes(c); i++) c = `${n}${i}`;
    return c;
  };
  const bodyTypeName = uniqName(`${P}Request`);
  const paramsTypeName = uniqName(`${P}Params`);
  let bodyMode: BodyMode = 'none';
  let bodyModel: TypeModel | undefined;
  if (input.method !== 'GET' && input.bodyExample.trim()) {
    const pr = parseExample(input.bodyExample);
    if (pr.ok) {
      const shape = schemaShape(input.schema?.body, input.bodyExample) ?? infer(pr.value);
      const isObj = shape.kind === 'object';
      // 객체가 아니면(배열 등) 요소 타입을 XxxRequestItem 으로 두고 XxxRequest 는 별칭으로 출력
      bodyModel = buildModel(shape, isObj ? bodyTypeName : `${bodyTypeName}Item`, {
        dedupe: level >= 3,
        reserved: [paramsTypeName, ...(isObj ? [] : [bodyTypeName]), ...taken],
      });
      bodyMode = isObj ? 'exampleFields' : 'exampleWhole';
      if (bodyRows.length) warnings.push('Body 예시가 있어 body 위치 파라미터 행은 무시합니다.');
    } else warnings.push(`Body 예시 JSON 파싱 실패: ${pr.error}`);
  }
  if (bodyMode === 'none' && bodyRows.length) {
    if (input.method === 'GET') warnings.push('GET 요청에는 body 를 보낼 수 없습니다. body 파라미터를 query 로 바꾸세요.');
    else bodyMode = 'rows';
  }

  // ── 응답
  const typeName = pascalCase(input.typeName) || pascalCase(fnName.replace(/^(get|fetch)(?=[A-Z])/, '')) || `${P}Response`;
  let respKind: Spec['respKind'] = 'json';
  let respExpr = 'unknown';
  let respModel: TypeModel | undefined;
  let wrapper: Spec['wrapper'];
  const ex = input.responseExample.trim();
  const reserved = [paramsTypeName, bodyTypeName, ...(bodyModel?.decls.map((d) => d.name) ?? []), 'ApiResponse', ...taken];

  if (input.responseKind === 'void' || (input.responseKind === 'auto' && !ex && isMutation)) {
    respKind = 'void';
    respExpr = 'void';
    if (!isMutation) {
      // React Query 는 조회 결과가 undefined 이면 오류로 처리한다 → null 을 돌려준다
      respExpr = 'null';
      warnings.push('조회용(useQuery)인데 응답이 없음(void)으로 되어 있어 data 가 null 이 됩니다. 응답이 없는 API 라면 변경용(useMutation)이 맞는지 확인하세요.');
    }
  } else if (input.responseKind === 'text') {
    respKind = 'text';
    respExpr = 'string';
  } else if (ex) {
    const pr = parseExample(ex);
    if (!pr.ok) {
      if (input.responseKind === 'json') warnings.push(`응답 예시 JSON 파싱 실패: ${pr.error}`);
      respKind = input.responseKind === 'json' ? 'json' : 'text';
      respExpr = respKind === 'text' ? 'string' : 'unknown';
    } else if (typeof pr.value === 'string' && input.responseKind === 'auto') {
      respKind = 'text';
      respExpr = 'string';
    } else {
      let value = pr.value;
      // Swagger 스키마가 있으면 예시 추론 대신 그 구조를 쓴다
      let shape: Shape | undefined = schemaShape(input.schema?.response, ex);
      const key = input.unwrapKey.trim();
      if (key && shape) {
        const inner = shape.kind === 'object' ? shape.fields.find((f) => f.key === key) : undefined;
        if (shape.kind === 'object' && inner) {
          wrapper = {
            key,
            fields: shape.fields.filter((f) => f.key !== key).map((f) => ({ key: f.key, shape: f.shape })),
            concreteName: `${typeName}Response`,
          };
          reserved.push(wrapper.concreteName);
          shape = inner.shape;
        } else warnings.push(`응답 스키마 최상위에 "${key}" 키가 없어 래퍼 해제를 건너뜁니다.`);
      } else if (key) {
        if (value && typeof value === 'object' && !Array.isArray(value) && key in (value as object)) {
          const obj = value as Record<string, unknown>;
          wrapper = {
            key,
            fields: Object.entries(obj).filter(([k]) => k !== key).map(([k, v]) => ({ key: k, shape: infer(v) })),
            concreteName: `${typeName}Response`,
          };
          reserved.push(wrapper.concreteName);
          value = obj[key];
        } else warnings.push(`응답 예시 최상위에 "${key}" 키가 없어 래퍼 해제를 건너뜁니다.`);
      }
      respModel = buildModel(shape ?? infer(value), typeName, { dedupe: level >= 3, reserved });
      respExpr = respModel.rootExpr;
    }
  } else if (input.responseKind === 'auto' || input.responseKind === 'json') {
    warnings.push('응답 Example Value 가 비어 있어 응답 타입이 unknown 으로 생성됩니다.');
  }

  // ── L4+ 단일 인자 타입
  const hasPQ = pathParams.length + queryParams.length > 0;
  let paramsArgType = '';
  if (bodyMode === 'exampleFields' && !hasPQ) paramsArgType = bodyTypeName;
  else if (hasPQ || bodyMode !== 'none') paramsArgType = paramsTypeName;

  const typesImport = settings.typesImportPath.replace(/\{domain\}/g, domain);

  if (!isMutation && input.keyStyle === 'static' && (posArgs.length || bodyMode !== 'none'))
    warnings.push('queryKey 가 static 인데 파라미터가 있습니다. 파라미터가 바뀌어도 같은 캐시를 쓰게 되어 잘못된 데이터가 보일 수 있습니다.');
  if (!input.url.trim()) warnings.push('API 주소가 비어 있습니다.');

  return {
    level,
    settings,
    method: input.method,
    isMutation,
    domain,
    apiObj: `${domain}Api`,
    keysObj: `${domain}Keys`,
    queriesObj: `${domain}Queries`,
    fnName,
    hookName: camelCase(input.hookName) || toHookName(fnName, isMutation),
    desc: input.description.trim(),
    rawPath: parsed.path,
    fullPath: parsed.fullPath || parsed.path,
    relPath: toRelativePath(parsed.path, settings.stripPrefix),
    pathParams,
    queryParams,
    bodyRows,
    posArgs,
    bodyMode,
    bodyTypeName,
    bodyModel,
    paramsTypeName,
    paramsArgType,
    respKind,
    respExpr,
    respModel,
    wrapper,
    typesImport,
    enabledBy: camelCase(input.enabledBy),
    invalidate: input.invalidateKeys.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean),
    keyStyle: input.keyStyle,
    staleTime: input.staleTime.trim(),
    refetchOnWindowFocus: input.refetchOnWindowFocus,
    warnings,
  };
}

/** 응답을 받을 때 쓸 타입식 (래퍼 포함) */
export const wireRespExpr = (s: Spec): string => {
  if (!s.wrapper) return s.respExpr;
  return s.level >= 4 ? `ApiResponse<${s.respExpr}>` : s.wrapper.concreteName;
};

export interface Arg {
  name: string;
  type: string;
  optional: boolean;
  desc?: string;
  /** enabled 판단에 쓸 원시 타입 (body 객체는 undefined) */
  prim?: ParamRow['type'];
}

/**
 * 위치 인자 목록 (L1~L3). 필수 인자가 먼저 오도록 정렬한다.
 * extra 는 필수 인자 뒤, 선택 인자 앞에 끼워 넣는다 (예: enabled 조건용 userId).
 */
export const positionalArgs = (s: Spec, extra: Arg[] = []): Arg[] => {
  const list: Arg[] = s.posArgs.map((r) => ({ name: r.name, type: r.type, optional: !r.required, desc: r.desc, prim: r.type }));
  if (s.bodyMode === 'rows')
    list.push(...s.bodyRows.map((r) => ({ name: r.name, type: r.type, optional: !r.required, desc: r.desc, prim: r.type })));
  else if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole')
    list.push({ name: 'body', type: s.bodyTypeName, optional: false, desc: '요청 본문' });
  const req = list.filter((a) => !a.optional);
  const opt = list.filter((a) => a.optional);
  return [...req, ...extra, ...opt];
};

/** L4+ 단일 인자 목록 */
export const objectArgs = (s: Spec, extra: Arg[] = []): Arg[] => [
  ...(s.paramsArgType ? [{ name: 'params', type: s.paramsArgType, optional: false }] : []),
  ...extra,
];

export const argsFor = (s: Spec, extra: Arg[] = []) => (s.level >= 4 ? objectArgs(s, extra) : positionalArgs(s, extra));

export const sigOf = (args: Arg[]) => args.map((a) => `${a.name}${a.optional ? '?' : ''}: ${a.type}`).join(', ');
export const namesOf = (args: Arg[]) => args.map((a) => a.name).join(', ');

/** enabled 조건에 쓸 필수 원시 파라미터 */
export const requiredPrimRows = (s: Spec): ParamRow[] =>
  [...s.posArgs, ...(s.bodyMode === 'rows' ? s.bodyRows : [])].filter((r) => r.required && r.type !== 'boolean');
