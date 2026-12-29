/** queryKey 만들기 — 1단계 훅과 2 ~ 4단계 화면(L1 의 useQuery · 무효화)이 같은 키를 쓰도록 한 곳에서 */
import type { Spec } from '../model/spec.types';
import { positionalArgs } from './args';
import { words } from './naming';

/** createQueryKeys 를 가져오는 패키지 */
export const KEY_FACTORY_PACKAGE = '@lukemorales/query-key-factory';

const plainName = (fnName: string) => fnName.replace(/^(get|fetch)(?=[A-Z])/, '').replace(/^[A-Z]/, (c) => c.toLowerCase());

/**
 * createQueryKeys 의 항목 이름 — 함수명이 주소의 마지막 조각으로 끝나면 그 조각만
 * (fetchOrderReportDistribution · …/order-report/distribution → distribution), 아니면 함수명에서 fetch 를 뗀 이름.
 * 키 객체가 없는 L1 · L2 는 겹칠 때 바꿔 줄 곳이 없어 늘 함수명에서 만든다.
 */
export function keyNameOf(fnName: string, path: string, level: number): string {
  const full = plainName(fnName);
  if (level < 3) return full;
  const last = path.split('/').filter((s) => s && !/^[{:]/.test(s)).pop() ?? '';
  const tail = words(last).map((w) => w.toLowerCase());
  const mine = words(full).map((w) => w.toLowerCase());
  if (!tail.length || tail.length >= mine.length || tail.join() !== mine.slice(-tail.length).join()) return full;
  const name = words(full).slice(-tail.length).join('');
  return /^[A-Za-z]/.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : full;
}

/** 같은 도메인에서 항목 이름이 겹치면 나중 것을 함수명으로 — 쌓인 API 전체를 보고 정한다 */
export function settleKeyNames(specs: Spec[]): void {
  const used = new Set<string>();
  const mixed = new Set(specs.filter((s) => !s.isMutation && s.keyStyle === 'factory').map((s) => s.domain));
  for (const s of specs) {
    if (s.isMutation) continue;
    // createQueryKeys 를 쓰는 도메인은 {도메인}Queries 가 키 이름이라 queryOptions 모음은 {도메인}Options 로
    if (mixed.has(s.domain)) s.queriesObj = `${s.domain}Options`;
    if (s.keyStyle !== 'factory') continue;
    const id = (n: string) => `${s.domain}.${n}`;
    if (used.has(id(s.keyName))) s.keyName = plainName(s.fnName);
    if (used.has(id(s.keyName))) s.keyName = s.fnName;
    used.add(id(s.keyName));
  }
}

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
    case 'factory':
      parts = [`'${s.domain}'`, `'${s.keyName}'`, ...afterFn, ...elems];
      break;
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
  if (s.keyStyle === 'factory') return `['${s.domain}', '${s.keyName}']`;
  if (s.keyStyle === 'domainPrefix') return `['${s.domain}', '${s.fnName}']`;
  if (s.keyStyle === 'hierarchical') return `['${s.domain}', '${s.keyScope}', '${s.fnName}']`;
  return `['${s.fnName}']`;
}

/** 화면 안에서 바로 적는 queryKey (L1) — 접두 키 뒤에 보내는 값을 차례로. 접두가 1단계와 같아 무효화가 함께 걸린다 */
export const screenKey = (s: Spec, values: string[]): string => `[${[prefixKeyLit(s).slice(1, -1), ...values].join(', ')}]`;

/** createQueryKeys 항목의 queryKey 식 (인자가 없으면 함수가 아니라 값) */
export const factoryKeyRef = (s: Spec, args: string): string => `${s.keysObj}.${s.keyName}${args ? `(${args})` : ''}.queryKey`;

/** 키 객체에서 이 API 의 queryKey 를 얻는 식 (L4+) */
export const keyRef = (s: Spec, args: string): string => (s.keyStyle === 'factory' ? factoryKeyRef(s, args) : `${s.keysObj}.${s.fnName}(${args})`);

/** 그 queryKey 의 타입 (L4+) */
export const keyTypeOf = (s: Spec): string => {
  if (s.keyStyle !== 'factory') return `ReturnType<typeof ${s.keysObj}.${s.fnName}>`;
  return s.paramsArgType ? `ReturnType<typeof ${s.keysObj}.${s.keyName}>['queryKey']` : `typeof ${s.keysObj}.${s.keyName}.queryKey`;
};
