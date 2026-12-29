/** 조회 · 변경 훅 생성에 함께 쓰는 헬퍼 (queryKey · enabled · 옵션 줄) */
import { type Arg, namesOf, pascalCase, positionalArgs, queryOptionList, requiredPrimRows, type Spec } from '@/entities/api';

export const apiCall = (s: Spec, args: string) => (s.level <= 2 ? `${s.fnName}(${args})` : `${s.apiObj}.${s.fnName}(${args})`);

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
