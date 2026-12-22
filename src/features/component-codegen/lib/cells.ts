/**
 * 열 하나의 값 식 — 접근식 · 타입 경로 · 레벨별 표시 (L1~2 그대로, L3+ 역할별 표기 · 배지 · 이미지 · 링크).
 * 모든 식은 JSX 안 { } 에 넣을 수 있는 "식 줄 목록"이다 (한 줄이 대부분, 묶음 · 하위 목록만 여러 줄).
 */
import { type ColumnPlan, type FieldAccess, ind, isIdent, type Kit, nestedBlock, unwrap } from '@/entities/api';

/** 접근식 — 앞 조각이 비어 있을 수 있으면 ?. */
export function accessExpr(base: string, acc: FieldAccess): string {
  let e = base;
  acc.path.forEach((p, i) => {
    const opt = i > 0 && acc.path[i - 1].maybe;
    e += isIdent(p.key) ? `${opt ? '?.' : '.'}${p.key}` : `${opt ? '?.' : ''}[${JSON.stringify(p.key)}]`;
  });
  return e;
}

const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/** 타입 경로 — Row['category'] → NonNullable<Row['category']>['name'] (nonNull = 끝 값의 null 도 벗김) */
export function typePath(base: string, acc: FieldAccess, nonNull = false): string {
  let t = base;
  acc.path.forEach((p, i) => {
    if (i > 0 && acc.path[i - 1].maybe) t = `NonNullable<${t}>`;
    t = `${t}[${q(p.key)}]`;
  });
  return nonNull && acc.nullable ? `NonNullable<${t}>` : t;
}

/** 필드 경로 → 식별자 (category.name → categoryName) */
export function identOf(key: string): string {
  const parts = key.split(/[^A-Za-z0-9_$]+/).filter(Boolean);
  const id = parts.map((w, i) => (i ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join('') || 'value';
  return /^[0-9]/.test(id) ? `_${id}` : id;
}
/** categoryType → CATEGORY_TYPE */
export const constOf = (key: string) => identOf(key).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();

export const quote = q;
/** 객체 키 (선택지 값) */
export const optionKey = (v: string | number) => (typeof v === 'number' ? String(v) : isIdent(v) ? v : q(v));

const prim = (acc: FieldAccess) => (acc.shape.kind === 'prim' ? acc.shape.t : undefined);
const isObjList = (acc: FieldAccess) => acc.shape.kind === 'array' && unwrap(acc.shape.item).shape.kind === 'object';
/** 날짜 + 시각 (date-time · xxxAt · xxxTime) */
export const withTime = (acc: FieldAccess) => (acc.shape.kind === 'prim' && acc.shape.rules?.format === 'date-time') || /(At|Time)$/.test(acc.key);

/** L1~2 — 값 그대로 (비면 -, 참거짓 Y / N, 값 배열은 쉼표, 객체 배열은 개수) */
export function plainExpr(v: string, acc: FieldAccess): string {
  const n = acc.nullable;
  const sh = acc.shape;
  if (sh.kind === 'prim') {
    if (sh.t === 'boolean') return n ? `${v} == null ? '-' : ${v} ? 'Y' : 'N'` : `${v} ? 'Y' : 'N'`;
    return n ? `${v} ?? '-'` : v;
  }
  if (sh.kind === 'array') {
    if (isObjList(acc)) return n ? `\`\${${v}?.length ?? 0}건\`` : `\`\${${v}.length}건\``;
    return n ? `${v}?.join(', ') ?? '-'` : `${v}.join(', ')`;
  }
  if (sh.kind === 'object' || sh.kind === 'record') return n ? `${v} == null ? '-' : JSON.stringify(${v})` : `JSON.stringify(${v})`;
  // 모르는 구조 — 객체면 JSON 글자로 (String 은 [object Object])
  return `${v} == null ? '-' : typeof ${v} === 'object' ? JSON.stringify(${v}) : String(${v})`;
}

/** 표시 규칙에서 쓰는 이름 (화면 · 표시 규칙 · 뷰모델이 같이 쓴다) */
export const ruleNames = (c: ColumnPlan) => ({ label: `${identOf(c.key)}Label`, tone: `${identOf(c.key)}Tone`, LABEL: `${constOf(c.key)}_LABEL`, TONE: `${constOf(c.key)}_TONE` });

/** 쓴 이름 모음 — import 문을 만든다 */
export interface Uses {
  format: Set<'formatNumber' | 'formatDate'>;
  rules: Set<string>;
  toneClass: boolean;
}
export const newUses = (): Uses => ({ format: new Set(), rules: new Set(), toneClass: false });

const IMG = 'className="h-10 w-10 rounded-md object-cover"';
const A = 'className="break-all text-blue-800 underline"';

/**
 * L3+ 화면 값 — 역할별 (값은 v 식, 상세의 묶음 · 하위 목록은 여러 줄).
 * 뷰모델(L4)은 글자로 바꾼 값을 넘기므로 view = true 면 표기 함수 없이 배지 · 이미지 · 링크만 그린다.
 */
export function richExpr(v: string, acc: FieldAccess, col: ColumnPlan, k: Kit, u: Uses, detail: boolean): string[] {
  const n = acc.nullable;
  const guard = (expr: string) => (n ? `${v} ? ${expr} : '-'` : expr);
  const t = prim(acc);
  switch (col.role) {
    case 'money':
    case 'number':
      if (t === 'number') return (u.format.add('formatNumber'), [`formatNumber(${v})`]);
      break;
    case 'date':
      if (t === 'string') return (u.format.add('formatDate'), [`formatDate(${v}${withTime(acc) ? ', true' : ''})`]);
      break;
    case 'flag':
      if (t === 'boolean') return [n ? `${v} == null ? '-' : ${v} ? '예' : '아니오'` : `${v} ? '예' : '아니오'`];
      break;
    case 'status': {
      if (t !== 'string' && t !== 'number') break;
      if (k.flavor === 'tailwind') u.toneClass = true;
      if (!col.options.length) return [n ? `${v} == null ? '-' : ${k.badge("'gray'", `{${v}}`)}` : k.badge("'gray'", `{${v}}`)];
      const r = ruleNames(col);
      u.rules.add(r.label).add(r.tone);
      const b = k.badge(`${r.tone}(${v})`, `{${r.label}(${v})}`);
      return [n ? `${v} == null ? '-' : ${b}` : b];
    }
    case 'image':
      if (t === 'string') return [guard(`<img src={${v}} alt="" ${IMG} />`)];
      break;
    case 'link':
      if (t === 'string') return [guard(`<a href={${v}} target="_blank" rel="noreferrer" ${A}>{${v}}</a>`)];
      break;
    case 'email':
      if (t === 'string') return [guard(`<a href={\`mailto:\${${v}}\`} ${A}>{${v}}</a>`)];
      break;
    case 'phone':
      if (t === 'string') return [guard(`<a href={\`tel:\${${v}}\`} ${A}>{${v}}</a>`)];
      break;
    case 'object':
    case 'list':
      if (detail) return blockExpr(v, acc);
      break;
  }
  return [plainExpr(v, acc)];
}

/** 상세의 묶음 · 하위 목록 — 응답 값 그리기(공통 nestedBlock)를 식으로 */
export function blockExpr(v: string, acc: FieldAccess): string[] {
  const sh = acc.shape;
  if (!(sh.kind === 'object' || sh.kind === 'record' || isObjList(acc))) return [plainExpr(v, acc)];
  const lines = nestedBlock(sh, v, 1);
  return acc.nullable ? [`${v} == null ? (`, "  '-'", ') : (', ...ind(lines, 2), ')'] : lines.length === 1 ? lines : ['(', ...ind(lines, 2), ')'];
}

/* ───────────────────────── L4 뷰모델 ───────────────────────── */

export type ViewKind = 'text' | 'badge' | 'url' | 'raw';

/** 뷰모델 필드 하나 — 타입 · 만드는 식 · 그리는 식 */
export interface ViewField {
  name: string;
  kind: ViewKind;
  type: string;
  /** API 값 → 화면 값 식 (v = API 값 식) */
  make: string;
  /** 화면 값 → JSX 식 (w = 뷰모델 값 식) */
  render: (w: string, k: Kit, u: Uses, detail: boolean) => string[];
}

export function viewField(acc: FieldAccess, col: ColumnPlan, base: string, u: Uses, detail: boolean): ViewField {
  const v = accessExpr('src', acc);
  const n = acc.nullable;
  const t = prim(acc);
  const name = identOf(col.key);
  const text = (make: string): ViewField => ({ name, kind: 'text', type: 'string', make, render: (w) => [w] });
  const url = (wrap: (w: string) => string): ViewField => ({ name, kind: 'url', type: n ? 'string | null' : 'string', make: n ? `${v} ?? null` : v, render: (w) => [n ? `${w} ? ${wrap(w)} : '-'` : wrap(w)] });
  switch (col.role) {
    case 'money':
    case 'number':
      if (t === 'number') return (u.format.add('formatNumber'), text(`formatNumber(${v})`));
      break;
    case 'date':
      if (t === 'string') return (u.format.add('formatDate'), text(`formatDate(${v}${withTime(acc) ? ', true' : ''})`));
      break;
    case 'flag':
      if (t === 'boolean') return text(n ? `${v} == null ? '-' : ${v} ? '예' : '아니오'` : `${v} ? '예' : '아니오'`);
      break;
    case 'status': {
      if (t !== 'string' && t !== 'number') break;
      const r = ruleNames(col);
      const has = col.options.length > 0;
      if (has) u.rules.add(r.label).add(r.tone);
      const make = has ? `{ label: ${r.label}(${v}), tone: ${r.tone}(${v}) }` : `{ label: String(${v}), tone: 'gray' }`;
      return {
        name,
        kind: 'badge',
        type: '{ label: string; tone: Tone }',
        make: n ? `${v} == null ? { label: '-', tone: 'gray' } : ${make}` : make,
        render: (w, k, uu) => {
          if (k.flavor === 'tailwind') uu.toneClass = true;
          return [k.badge(`${w}.tone`, `{${w}.label}`)];
        },
      };
    }
    case 'image':
      if (t === 'string') return url((w) => `<img src={${w}} alt="" ${IMG} />`);
      break;
    case 'link':
      if (t === 'string') return url((w) => `<a href={${w}} target="_blank" rel="noreferrer" ${A}>{${w}}</a>`);
      break;
    case 'email':
      if (t === 'string') return url((w) => `<a href={\`mailto:\${${w}}\`} ${A}>{${w}}</a>`);
      break;
    case 'phone':
      if (t === 'string') return url((w) => `<a href={\`tel:\${${w}}\`} ${A}>{${w}}</a>`);
      break;
    case 'object':
    case 'list':
      // 묶음 · 하위 목록은 값 그대로 넘기고 화면에서 그린다 (상세). 목록에서는 글자로
      if (detail && (acc.shape.kind === 'object' || acc.shape.kind === 'record' || isObjList(acc)))
        return { name, kind: 'raw', type: typePath(base, acc), make: v, render: (w) => blockExpr(w, acc) };
      break;
  }
  // 그 밖 — 글자로 (비면 -). 숫자만 String 으로 (나머지 plainExpr 식은 이미 글자)
  if (t === 'number') return text(n ? `${v} == null ? '-' : String(${v})` : `String(${v})`);
  return text(plainExpr(v, acc));
}
