/** 폼 모델 파일 — 입력칸 값 · 기본값 · 검증(직접 / zod) · 요청 값 변환 · (L3) URL 쿼리 · (L4) 서버 오류 */
import { at, type FieldInfo, fileRules, formatRe, litOf, patternRe, printObject, propKey, sendExpr, tree, unionOf } from './core';
import { argShape, type Ctx, eun } from './core';
import { isHideable, needsWhen, whenCall, whenDecl } from './core';
import { periodOf } from '@/entities/api';

const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const doc = (c: Ctx, text: string, indent = '') => (c.level >= 3 && text ? [`${indent}/** ${text} */`] : []);
const optsName = (c: Ctx, i: FieldInfo) => `${c.n.camel}${i.path.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('')}Options`;
/** 선택지 식 — L3+ 는 상수 이름, 그 밖에는 배열 리터럴 */
const optsExpr = (c: Ctx, i: FieldInfo) => (c.level >= 3 ? optsName(c, i) : `[${i.opts.map(litOf).join(', ')}]`);
const emptyVal = (i: FieldInfo) => (i.f.nullable ? 'null' : 'undefined');

/* ───────────── 공통: 선택지 상수 · 입력칸 이름 · 기본값 ───────────── */

export function optionConsts(c: Ctx): string[] {
  if (c.level < 3) return [];
  return c.fields.filter((i) => i.opts.length).flatMap((i) => [`/** ${i.label} 선택지 */`, `export const ${optsName(c, i)} = [${i.opts.map(litOf).join(', ')}] as const;`, '']);
}

const fieldUnion = (c: Ctx) => (c.fields.length ? c.fields.map((i) => q(i.key)).join(' | ') : 'never');

function defaultsLines(c: Ctx): string[] {
  return [
    `/** 기본값 — 처음 화면 · 초기화 */`,
    `export const ${c.n.defaults}: ${c.n.values} = {`,
    ...printObject(tree(c.fields), (i) => `${propKey(i.path[i.path.length - 1])}: ${i.defaultLit}`),
    '};',
  ];
}

/**
 * 검색 조건의 기간 짝 — 같은 것의 시작 · 끝(createdFrom · createdTo)이고 둘 다 날짜 칸일 때. 뒤집히면 결과가 늘 비므로 요청 전에 알린다.
 * 글자 칸은 서버가 받는 표기를 몰라 견주지 않는다. 같은 이름의 시작 · 끝이 여럿이면 짝을 알 수 없어 뺀다.
 */
function periodPairs(c: Ctx): { from: FieldInfo; to: FieldInfo; msg: string }[] {
  if (c.kind !== 'search') return [];
  const days = c.fields.filter((i) => i.f.control === 'date' && i.f.type === 'string').flatMap((i) => { const p = periodOf(i.key); return p ? [{ i, edge: p.edge, base: p.base.join(' ') }] : []; });
  return [...new Set(days.map((d) => d.base))].flatMap((base) => {
    const [from, to] = (['start', 'end'] as const).map((edge) => days.filter((d) => d.base === base && d.edge === edge));
    if (from.length !== 1 || to.length !== 1) return [];
    const [a, b] = [from[0].i, to[0].i];
    return [{ from: a, to: b, msg: b.f.message.trim() || `${eun(b.label)} ${a.label}보다 빠를 수 없습니다.` }];
  });
}

/* ───────────── 입력칸 조건 ───────────── */

const hides = (c: Ctx) => c.fields.some(isHideable);
const blankLit = (i: FieldInfo) => (i.isFile ? (i.isArr ? '[]' : 'null') : i.f.type === 'boolean' ? 'false' : i.valueTs === 'string[]' ? '[]' : "''");

/** 조건 함수 · 숨은 칸 비우기 */
function whenLines(c: Ctx): string[] {
  const list = whenDecl(c.n.when, c.fields);
  if (!hides(c)) return list;
  const hidden = tree(c.fields.filter(isHideable));
  const one = (i: FieldInfo) => `${propKey(i.path[i.path.length - 1])}: ${whenCall(c.n.when, i, 'v')} ? ${at('v', i.path)} : ${blankLit(i)}`;
  return [
    ...list,
    '',
    '/** 숨은 칸은 비운다 — 숨기 전에 넣은 값을 검사하거나 보내지 않게 */',
    `const dropHidden = (v: ${c.n.values}): ${c.n.values} => ({`,
    '  ...v,',
    ...hidden.flatMap((n) => (n.info ? [`  ${one(n.info)},`] : [`  ${propKey(n.key)}: {`, `    ...${at('v', [n.key])},`, ...n.children!.map((x) => `    ${one(x.info!)},`), '  },'])),
    '});',
  ];
}

/** 비었는지 (react-hook-form — 입력칸 값) */
function blankExpr(i: FieldInfo, x: string): string {
  if (i.isFile) return i.isArr ? `${x}.length === 0` : `${x} === null`;
  if (i.valueTs === 'string[]') return `${x}.length === 0`;
  if (i.isArr) return `${x}.replaceAll(',', '').trim() === ''`;
  return i.f.control === 'password' ? `${x} === ''` : `${x}.trim() === ''`;
}

/* ───────────── 직접 useState: 값 · 검증 함수 ───────────── */

function stateTypes(c: Ctx): string[] {
  const t = tree(c.fields);
  return [
    `/** 입력칸 값 — 입력칸 그대로 들고 있다 (숫자도 문자열, 여러 개 체크는 문자열 배열) */`,
    `export interface ${c.n.values} {`,
    ...printObject(t, (i) => `${c.level >= 3 ? `/** ${i.label} */ ` : ''}${propKey(i.path[i.path.length - 1])}: ${i.valueTs}`, '  ', ';'),
    '}',
    '',
    `/** 입력칸 이름 (중첩은 점으로) */`,
    `export type ${c.n.field} = ${fieldUnion(c)};`,
    `export type ${c.n.errors} = Partial<Record<${c.n.field}, string>>;`,
    '',
    ...defaultsLines(c),
    '',
    `/** 검증을 통과한 값 — 요청에 넣는 타입 */`,
    `export interface ${c.n.data} {`,
    ...printObject(t, (i) => `${c.level >= 3 ? `/** ${i.label} */ ` : ''}${propKey(i.path[i.path.length - 1])}${i.optional ? '?' : ''}: ${i.dataTs}${i.f.nullable ? ' | null' : ''}`, '  ', ';'),
    '}',
  ];
}

/** 필드 하나의 검증 줄 · 결과 식 */
function stateField(c: Ctx, i: FieldInfo): { lines: string[]; expr: string } {
  const v = at('v', i.path);
  const r = i.f.rules;
  const set = (m: string) => `errors[${q(i.key)}] = ${q(m)};`;
  const conds: [string, string][] = [];
  const lines: string[] = [];
  const cast = i.opts.length ? ` as ${i.dataTs}` : '';
  /** 조건이 맞을 때만 필수 */
  const need = needsWhen(i) ? whenCall(c.n.when, i, 'v') : '';
  const chain = (empty: string) => {
    if (need && !conds.length) lines.push(`if (${empty} && ${need}) ${set(i.msg.required)}`);
    else if (!i.optional) {
      lines.push(`if (${empty}) ${set(i.msg.required)}`);
      for (const [cond, m] of conds) lines.push(`else if (${cond}) ${set(m)}`);
    } else if (conds.length) {
      lines.push(`if (!(${empty})) {`);
      conds.forEach(([cond, m], k) => lines.push(`  ${k ? 'else ' : ''}if (${cond}) ${set(m)}`));
      lines.push(need ? `} else if (${need}) ${set(i.msg.required)}` : '}');
    }
  };
  if (i.f.type === 'boolean') return { lines: [], expr: v };
  if (i.isFile) {
    const x = `${i.local}Value`;
    const rules = fileRules(i, i.isArr ? 'f' : x).map(({ bad, msg }) => [i.isArr ? `${x}.some((f) => ${bad})` : bad, msg] as [string, string]);
    if (i.isArr && r.minItems !== undefined) conds.push([`${x}.length < ${r.minItems}`, i.msg.minItems]);
    if (i.isArr && r.maxItems !== undefined) conds.push([`${x}.length > ${r.maxItems}`, i.msg.maxItems]);
    conds.push(...rules);
    lines.push(`const ${x} = ${v};`);
    if (need && !conds.length) lines.push(`if (${i.isArr ? `${x}.length === 0` : `!${x}`} && ${need}) ${set(i.msg.required)}`);
    else if (!i.optional) {
      lines.push(`if (${i.isArr ? `${x}.length === 0` : `!${x}`}) ${set(i.msg.required)}`);
      for (const [cond, m] of conds) lines.push(`else if (${cond}) ${set(m)}`);
    } else if (conds.length) {
      lines.push(`if (${i.isArr ? `${x}.length` : x}) {`);
      conds.forEach(([cond, m], k) => lines.push(`  ${k ? 'else ' : ''}if (${cond}) ${set(m)}`));
      lines.push(need ? `} else if (${need}) ${set(i.msg.required)}` : '}');
    }
    if (i.isArr) return { lines, expr: i.optional ? `${x}.length ? ${x} : ${emptyVal(i)}` : x };
    return { lines, expr: i.optional ? `${x} ?? ${emptyVal(i)}` : `${x} as File` };
  }
  if (i.isArr) {
    const x = `${i.local}Value`;
    const src = i.f.control === 'checks' ? v : `${v}.split(',').map((s) => s.trim()).filter(Boolean)`;
    lines.push(`const ${x} = ${src}${i.isNum ? '.map(Number)' : ''};`);
    if (i.isNum) conds.push([`${x}.some((n) => !Number.isFinite(n))`, i.msg.number]);
    if (r.minItems !== undefined) conds.push([`${x}.length < ${r.minItems}`, i.msg.minItems]);
    if (r.maxItems !== undefined) conds.push([`${x}.length > ${r.maxItems}`, i.msg.maxItems]);
    if (i.opts.length) conds.push([`${x}.some((o) => !(${optsExpr(c, i)} as readonly ${i.isNum ? 'number' : 'string'}[]).includes(o))`, i.msg.option]);
    chain(`${x}.length === 0`);
    return { lines, expr: i.optional ? `${x}.length ? ${x}${cast} : ${emptyVal(i)}` : `${x}${cast}` };
  }
  if (i.isNum) {
    const t = `${i.local}Text`;
    const x = `${i.local}Value`;
    lines.push(`const ${t} = ${v}.trim();`, `const ${x} = Number(${t});`);
    conds.push([`!Number.isFinite(${x})`, i.msg.number]);
    if (r.integer) conds.push([`!Number.isInteger(${x})`, i.msg.integer]);
    if (r.min !== undefined) conds.push([`${x} ${r.exclusiveMin ? '<=' : '<'} ${r.min}`, i.msg.min]);
    if (r.max !== undefined) conds.push([`${x} ${r.exclusiveMax ? '>=' : '>'} ${r.max}`, i.msg.max]);
    if (i.opts.length) conds.push([`!(${optsExpr(c, i)} as readonly number[]).includes(${x})`, i.msg.option]);
    chain(`${t} === ''`);
    return { lines, expr: i.optional ? `${t} === '' ? ${emptyVal(i)} : ${x}${cast}` : `${x}${cast}` };
  }
  const x = `${i.local}Value`;
  // 비밀번호는 앞뒤 공백도 값이다
  lines.push(`const ${x} = ${v}${i.f.control === 'password' ? '' : '.trim()'};`);
  if (r.minLength !== undefined && r.minLength > 1) conds.push([`${x}.length < ${r.minLength}`, i.msg.minLength]);
  if (r.maxLength !== undefined) conds.push([`${x}.length > ${r.maxLength}`, i.msg.maxLength]);
  if (r.pattern) conds.push([`!${patternRe(r.pattern)}.test(${x})`, i.msg.pattern]);
  if (formatRe(i.f)) conds.push([`!${formatRe(i.f)}.test(${x})`, i.msg.format]);
  if (i.opts.length) conds.push([`!(${optsExpr(c, i)} as readonly string[]).includes(${x})`, i.msg.option]);
  chain(`${x} === ''`);
  return { lines, expr: i.optional ? `${x} === '' ? ${emptyVal(i)} : ${x}${cast}` : `${x}${cast}` };
}

function stateParse(c: Ctx): string[] {
  const parts = c.fields.map((i) => ({ i, ...stateField(c, i) }));
  const exprOf = new Map(parts.map((p) => [p.i.key, p.expr]));
  return [
    `/** 검증 — 통과하면 data(요청에 넣는 값), 아니면 입력칸별 오류 */`,
    `export function ${c.n.parse}(${hides(c) ? 'input' : 'v'}: ${c.n.values}): { ok: true; data: ${c.n.data} } | { ok: false; errors: ${c.n.errors} } {`,
    ...(hides(c) ? ['  const v = dropHidden(input);'] : []),
    `  const errors: ${c.n.errors} = {};`,
    ...parts.flatMap((p) => p.lines.map((l) => `  ${l}`)),
    ...periodPairs(c).map(({ from: a, to: b, msg }) => `  if (!errors[${q(a.key)}] && !errors[${q(b.key)}] && ${a.local}Value && ${b.local}Value && ${a.local}Value > ${b.local}Value) errors[${q(b.key)}] = ${q(msg)};`),
    `  if (Object.keys(errors).length) return { ok: false, errors };`,
    `  return {`,
    `    ok: true,`,
    `    data: {`,
    ...printObject(tree(c.fields), (i) => `${propKey(i.path[i.path.length - 1])}: ${exprOf.get(i.key)}`, '      '),
    `    },`,
    `  };`,
    '}',
  ];
}

/* ───────────── react-hook-form + zod: 스키마 ───────────── */

function zodField(c: Ctx, i: FieldInfo): string {
  const r = i.f.rules;
  const m = (s: string) => q(s);
  const empty = emptyVal(i);
  const text = i.f.control === 'password' ? 'z.string()' : 'z.string().trim()';
  const optWrap = (inner: string, src = text) =>
    i.optional ? `${src}.transform((s) => (s === '' ? ${empty} : s)).pipe(${inner}.${i.f.nullable ? 'nullable' : 'optional'}())` : `${src}.min(1, ${m(i.msg.required)})${inner === 'z.string()' ? '' : `.pipe(${inner})`}`;
  if (i.f.type === 'boolean') return 'z.boolean()';
  if (i.isFile) {
    // 여러 규칙에 걸리면 화면에는 첫 오류만 보인다
    const rules = fileRules(i, 'f');
    if (i.isArr) {
      let z = 'z.custom<File[]>()';
      if (!i.optional) z += `.refine((a) => a.length > 0, ${m(i.msg.required)})`;
      if (r.minItems !== undefined) z += `.refine((a) => ${i.optional ? '!a.length || ' : ''}a.length >= ${r.minItems}, ${m(i.msg.minItems)})`;
      if (r.maxItems !== undefined) z += `.refine((a) => a.length <= ${r.maxItems}, ${m(i.msg.maxItems)})`;
      for (const { ok, msg } of rules) z += `.refine((a) => a.every((f) => ${ok}), ${m(msg)})`;
      return i.optional ? `${z}.transform((a) => (a.length ? a : ${empty}))` : z;
    }
    let z = 'z.custom<File | null>()';
    if (!i.optional) z += `.refine((f) => f !== null, ${m(i.msg.required)})`;
    for (const { ok, msg } of rules) z += `.refine((f) => !f || ${ok}, ${m(msg)})`;
    return `${z}.transform((f) => ${i.optional ? `f ?? ${empty}` : 'f as File'})`;
  }
  if (i.isArr) {
    // 원소 검사도 배열 칸 하나의 오류로 (원소 경로 statuses.0 에 붙으면 화면의 errors.statuses 에 안 나온다)
    const base = i.isNum ? 'number' : 'string';
    let chain = i.f.control === 'checks' ? 'z.array(z.string())' : `z.string().transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean))`;
    if (i.isNum)
      chain += `.transform((a, ctx) => {
    const n = a.map(Number);
    if (n.every(Number.isFinite)) return n;
    ctx.addIssue({ code: 'custom', message: ${m(i.msg.number)} });
    return z.NEVER;
  })`;
    let arr = `z.array(z.${base}())`;
    if (!i.optional) arr += `.min(1, ${m(i.msg.required)})`;
    if (r.minItems !== undefined) arr += `.min(${r.minItems}, ${m(i.msg.minItems)})`;
    if (r.maxItems !== undefined) arr += `.max(${r.maxItems}, ${m(i.msg.maxItems)})`;
    chain += `.pipe(${arr})`;
    if (i.opts.length)
      chain += `.transform((a, ctx) => {
    if (a.every((x): x is ${unionOf(i.opts)} => (${optsExpr(c, i)} as readonly ${base}[]).includes(x))) return a;
    ctx.addIssue({ code: 'custom', message: ${m(i.msg.option)} });
    return z.NEVER;
  })`;
    if (i.optional) chain += `.transform((a) => (a.length ? a : ${empty}))`;
    return chain;
  }
  if (i.isNum) {
    let num = `z.number({ message: ${m(i.msg.number)} })`;
    if (r.integer) num += `.int(${m(i.msg.integer)})`;
    if (r.min !== undefined) num += `.${r.exclusiveMin ? 'gt' : 'min'}(${r.min}, ${m(i.msg.min)})`;
    if (r.max !== undefined) num += `.${r.exclusiveMax ? 'lt' : 'max'}(${r.max}, ${m(i.msg.max)})`;
    if (i.opts.length) num += `.pipe(z.union([${i.opts.map((o) => `z.literal(${o})`).join(', ')}], { message: ${m(i.msg.option)} }))`;
    // 입력칸 글자 → 숫자 (빈 글자는 ${empty} — 선택 필드), 숫자가 아니면 NaN 이라 z.number 가 거른다
    return i.optional
      ? `z.string().trim().transform((s) => (s === '' ? ${empty} : Number(s))).pipe(${num}.${i.f.nullable ? 'nullable' : 'optional'}())`
      : `z.string().trim().min(1, ${m(i.msg.required)}).transform(Number).pipe(${num})`;
  }
  let str = 'z.string()';
  if (r.minLength !== undefined && r.minLength > 1) str += `.min(${r.minLength}, ${m(i.msg.minLength)})`;
  if (r.maxLength !== undefined) str += `.max(${r.maxLength}, ${m(i.msg.maxLength)})`;
  if (r.pattern) str += `.regex(${patternRe(r.pattern)}, ${m(i.msg.pattern)})`;
  if (formatRe(i.f)) str += `.regex(${formatRe(i.f)}, ${m(i.msg.format)})`;
  if (i.opts.length) str = `z.enum(${optsExpr(c, i)}, { message: ${m(i.msg.option)} })`;
  if (!i.optional && !i.opts.length) {
    // 필수 문자열: 비었는지 먼저, 그다음 규칙
    return `${text}.min(1, ${m(i.msg.required)})${str.slice('z.string()'.length)}`;
  }
  return optWrap(str);
}

/** 조건까지 보는 스키마 — 숨은 칸을 비우고 규칙을 검사한 뒤, 조건이 맞는데 빈 칸을 알린다 (오류는 한 번에 모두) */
function condSchema(c: Ctx, own: string): string[] {
  const v = hides(c) ? 'shown' : 'v';
  return [
    `/** 검증 — ${hides(c) ? '숨은 칸은 비우고 ' : ''}규칙을 검사한 뒤, 조건이 맞는데 비어 있는 칸을 알린다 */`,
    `export const ${c.n.schema} = z.custom<${c.n.values}>().transform((v, ctx): ${c.n.data} => {`,
    ...(hides(c) ? ['  const shown = dropHidden(v);'] : []),
    `  const result = ${own}.safeParse(${v});`,
    "  for (const { path, message } of result.error?.issues ?? []) ctx.addIssue({ code: 'custom', path, message });",
    ...c.fields.filter(needsWhen).map((i) => `  if (${whenCall(c.n.when, i, v)} && ${blankExpr(i, at(v, i.path))}) ctx.addIssue({ code: 'custom', path: [${i.path.map(q).join(', ')}], message: ${q(i.msg.required)} });`),
    '  return result.success ? result.data : z.NEVER;',
    '});',
  ];
}

function rhfSchema(c: Ctx): string[] {
  // 조건이 있으면 칸마다의 규칙을 따로 두고, 숨은 칸을 비운 뒤 검사한다
  const cond = c.fields.some((i) => i.when);
  const own = cond ? `${c.n.camel}FormFieldRules` : c.n.schema;
  return [
    cond ? `/** 입력칸 하나하나의 규칙 — 조건이 걸린 칸은 비어도 통과한다 (필수인지는 아래 ${c.n.schema} 가 본다) */` : `/** 검증 규칙 — 입력칸 값(문자열)을 검사하고 요청에 넣는 타입으로 바꾼다 */`,
    `${cond ? '' : 'export '}const ${own} = z.object({`,
    ...printObject(tree(c.fields), (i) => `${c.level >= 3 ? `/** ${i.label} */ ` : ''}${propKey(i.path[i.path.length - 1])}: ${zodField(c, i)}`).map((l) => l.replace(/^(\s*)(\w+|'[^']*'): \{$/, '$1$2: z.object({').replace(/^(\s*)\},$/, '$1}),')),
    `})${periodPairs(c).map(({ from: a, to: b, msg }) => { const [x, y] = [at('v', a.path), at('v', b.path)]; return `.refine((v) => !${x} || !${y} || ${x} <= ${y}, { path: [${b.path.map(q).join(', ')}], message: ${q(msg)} })`; }).join('')};`,
    '',
    `/** 입력칸 값 (스키마 입력) */`,
    `export type ${c.n.values} = z.input<typeof ${own}>;`,
    `/** 검증을 통과한 값 (스키마 출력) — 요청에 넣는 타입 */`,
    `export type ${c.n.data} = z.output<typeof ${own}>;`,
    ...(cond ? ['', ...whenLines(c), '', ...condSchema(c, own), ''] : []),
    `/** 입력칸 이름 (중첩은 점으로) */`,
    `export type ${c.n.field} = ${fieldUnion(c)};`,
    `export type ${c.n.errors} = Partial<Record<${c.n.field}, string>>;`,
    '',
    ...defaultsLines(c),
  ];
}

/* ───────────── 요청 값 변환 (1단계 훅 · 함수가 받는 모양) ───────────── */

/** 1단계에서 받는 값 타입식 */
export function argsTypeExpr(c: Ctx): string {
  const s = c.spec;
  if (c.level === 1) return `Parameters<typeof ${s.fnName}>`;
  if (c.kind === 'form') return `Parameters<ReturnType<typeof ${s.hookName}>['mutate']>[0]`;
  return c.level >= 4 ? `Parameters<typeof ${s.hookName}>[0]` : `Parameters<typeof ${s.hookName}>`;
}

function bodyLiteral(c: Ctx, indent: string): string[] {
  const body = c.fields.filter((i) => i.f.in === 'body');
  return [
    ...printObject(tree(body), (i) => `${propKey(i.path[i.path.length - 1])}: ${sendExpr(i, at('d', i.path))}`, indent),
    ...c.input.fixed.map((x) => `${indent}${propKey(x.name)}: ${x.json}, // 입력칸 없음 — 예시 값 그대로 (화면에 맞게 바꾸세요)`),
  ];
}

export function argsLines(c: Ctx): string[] {
  const sh = argShape(c);
  const byName = new Map(c.fields.map((i) => [i.key, i]));
  const ids = new Set(c.ids.map((i) => i.key));
  const param = (name: string) => (ids.has(name) ? at('ids', [name]) : byName.has(name) ? sendExpr(byName.get(name)!, at('d', [name])) : 'undefined /* 입력칸 없음 */');
  const head = [`/** 1단계 ${c.level === 1 ? '함수' : '훅'}(${c.level === 1 ? c.spec.fnName : c.spec.hookName})가 받는 값 — 그 타입에서 꺼낸다 (레벨 · 인자 모양이 바뀌어도 맞음) */`, `export type ${c.n.args} = ${argsTypeExpr(c)};`, ''];
  // L2~3 조회 훅은 enabled 조건 인자도 위치 인자 — 화면이 props 로 받은 값을 함께 넘긴다
  const gate = sh.items.find((it) => it.from === 'gate');
  const fn = `export function ${c.n.toArgs}(${[...(c.bare ? [] : [`d: ${c.n.data}`]), ...(gate ? [`${gate.name}: ${c.spec.enabledByType}`] : []), ...(ids.size ? [`ids: ${c.n.ids}`] : [])].join(', ')}): ${c.n.args} {`;
  const src = c.bare ? '화면이 넘긴 값' : `검증한 값${ids.size ? ' + 화면이 넘긴 값' : ''}`;
  if (sh.mode === 'tuple') {
    const items = sh.items.flatMap((it) =>
      it.from === 'body' ? ['{', ...bodyLiteral(c, '      '), '    },'] : it.from === 'gate' ? [`${it.name}, // enabled 조건 — 비어 있으면 요청하지 않음`] : [`${param(it.name)},`],
    );
    return [...head, `/** ${src}${gate ? ` + ${gate.name}` : ''} → 요청 인자 */`, fn, '  return [', ...items.map((l) => (l.startsWith(' ') ? l : `    ${l}`)), '  ];', '}'];
  }
  if (sh.mode === 'single') {
    const it = sh.items[0];
    const val = it.from === 'body' ? ['{', ...bodyLiteral(c, '    '), '  };'] : [`${param(it.name)};`];
    return [...head, `/** ${src} → 요청 값 (${it.name}) */`, fn, `  return ${val[0]}`, ...val.slice(1), '}'];
  }
  const keys = sh.items.flatMap((it) => (it.from === 'body' ? ['body: {', ...bodyLiteral(c, '      '), '    },'] : [`${propKey(it.name)}: ${param(it.name)},`]));
  // L4+ 는 본문 필드를 펼쳐 넣는다 (body 행은 이미 위 인자에 있다)
  const flat = sh.flatBody && c.spec.bodyMode === 'exampleFields' ? bodyLiteral(c, '    ') : [];
  return [...head, `/** ${src} → 요청 값 */`, fn, '  return {', ...keys.map((l) => (l.startsWith(' ') ? l : `    ${l}`)), ...flat, '  };', '}'];
}

/* ───────────── L3: 값 → 입력칸 · URL 쿼리 ───────────── */

/** 검증한 값이 비어 있을 수 있는(undefined · null) 필드 */
const maybeEmpty = (i: FieldInfo) => i.optional || i.f.nullable;

function toValuesLines(c: Ctx): string[] {
  const leaf = (i: FieldInfo) => {
    const d = at('d', i.path);
    const name = propKey(i.path[i.path.length - 1]);
    if (i.f.type === 'boolean') return `${name}: ${d}`;
    const arr = maybeEmpty(i) ? `(${d} ?? [])` : d;
    if (i.isArr) return `${name}: ${i.f.control === 'checks' ? `${arr}.map(String)` : `${arr}.join(', ')`}`;
    return `${name}: ${maybeEmpty(i) ? `${d} == null ? '' : String(${d})` : `String(${d})`}`;
  };
  return [`/** 검증한 값 → 입력칸 값 (URL · 저장한 조건으로 폼 채우기) */`, `export function ${c.n.toValues}(d: ${c.n.data}): ${c.n.values} {`, '  return {', ...printObject(tree(c.fields), leaf, '    '), '  };', '}'];
}

function queryLines(c: Ctx): string[] {
  const n = c.n;
  const sets = c.fields.map((i) => {
    const d = at('d', i.path);
    if (i.isArr) return `  for (const x of ${d}${maybeEmpty(i) ? ' ?? []' : ''}) q.append(${q(i.key)}, String(x));`;
    const conds = [...(maybeEmpty(i) ? [`${d} != null`] : []), ...(i.f.type === 'string' && !i.opts.length ? [`${d} !== ''`] : [])];
    return `  ${conds.length ? `if (${conds.join(' && ')}) ` : ''}q.set(${q(i.key)}, String(${d}));`;
  });
  const leaf = (i: FieldInfo) => {
    const name = propKey(i.path[i.path.length - 1]);
    if (i.f.type === 'boolean') return `${name}: sp.get(${q(i.key)}) === 'true'`;
    if (i.f.control === 'checks') return `${name}: sp.getAll(${q(i.key)})`;
    if (i.isArr) return `${name}: sp.getAll(${q(i.key)}).join(', ')`;
    return `${name}: sp.get(${q(i.key)}) ?? ''`;
  };
  return [
    `/** 검색 조건 → URL 쿼리 (빈 값은 뺀다) */`,
    `export function to${n.base}Query(d: ${n.data}): string {`,
    '  const q = new URLSearchParams();',
    ...sets,
    '  return q.toString();',
    '}',
    '',
    `/** URL 쿼리 → 입력칸 값 (조건이 하나도 없으면 null) */`,
    `export function from${n.base}Query(sp: { get(name: string): string | null; getAll(name: string): string[] }): ${n.values} | null {`,
    `  if (![${c.fields.map((i) => q(i.key)).join(', ')}].some((k) => sp.get(k) !== null)) return null;`,
    '  return {',
    ...printObject(tree(c.fields), leaf, '    '),
    '  };',
    '}',
  ];
}

/* ───────────── L4: 서버 검증 오류 ───────────── */

function serverErrorLines(c: Ctx): string[] {
  const s = c.settings;
  return [
    `/** 입력칸 이름 목록 (서버 오류의 field 를 걸러 낼 때) */`,
    `const ${c.n.camel}FormFields: readonly string[] = [${c.fields.map((i) => q(i.key)).join(', ')}];`,
    '',
    `/**`,
    ` * 서버 검증 오류(400 등) → 입력칸 오류. 응답 본문 모양: { ${s.serverErrorsKey}: [{ ${s.serverFieldKey}, ${s.serverMessageKey} }] }`,
    ` * 오류 객체에 response(fetch Response)가 있으면 읽는다 (ky HTTPError 등). 모양이 다르면 null.`,
    ` */`,
    `export async function read${c.n.base}ServerErrors(error: unknown): Promise<${c.n.errors} | null> {`,
    `  const res = error && typeof error === 'object' && 'response' in error ? (error as { response?: unknown }).response : undefined;`,
    `  if (!(res instanceof Response)) return null;`,
    `  try {`,
    `    const body: unknown = await res.clone().json();`,
    `    const list = body && typeof body === 'object' ? (body as Record<string, unknown>)[${q(s.serverErrorsKey)}] : undefined;`,
    `    if (!Array.isArray(list)) return null;`,
    `    const out: ${c.n.errors} = {};`,
    `    for (const item of list as Record<string, unknown>[]) {`,
    `      const field = item?.[${q(s.serverFieldKey)}];`,
    `      const message = item?.[${q(s.serverMessageKey)}];`,
    `      if (typeof field === 'string' && typeof message === 'string' && ${c.n.camel}FormFields.includes(field)) out[field as ${c.n.field}] = message;`,
    `    }`,
    `    return Object.keys(out).length ? out : null;`,
    `  } catch {`,
    `    return null;`,
    `  }`,
    `}`,
  ];
}

/** 모델 본문 (import 제외) — L1 은 화면 파일 안에, L2+ 는 model/xxx.form.ts */
export function modelBody(c: Ctx): string[] {
  const out: string[] = [];
  const add = (lines: string[]) => out.push(...lines, '');
  if (c.level >= 3 && optionConsts(c).length) add(optionConsts(c).slice(0, -1));
  if (!c.bare) add(c.flavor === 'rhf' ? rhfSchema(c) : [...stateTypes(c), '', ...(whenLines(c).length ? [...whenLines(c), ''] : []), ...stateParse(c)]);
  if (c.ids.length) add([`/** 화면이 props 로 받는 값 — 어느 항목인지 (사용자가 입력하지 않는다) */`, `export interface ${c.n.ids} {`, ...c.ids.flatMap((i) => [`  /** ${i.label} */`, `  ${i.key}: ${i.dataTs};`]), '}']);
  add(argsLines(c));
  if (c.level >= 3 && c.kind === 'search') add(toValuesLines(c));
  if (c.level >= 3 && c.kind === 'search' && c.store === 'query') add(queryLines(c));
  if (c.level >= 4 && c.kind === 'form' && !c.bare) add(serverErrorLines(c));
  while (out.length && out[out.length - 1] === '') out.pop();
  return out;
}

/** 모델 파일이 쓰는 import (1단계 훅 · 함수 타입, zod) */
export function modelImports(c: Ctx): string[] {
  return [
    ...(c.flavor === 'rhf' && !c.bare ? ["import { z } from 'zod';"] : []),
    ...(c.level === 1 ? [] : [`import type { ${c.spec.hookName} } from '${c.hookFrom(c.files.model)}';`]),
  ];
}

export { doc, unionOf };
