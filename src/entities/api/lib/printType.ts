import type { Field, ObjectShape, Shape } from '../model/shape';
import { signature } from './inferType';
import { access, pascalCase, propKey, singular } from './naming';

export interface TypeModel {
  decls: { name: string; shape: ObjectShape }[];
  nameOf: Map<ObjectShape, string>;
  /** 루트 구조를 가리키는 타입식 (예: ProductItem[], string) */
  rootExpr: string;
  root: Shape;
}

const GENERIC_NAMES = new Set(
  'Item Items ListItem Data DataItem Info Detail Details Result Results List Value Values Content Contents Meta Option Options Body Response Row Rows Entry Record Node Child Children Element Info Summary'.split(' '),
);

interface BuildOptions {
  dedupe: boolean;
  /** 이미 사용 중인 이름 (Params/Request 등) */
  reserved?: Iterable<string>;
}

/** 구조에 이름을 붙인다. 루트 객체 = rootName, 루트 배열의 요소 = rootName */
export function buildModel(root: Shape, rootName: string, opts: BuildOptions): TypeModel {
  const decls: TypeModel['decls'] = [];
  const nameOf = new Map<ObjectShape, string>();
  const used = new Set<string>(opts.reserved ?? []);
  const bySig = new Map<string, string>();

  const pick = (suggestion: string, parent: string) => {
    let cand = suggestion || 'Item';
    // Item, Data, Info 같은 흔한 이름은 다른 파일과 충돌하기 쉬우므로 부모 이름을 붙인다
    if (used.has(cand) || (parent && GENERIC_NAMES.has(cand))) cand = `${parent}${cand}`;
    let n = 2;
    const base = cand;
    while (used.has(cand)) cand = `${base}${n++}`;
    used.add(cand);
    return cand;
  };

  const visit = (s: Shape, suggestion: string, parent: string): void => {
    switch (s.kind) {
      case 'object': {
        const sig = signature(s);
        if (opts.dedupe && bySig.has(sig)) {
          nameOf.set(s, bySig.get(sig)!);
          return;
        }
        // Swagger 스키마 이름이 있으면 우선 (루트는 지정한 타입 이름 유지)
        const name = pick(s.name && suggestion !== rootName ? s.name : suggestion, parent);
        bySig.set(sig, name);
        nameOf.set(s, name);
        decls.push({ name, shape: s });
        for (const f of s.fields) visit(f.shape, pascalCase(f.key), name);
        return;
      }
      case 'array': {
        const sing = singular(suggestion);
        visit(s.item, sing === suggestion && suggestion !== rootName ? `${suggestion}Item` : sing, parent);
        return;
      }
      case 'union':
        s.options.forEach((o) => visit(o, suggestion, parent));
        return;
      case 'record':
        visit(s.value, `${suggestion}Value`, parent);
        return;
      default:
        return;
    }
  };

  // 루트 배열이면 요소에 rootName 을 그대로 부여 (ProductItem[] 형태)
  if (root.kind === 'array') visit(root.item, rootName, '');
  else visit(root, rootName, '');

  const model: TypeModel = { decls, nameOf, root, rootExpr: '' };
  model.rootExpr = typeExpr(model, root, false, '');
  return model;
}

const isNull = (s: Shape) => s.kind === 'null';

/** 구조 → 타입식. inline=true 이면 객체를 { ... } 로 펼친다 */
export function typeExpr(model: TypeModel, s: Shape, inline: boolean, indent: string, docs = false): string {
  switch (s.kind) {
    case 'prim':
      // enum 은 리터럴 유니온으로 ('A' | 'B')
      if (s.enum?.length) return s.enum.map((v) => (typeof v === 'string' ? `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` : String(v))).join(' | ');
      return s.t;
    case 'null':
      return 'null';
    case 'unknown':
      return 'unknown';
    case 'array': {
      const inner = typeExpr(model, s.item, inline, indent, docs);
      return s.item.kind === 'union' || (s.item.kind === 'prim' && (s.item.enum?.length ?? 0) > 1) ? `(${inner})[]` : `${inner}[]`;
    }
    case 'union':
      return [...s.options.filter((o) => !isNull(o)), ...s.options.filter(isNull)]
        .map((o) => typeExpr(model, o, inline, indent, docs))
        .join(' | ');
    case 'object':
      if (!inline) {
        const n = model.nameOf.get(s);
        if (n) return n;
      }
      return objectBody(model, s.fields, inline, indent, docs);
    case 'record':
      return `Record<string, ${typeExpr(model, s.value, inline, indent, docs)}>`;
  }
}

const exampleOf = (s: Shape): string | null => {
  const prim = s.kind === 'prim' ? s : s.kind === 'union' ? s.options.find((o) => o.kind === 'prim') : undefined;
  if (!prim || prim.kind !== 'prim' || prim.example === undefined) return null;
  const txt = JSON.stringify(prim.example);
  return txt.length > 60 ? `${txt.slice(0, 57)}...` : txt;
};

export function objectBody(model: TypeModel, fields: Field[], inline: boolean, indent: string, docs: boolean): string {
  if (!fields.length) return 'Record<string, never>';
  const pad = `${indent}  `;
  const lines = fields.map((f) => {
    const ex = docs ? exampleOf(f.shape) : null;
    // Swagger 설명은 레벨과 관계없이 남긴다 (예시값은 docs 레벨에서만)
    const text = [f.desc?.replace(/\s+/g, ' ').trim(), ex ? `예) ${ex}` : ''].filter(Boolean).join(' · ');
    const doc = text ? `${pad}/** ${text.replace(/\*\//g, '*\\/')} */\n` : '';
    // 예시값이 null 뿐이면 실제 타입을 알 수 없다
    if (f.shape.kind === 'null')
      return `${doc}${pad}${propKey(f.key)}${f.optional ? '?' : ''}: unknown; // TODO: 예시값이 null 이라 타입 확인 필요`;
    return `${doc}${pad}${propKey(f.key)}${f.optional ? '?' : ''}: ${typeExpr(model, f.shape, inline, pad, docs)};`;
  });
  return `{\n${lines.join('\n')}\n${indent}}`;
}

/** 이름 붙은 모든 객체를 interface 로 출력 */
export function printInterfaces(model: TypeModel, docs: boolean, readonly = false): string {
  return model.decls
    .map(({ name, shape }) => {
      // 필드가 없는 객체는 interface 로 쓸 수 없다 → 타입 별칭
      if (!shape.fields.length) return `export type ${name} = Record<string, never>;`;
      let body = objectBody(model, shape.fields, false, '', docs);
      if (readonly) body = body.replace(/^( {2})(?!\/\*\*)([^\s])/gm, '$1readonly $2');
      return `export interface ${name} ${body}`;
    })
    .join('\n\n');
}

/* ───────────────────────── 타입 가드 (L5) ───────────────────────── */

export function checkExpr(model: TypeModel, s: Shape, acc: string, depth = 0): string {
  switch (s.kind) {
    case 'prim':
      return `typeof ${acc} === '${s.t}'`;
    case 'null':
      return `${acc} === null`;
    case 'unknown':
      return 'true';
    case 'array': {
      if (s.item.kind === 'unknown') return `Array.isArray(${acc})`;
      const x = `x${depth}`;
      return `Array.isArray(${acc}) && ${acc}.every((${x}) => ${checkExpr(model, s.item, x, depth + 1)})`;
    }
    case 'union': {
      const parts = s.options.map((o) => checkExpr(model, o, acc, depth));
      // unknown 이 섞이면 무엇이든 통과 (true || ... 는 타입 좁히기를 깨뜨린다)
      if (parts.includes('true')) return 'true';
      return `(${parts.join(' || ')})`;
    }
    case 'object': {
      const n = model.nameOf.get(s);
      if (n) return `is${n}(${acc})`;
      return `isRecord(${acc})`;
    }
    case 'record': {
      // isRecord 는 이름 붙은 객체가 있을 때만 선언되므로 여기서는 직접 검사한다
      const obj = `typeof ${acc} === 'object' && ${acc} !== null && !Array.isArray(${acc})`;
      if (s.value.kind === 'unknown') return obj;
      const x = `x${depth}`;
      return `${obj} && Object.values(${acc}).every((${x}) => ${checkExpr(model, s.value, x, depth + 1)})`;
    }
  }
}

export function printGuards(model: TypeModel): string {
  if (!model.decls.length) return '';
  const head = `const isRecord = (v: unknown): v is Record<string, unknown> =>\n  typeof v === 'object' && v !== null && !Array.isArray(v);`;
  const guards = model.decls.map(({ name, shape }) => {
    const checks = shape.fields.filter((f) => f.shape.kind !== 'null').map((f) => {
      const acc = access('v', f.key);
      const e = checkExpr(model, f.shape, acc);
      if (f.optional) return `(${acc} === undefined || ${e})`;
      return e.includes(' && ') ? `(${e})` : e;
    });
    const body = ['isRecord(v)', ...checks].join(' &&\n  ');
    return `export const is${name} = (v: unknown): v is ${name} =>\n  ${body};`;
  });
  return [head, ...guards].join('\n\n');
}
