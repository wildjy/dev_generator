import type { Level } from '@/shared/lib/generator';
import { infer, parseExample } from '../lib/inferType';
import type { Field, Shape } from './shape';
import type { BodyMode, Spec } from './spec.types';
import type { ApiInput, ApiSettings, ParamRow } from './types';
import { schemaShape, usesFormData } from '../lib/params';
import { camelCase, isIdent, pascalCase, toHookName } from '../lib/naming';
import { parseUrl, toRelativePath } from '../lib/parseUrl';
import { fitPurpose } from '../lib/purpose';
import { buildModel, type TypeModel } from '../lib/printType';
import { buildInfinite, keyScopeOf } from '../lib/infinite';
import { keyNameOf } from '../lib/queryKey';

/** 본문(JSON) 필드 → 파라미터 줄 — 단순 값 · 단순 값 배열만 */
function bodyRow(f: Field): ParamRow | undefined {
  const bare = f.shape.kind === 'union' ? f.shape.options.filter((o) => o.kind !== 'null') : [f.shape];
  const one = bare.length === 1 ? bare[0] : undefined;
  const prim = one?.kind === 'array' ? one.item : one;
  if (prim?.kind !== 'prim' || (one?.kind === 'array' && prim.t === 'boolean')) return undefined;
  return { id: `body-${f.key}`, name: f.key, type: one?.kind === 'array' ? (prim.t === 'number' ? 'number[]' : 'string[]') : prim.t, in: 'body', required: !f.optional, desc: f.desc ?? '', ...(prim.enum?.length ? { enum: prim.enum.filter((v): v is string | number => typeof v !== 'boolean') } : {}), ...(prim.rules ? { rules: prim.rules } : {}) };
}

const cleanRows = (rows: ParamRow[]) =>
  rows.filter((r) => r.name.trim()).map((r) => ({ ...r, name: r.name.trim() }));

/**
 * @param taken 이미 다른 API 가 다른 모양으로 쓰고 있는 타입 이름 (쌓기 시 충돌 회피)
 */
export function buildSpec(input: ApiInput, settings: ApiSettings, level: Level, taken: string[] = [], sharedWrapper = 'ApiResponse'): Spec {
  const warnings: string[] = [];
  const parsed = parseUrl(input.url);
  const isMutation = fitPurpose(input.method, input.purpose) === 'mutation';
  const fnName = camelCase(input.fnName) || 'callApi';
  const domain = camelCase(input.domain) || 'common';
  const P = pascalCase(fnName);

  const rows = cleanRows(input.params);
  const sameAsParam = rows.find((r) => r.name === camelCase(input.enabledBy));
  if (sameAsParam)
    warnings.push(
      sameAsParam.required
        ? `enabled 조건 "${sameAsParam.name}" 은(는) 파라미터 이름과 같아 무시했습니다 — 필수 파라미터라 이미 값이 있을 때만 요청합니다.`
        : `enabled 조건 "${sameAsParam.name}" 은(는) 파라미터 이름과 같아 무시했습니다 — 이 값이 있을 때만 요청하려면 파라미터를 필수로 바꾸세요.`,
    );
  for (const r of rows) if (!isIdent(r.name)) warnings.push(`파라미터 이름 "${r.name}" 은(는) 식별자로 쓸 수 없습니다.`);
  let pathParams = rows.filter((r) => r.in === 'path').map((r) => ({ ...r, required: true }));
  const queryParams = rows.filter((r) => r.in === 'query');
  const bodyRows = rows.filter((r) => r.in === 'body');

  for (const pp of parsed.pathParams)
    if (!pathParams.some((r) => r.name === pp)) warnings.push(`URL 의 경로 파라미터 {${pp}} 가 파라미터 목록에 없습니다.`);
  for (const r of pathParams)
    if (!parsed.pathParams.includes(r.name)) warnings.push(`경로 파라미터 "${r.name}" 이(가) URL 에 {${r.name}} 로 없습니다.`);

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
  let bodyClash: string[] | undefined;
  /** 본문 예시 객체의 필드 이름 (경로 파라미터 이름 바꾸기에 씀) */
  let bodyKeys: string[] = [];
  let bodyFields: Spec['bodyFields'];
  let bodyModel: TypeModel | undefined;
  const multipart = usesFormData(input);
  if (multipart && input.bodyExample.trim()) warnings.push('파일(File) 파라미터가 있어 FormData 로 보냅니다 — Body 예시(JSON)는 쓰지 않으니 함께 보낼 값은 body 위치 파라미터 행으로 넣으세요.');
  if (multipart && level >= 2) warnings.push('파일 업로드 — ky 의 기본 제한 시간은 10초입니다. 큰 파일을 올리면 apiClient 의 timeout 을 늘리세요. 공통 헤더에 Content-Type 을 고정해 두었다면 이 요청에서는 빼야 합니다.');
  if (!multipart && input.method !== 'GET' && input.bodyExample.trim()) {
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
      bodyKeys = shape.kind === 'object' ? shape.fields.map((f) => f.key) : [];
      if (shape.kind === 'object') bodyFields = shape.fields.map((f) => ({ name: f.key, row: bodyRow(f) }));
      // 본문 필드가 쿼리 파라미터와 이름이 같으면 펼치지 않고 body 키로 따로 (쿼리 이름은 서버로 가는 키라 바꿀 수 없다).
      // 경로 파라미터와 같으면 아래에서 경로 쪽 이름을 바꾼다
      const qn = new Set(queryParams.map((r) => r.name));
      const clash = bodyKeys.filter((k) => qn.has(k));
      if (clash.length) {
        bodyMode = 'exampleWhole';
        bodyClash = clash;
        warnings.push(`본문 필드 ${clash.join(', ')} 이(가) 쿼리 파라미터와 이름이 같아, 파라미터 객체(L4 · L5)에서는 본문을 body 키로 따로 넘깁니다.`);
      }
    } else warnings.push(`Body 예시 JSON 파싱 실패: ${pr.error}`);
  }
  if (bodyMode === 'none' && bodyRows.length) {
    if (input.method === 'GET') warnings.push('GET 요청에는 body 를 보낼 수 없습니다. body 파라미터를 query 로 바꾸세요.');
    else bodyMode = 'rows';
    const same = bodyRows.filter((b) => queryParams.some((r) => r.name === b.name));
    if (same.length) warnings.push(`body 행 ${same.map((r) => r.name).join(', ')} 이(가) 쿼리 파라미터와 이름이 같습니다 — 이름을 바꾸거나 Body 예시로 넣으세요.`);
  }

  // ── 경로 파라미터와 본문 필드 이름이 같으면 (PUT /categories/{categoryCode} + 본문 categoryCode) 경로 쪽 이름을 바꾼다.
  // 경로 이름은 서버로 가지 않으므로(주소 자리 표시 · 인자 이름뿐) 바꿔도 요청은 같다. current + 이름 → 겹치면 path + 이름 → 번호
  const spread = bodyMode === 'exampleFields' ? bodyKeys : bodyMode === 'rows' ? bodyRows.map((r) => r.name) : [];
  const pathRenamed: Record<string, string> = {};
  if (spread.length) {
    const used = new Set([...pathParams, ...queryParams].map((r) => r.name).concat(spread));
    for (const r of pathParams) {
      if (!spread.includes(r.name)) continue;
      const base = pascalCase(r.name);
      let next = `current${base}`;
      if (used.has(next)) next = `path${base}`;
      for (let i = 2; used.has(next); i++) next = `path${base}${i}`;
      used.add(next);
      pathRenamed[r.name] = next;
    }
    const names = Object.entries(pathRenamed);
    if (names.length) {
      pathParams = pathParams.map((r) => (pathRenamed[r.name] ? { ...r, name: pathRenamed[r.name] } : r));
      warnings.push(`경로 파라미터 ${names.map(([a, b]) => `${a} → ${b}`).join(', ')} — 본문 필드와 이름이 같아 경로 쪽 인자 이름을 바꿨습니다 (요청 주소는 같음).`);
    }
  }
  const hasRename = Object.keys(pathRenamed).length > 0;
  /** 주소 자리 표시도 바꾼 이름으로 ({x} · :x 모두) */
  const renamePath = (p: string) => (hasRename ? p.replace(/\{([A-Za-z_$][\w$]*)\}|:([A-Za-z_$][\w$]*)/g, (m, a, b) => (pathRenamed[a ?? b] ? `{${pathRenamed[a ?? b]}}` : m)) : p);

  // ── 응답
  const typeName = pascalCase(input.typeName) || pascalCase(fnName.replace(/^(get|fetch)(?=[A-Z])/, '')) || `${P}Response`;
  let respKind: Spec['respKind'] = 'json';
  let respExpr = 'unknown';
  let respModel: TypeModel | undefined;
  let wrapper: Spec['wrapper'];
  const ex = input.responseExample.trim();
  const reserved = [paramsTypeName, bodyTypeName, ...(bodyModel?.decls.map((d) => d.name) ?? []), 'ApiResponse', sharedWrapper, ...taken];

  if (input.responseKind === 'blob') {
    // 파일 · 이미지 — 본문 구조가 없고 Blob 으로 받는다 (화면은 이미지면 <img>, 아니면 내려받기 링크)
    respKind = 'blob';
    respExpr = 'Blob';
  } else if (input.responseKind === 'void' || (input.responseKind === 'auto' && !ex && isMutation)) {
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
            sharedName: sharedWrapper,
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
            sharedName: sharedWrapper,
          };
          reserved.push(wrapper.concreteName);
          value = obj[key];
        } else warnings.push(`응답 예시 최상위에 "${key}" 키가 없어 래퍼 해제를 건너뜁니다.`);
      }
      respModel = buildModel(shape ?? infer(value), typeName, { dedupe: level >= 3, reserved });
      respExpr = respModel.rootExpr;
    }
  } else if (input.responseKind === 'auto' || input.responseKind === 'json') {
    warnings.push('응답 Example Value 가 비어 있어 응답 타입이 unknown 으로 생성됩니다 — ⑥ "예시 모양 넣기" 에서 Swagger 스키마나 기본 틀을 고를 수 있습니다.');
  }

  // ── 무한 스크롤 (커서 파라미터는 선택으로 바뀔 수 있어 위치 인자보다 먼저)
  const infinite = buildInfinite(
    { mode: input.infinite, param: input.infiniteParam, start: input.infiniteStart, next: input.infiniteNext },
    queryParams,
    respModel?.root,
    { isGet: input.method === 'GET', isMutation, json: respKind === 'json' && !!respModel },
    warnings,
  );
  if (infinite && level === 1) warnings.push('무한 스크롤 훅은 L2 이상에서 만듭니다.');
  const posArgs = [...pathParams, ...queryParams].sort((a, b) => Number(b.required) - Number(a.required));

  // ── 변경 후 캐시 직접 갱신
  const cacheMode = isMutation ? input.cacheMode || '' : '';
  const cacheTarget = camelCase(input.cacheTarget || '');
  if (cacheMode && !cacheTarget) warnings.push('캐시 직접 갱신: 갱신할 조회 함수명(예: fetchProduct)을 적으세요.');
  else if (cacheMode && level < 4) warnings.push('캐시 직접 갱신(setQueryData · 낙관적 업데이트)은 L4 이상에서 만듭니다.');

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
    keysObj: `${domain}${!isMutation && input.keyStyle === 'factory' ? 'Queries' : 'Keys'}`,
    queriesObj: `${domain}${!isMutation && input.keyStyle === 'factory' ? 'Options' : 'Queries'}`,
    fnName,
    hookName: camelCase(input.hookName) || toHookName(fnName, isMutation),
    desc: input.description.trim(),
    rawPath: renamePath(parsed.path),
    fullPath: renamePath(parsed.fullPath || parsed.path),
    relPath: renamePath(toRelativePath(parsed.path, settings.stripPrefix)),
    pathRenamed: hasRename ? pathRenamed : undefined,
    pathParams,
    queryParams,
    bodyRows,
    posArgs,
    bodyMode,
    bodyFields: bodyMode === 'exampleFields' ? bodyFields : undefined,
    multipart,
    bodyClash,
    bodyTypeName,
    bodyModel,
    paramsTypeName,
    paramsArgType,
    respKind,
    respExpr,
    respModel,
    wrapper,
    typesImport,
    // 파라미터와 같은 이름이면 인자를 두 번 받게 되므로 뺀다 (필수 파라미터는 이미 값이 있을 때만 요청)
    enabledBy: sameAsParam ? '' : camelCase(input.enabledBy),
    enabledByType: input.enabledByType ?? 'string',
    invalidate: input.invalidateKeys.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean),
    keyStyle: input.keyStyle,
    keyName: keyNameOf(fnName, parsed.path, level),
    keyScope: keyScopeOf(pathParams.length, respModel?.root, !!infinite),
    infinite: level >= 2 ? infinite : undefined,
    cacheMode: cacheMode && cacheTarget ? cacheMode : '',
    cacheTarget,
    errorType: settings.errorType?.trim() || 'Error',
    errorImport: settings.errorImport?.trim() || '',
    staleTime: input.staleTime.trim(),
    refetchOnWindowFocus: input.refetchOnWindowFocus,
    gcTime: input.gcTime?.trim() ?? '',
    refetchInterval: input.refetchInterval?.trim() ?? '',
    retry: input.retry?.trim() ?? '',
    keepPrevious: input.keepPrevious ?? '',
    queryNote: (input.queryNote ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
    warnings,
  };
}
