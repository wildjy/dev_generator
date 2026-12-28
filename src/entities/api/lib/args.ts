import type { ParamRow } from '../model/types';
import type { Arg, Spec } from '../model/spec.types';

/** 응답을 받을 때 쓸 타입식 (래퍼 포함) */
export const wireRespExpr = (s: Spec): string => {
  if (!s.wrapper) return s.respExpr;
  return s.level >= 4 ? `${s.wrapper.sharedName}<${s.respExpr}>` : s.wrapper.concreteName;
};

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
