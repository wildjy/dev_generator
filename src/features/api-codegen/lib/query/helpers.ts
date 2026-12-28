/** 조회 · 변경 훅 생성에 함께 쓰는 헬퍼 (queryKey · enabled · 옵션 줄) */
import { type Arg, namesOf, pascalCase, positionalArgs, queryOptionList, requiredPrimRows, type Spec } from '@/entities/api';

export const apiCall = (s: Spec, args: string) => (s.level <= 2 ? `${s.fnName}(${args})` : `${s.apiObj}.${s.fnName}(${args})`);

/** queryKey 요소 (함수명 뒤에 붙는 부분) */
export function keyElems(s: Spec): string[] {
  if (s.level >= 4) return s.paramsArgType ? ['params'] : [];
  return positionalArgs(s).map((a) => a.name);
}

/**
 * queryKey 배열 리터럴.
 * rootSpread: 도메인 루트 상수 펼치기 (L4+ key factory), afterFn: 함수명 바로 뒤에 붙일 요소 (예: 'infinite')
 */
export function keyArray(s: Spec, elems = keyElems(s), rootSpread?: string, afterFn: string[] = []): string {
  const head = [`'${s.fnName}'`, ...afterFn];
  let parts: string[];
  switch (s.keyStyle) {
    case 'domainPrefix':
      parts = [rootSpread ?? `'${s.domain}'`, ...head, ...elems];
      break;
    case 'hierarchical':
      parts = [rootSpread ?? `'${s.domain}'`, `'${s.keyScope}'`, ...head, ...elems];
      break;
    case 'paramsObject':
      parts = elems.length ? [...head, s.level >= 4 ? elems[0] : `{ ${elems.join(', ')} }`] : head;
      break;
    case 'static':
      parts = head;
      break;
    default:
      parts = [...head, ...elems];
  }
  return `[${parts.join(', ')}]`;
}

/** 도메인 루트를 쓰는 키 방식 (도메인 단위 · 범위 단위 무효화) */
export const usesRoot = (s: Spec) => s.keyStyle === 'domainPrefix' || s.keyStyle === 'hierarchical';

/** 이 API 의 캐시 전체를 가리키는 접두 키 (파라미터 없이) — 무효화용 */
export function prefixKeyLit(s: Spec): string {
  if (s.keyStyle === 'domainPrefix') return `['${s.domain}', '${s.fnName}']`;
  if (s.keyStyle === 'hierarchical') return `['${s.domain}', '${s.keyScope}', '${s.fnName}']`;
  return `['${s.fnName}']`;
}

/** enabled 조건식 (exclude: 빼고 볼 파라미터 — 무한 스크롤의 페이지 파라미터) */
export function enabledExpr(s: Spec, withEnabledBy: boolean, exclude?: string): string {
  const prefix = s.level >= 4 ? 'params.' : '';
  const parts = requiredPrimRows(s).filter((r) => r.name !== exclude).map((r) =>
    r.type === 'number' ? `${prefix}${r.name} != null`
    : r.type.endsWith('[]') ? `${prefix}${r.name}.length > 0`
    : `!!${prefix}${r.name}`,
  );
  if (withEnabledBy && s.enabledBy) parts.push(`!!${s.enabledBy}`);
  return parts.join(' && ');
}

/** 고른 조회 옵션 줄 (staleTime · gcTime · refetchOnWindowFocus · refetchInterval · retry) — 이유(queryNote)가 있으면 맨 위 주석으로 */
export const optionLines = (s: Spec, withComments: boolean): string[] => [
  ...(withComments ? s.queryNote.map((x) => `// ${x}`) : []),
  ...queryOptionList(s).map((o) => `${o.code},${withComments && o.note ? ` // ${o.note}` : ''}`),
];

/** 파라미터가 바뀌는 동안 이전 데이터 유지 — L5 는 자동, L2~L4 와 무한 스크롤은 켰을 때만. hasArgs: 바뀔 파라미터가 있는지 */
export const keepLines = (s: Spec, hasArgs: boolean, auto = s.level >= 5): string[] =>
  hasArgs && (s.keepPrevious === 'on' || (auto && s.keepPrevious !== 'off')) ? ['placeholderData: keepPreviousData, // 파라미터가 바뀌는 동안 이전 데이터 유지 (깜빡임 방지)'] : [];

export const componentName = (s: Spec) => `${pascalCase(s.hookName.replace(/^use/, '').replace(/Mutation$/, ''))}Example`;

export const propsSig = (args: Arg[]) =>
  args.length ? `{ ${namesOf(args)} }: { ${args.map((a) => `${a.name}${a.optional ? '?' : ''}: ${a.type}`).join('; ')} }` : '';

export const lines = (pad: string, ls: string[]) => ls.map((l) => pad + l);
