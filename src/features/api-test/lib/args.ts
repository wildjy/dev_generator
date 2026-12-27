/** 입력값 → 레벨별 함수 · 훅 인자 */
import { argsFor, positionalArgs, type Spec } from '@/entities/api';

export function paramsObj(s: Spec, v: Record<string, unknown>) {
  if (!s.paramsArgType) return undefined;
  const pq = [...s.pathParams, ...s.queryParams];
  const pick = (names: string[]) => Object.fromEntries(names.filter((n) => v[n] !== undefined).map((n) => [n, v[n]]));
  if (!pq.length) {
    if (s.bodyMode === 'exampleWhole') return { body: v.body };
    if (s.bodyMode === 'rows') return pick(s.bodyRows.map((r) => r.name));
    return v.body;
  }
  const o: Record<string, unknown> = pick(pq.map((r) => r.name));
  if (s.bodyMode === 'rows') Object.assign(o, pick(s.bodyRows.map((r) => r.name)));
  else if (s.bodyMode === 'exampleFields') Object.assign(o, v.body as object);
  else if (s.bodyMode === 'exampleWhole') o.body = v.body;
  return o;
}

export const enabledExtra = (s: Spec) => (s.enabledBy ? [{ name: s.enabledBy, type: 'string', optional: false }] : []);

export function queryHookArgs(s: Spec, level: number, v: Record<string, unknown>): unknown[] {
  if (level === 1) return [Object.fromEntries(positionalArgs(s, enabledExtra(s)).map((a) => [a.name, v[a.name]]))];
  const list = level >= 4 ? argsFor(s, enabledExtra(s)) : positionalArgs(s, enabledExtra(s));
  return list.map((a) => (a.name === 'params' ? paramsObj(s, v) : v[a.name]));
}

export function mutationVars(s: Spec, level: number, v: Record<string, unknown>): unknown {
  if (level >= 4) return paramsObj(s, v);
  const args = positionalArgs(s);
  if (!args.length) return undefined;
  if (args.length === 1) return v[args[0].name];
  return Object.fromEntries(args.map((a) => [a.name, v[a.name]]));
}

export const entryName = (s: Spec, level: number) =>
  level === 1 ? `${s.hookName.replace(/^use/, '').replace(/Mutation$/, '')}Example` : s.hookName;

const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', pdf: 'application/pdf', csv: 'text/csv', txt: 'text/plain', zip: 'application/zip', mp4: 'video/mp4', mp3: 'audio/mpeg' };
/** 1×1 PNG — 이미지 형식을 검사하는 서버도 받게 */
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/** 시험용 파일 — 이름의 확장자로 형식을 정한다 (내용은 1×1 PNG 또는 짧은 글자) */
export function sampleFile(name: string): File {
  const ext = name.split('.').pop()!.toLowerCase();
  const data = ext === 'png' ? Uint8Array.from(atob(PNG), (c) => c.charCodeAt(0)) : `${name} 시험 파일`;
  return new File([data], name, { type: MIME[ext] ?? 'application/octet-stream' });
}

/** 다른 API 의 값 이름이 겹치면 그 값을, 없으면 기본 예시값 */
export function defaultValue(type: string): unknown {
  if (type === 'number[]') return [1, 2];
  if (type === 'string[]') return ['a', 'b'];
  if (type === 'File') return sampleFile('sample.png');
  if (type === 'File[]') return [sampleFile('sample-1.png'), sampleFile('sample-2.png')];
  if (type === 'number') return 1;
  if (type === 'boolean') return true;
  return 'test';
}
