/** useMutation 쪽 코드 (레벨별 변경 훅 · 캐시 무효화) */
import { namesOf, positionalArgs, type Spec } from '@/entities/api';
import { jsdoc } from '../codeUtil';
import { apiCall, componentName } from './helpers';

export interface MutVars {
  type: string;
  fnExpr: string;
  /** 직접 전달 가능한 함수 참조 (L3 관례: mutationFn: commonApi.save) */
  direct?: string;
}

export function mutationVars(s: Spec): MutVars {
  if (s.level >= 4) {
    if (!s.paramsArgType) return { type: 'void', fnExpr: `() => ${apiCall(s, '')}` };
    return { type: s.paramsArgType, fnExpr: `(params: ${s.paramsArgType}) => ${apiCall(s, 'params')}`, direct: `${s.apiObj}.${s.fnName}` };
  }
  const args = positionalArgs(s);
  if (!args.length) return { type: 'void', fnExpr: `() => ${apiCall(s, '')}` };
  if (args.length === 1) {
    const a = args[0];
    const t = a.optional ? `${a.type} | undefined` : a.type;
    return {
      type: t,
      fnExpr: `(${a.name}: ${t}) => ${apiCall(s, a.name)}`,
      direct: s.level >= 3 ? `${s.apiObj}.${s.fnName}` : undefined,
    };
  }
  const t = `{ ${args.map((a) => `${a.name}${a.optional ? '?' : ''}: ${a.type}`).join('; ')} }`;
  return { type: t, fnExpr: `({ ${namesOf(args)} }: ${t}) => ${apiCall(s, namesOf(args))}` };
}

/** 함께 쌓인 조회 API (무효화 키를 그 API 의 queryKey 방식에 맞추기 위해) */
let stackQueries: Spec[] = [];

export const invalidateKeyLit = (s: Spec, k: string) => {
  const target = stackQueries.find((q) => q.fnName === k);
  const style = target ? target.keyStyle : s.keyStyle;
  const domain = target ? target.domain : s.domain;
  return style === 'domainPrefix' ? `['${domain}', '${k}']` : `['${k}']`;
};

export function mutation1(s: Spec): string {
  const v = mutationVars(s);
  const hasVars = v.type !== 'void';
  return [
    '// 예시 컴포넌트 — 실제로는 사용하는 컴포넌트 안으로 useMutation 부분만 옮겨 쓰세요.',
    `export function ${componentName(s)}(${hasVars ? `{ variables }: { variables: ${v.type} }` : ''}) {`,
    '  const { mutate, isPending } = useMutation({',
    `    mutationFn: ${v.fnExpr},`,
    "    onSuccess: () => alert('완료되었습니다.'),",
    '  });',
    '',
    '  return (',
    `    <button type="button" disabled={isPending} onClick={() => mutate(${hasVars ? 'variables' : ''})}>`,
    "      {isPending ? '처리 중...' : '저장'}",
    '    </button>',
    '  );',
    '}',
  ].join('\n');
}

export function mutation2(s: Spec): string {
  const v = mutationVars(s);
  return [
    jsdoc([s.desc || null]).trimEnd(),
    `export const ${s.hookName} = () =>`,
    '  useMutation({',
    `    mutationFn: ${v.fnExpr},`,
    '  });',
  ]
    .filter(Boolean)
    .join('\n');
}

export function mutation3(s: Spec): string {
  const v = mutationVars(s);
  const R = s.respExpr;
  const optType = `options?: {\n  onSuccess?: (data: ${R}) => void;\n  onError?: (error: Error) => void;\n}`;
  const fn = v.direct ?? v.fnExpr;
  if (!s.invalidate.length) {
    return [
      s.desc ? `// ${s.desc}` : '',
      `export const ${s.hookName} = (${optType}) =>`,
      `  useMutation<${R}, Error, ${v.type}>({`,
      `    mutationFn: ${fn},`,
      '    ...options,',
      '  });',
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    s.desc ? `// ${s.desc}` : '',
    `export const ${s.hookName} = (${optType}) => {`,
    '  const queryClient = useQueryClient();',
    `  return useMutation<${R}, Error, ${v.type}>({`,
    `    mutationFn: ${fn},`,
    '    ...options,',
    '    onSuccess: (data) => {',
    '      // 변경된 데이터를 보여주는 조회 캐시 무효화 → 자동 재요청',
    ...s.invalidate.map((k) => `      queryClient.invalidateQueries({ queryKey: ${invalidateKeyLit(s, k)} });`),
    '      options?.onSuccess?.(data);',
    '    },',
    '  });',
    '};',
  ]
    .filter(Boolean)
    .join('\n');
}

export function mutation45(s: Spec): string {
  const v = mutationVars(s);
  const R = s.respExpr;
  const L5 = s.level >= 5;
  const keys = s.invalidate.length
    ? s.invalidate.map((k) => invalidateKeyLit(s, k))
    : s.keyStyle === 'domainPrefix'
      ? [`['${s.domain}']`]
      : [];
  const hook = L5 ? 'onSettled' : 'onSuccess';
  const invalidateBlock = keys.length
    ? [
        `    ${hook}: async (...args) => {`,
        L5
          ? '      // 성공/실패와 관계없이 서버 상태와 다시 맞춘다'
          : '      // 변경된 데이터를 보여주는 조회 캐시 무효화 → 자동 재요청',
        '      await Promise.all([',
        ...keys.map((k) => `        queryClient.invalidateQueries({ queryKey: ${k} }),`),
        '      ]);',
        `      await options?.${hook}?.(...args);`,
        '    },',
      ]
    : [`    // TODO: 성공 후 갱신할 조회가 있으면 ${hook} 에서 queryClient.invalidateQueries 호출`];

  return [
    jsdoc([
      s.desc || null,
      L5 ? `진행 중 여부를 다른 컴포넌트에서: useIsMutating({ mutationKey: ['${s.domain}', '${s.fnName}'] })` : null,
      L5 ? `@example const { mutate, isPending } = ${s.hookName}({ onSuccess: () => toast('저장됨') });` : null,
    ]).trimEnd(),
    `export const ${s.hookName} = (`,
    `  options?: Omit<UseMutationOptions<${R}, Error, ${v.type}>, 'mutationFn'${L5 ? " | 'mutationKey'" : ''}>,`,
    ') => {',
    ...(keys.length ? ['  const queryClient = useQueryClient();'] : []),
    '  return useMutation({',
    ...(L5 ? [`    mutationKey: ['${s.domain}', '${s.fnName}'],`] : []),
    `    mutationFn: ${v.fnExpr},`,
    '    ...options,',
    ...invalidateBlock,
    '  });',
    '};',
  ]
    .filter(Boolean)
    .join('\n');
}

/** 변경 훅들을 만든다. allQueries = 함께 쌓인 조회 API (무효화 키 방식을 맞추는 데 사용) */
export function generateMutations(specs: Spec[], level: number, allQueries: Spec[]): string {
  stackQueries = allQueries;
  try {
    return specs.map((m) => [mutation1, mutation2, mutation3, mutation45, mutation45][level - 1](m)).join('\n\n');
  } finally {
    stackQueries = [];
  }
}
