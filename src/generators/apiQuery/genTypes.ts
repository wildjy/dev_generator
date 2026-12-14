import type { Shape } from './inferType';
import { propKey } from './naming';
import type { TypeModel } from './printType';
import { objectBody, printGuards, printInterfaces, typeExpr } from './printType';
import type { Spec } from './spec';

const EMPTY_MODEL: TypeModel = { decls: [], nameOf: new Map(), rootExpr: '', root: { kind: 'unknown' } };

/** 모델 출력: L1 = 인라인 type 하나, L2+ = interface 분리, L3+ = 예시 주석 */
function printModel(model: TypeModel, level: number): string {
  if (!model.decls.length) return '';
  if (level === 1) {
    // 루트가 가리키는 선언만 인라인으로 펼쳐서 출력
    const roots = model.decls.filter((d) => new RegExp(`\\b${d.name}\\b`).test(model.rootExpr));
    return roots.map((d) => `export type ${d.name} = ${objectBody(model, d.shape.fields, true, '', false)};`).join('\n\n');
  }
  return printInterfaces(model, level >= 3);
}

const section = (title: string, body: string) => (body.trim() ? `// ── ${title}\n${body}` : '');

/** 래퍼 필드를 인라인 타입식으로 */
const wrapperFieldLines = (fields: { key: string; shape: Shape }[]) =>
  fields.map((f) => `  ${propKey(f.key)}: ${typeExpr(EMPTY_MODEL, f.shape, true, '  ')};`);

export function genTypes(s: Spec): string {
  const L = s.level;
  const out: string[] = [];

  // ── 응답
  const resp: string[] = [];
  if (s.wrapper) {
    const fieldLines = wrapperFieldLines(s.wrapper.fields);
    if (L >= 4) {
      resp.push(
        `/** 공통 응답 래퍼 — 모든 API 가 공유 (프로젝트에 이미 있다면 그것을 사용) */\nexport interface ApiResponse<T> {\n${[...fieldLines, `  ${propKey(s.wrapper.key)}: T;`].join('\n')}\n}`,
      );
    } else {
      const kw = L === 1 ? `export type ${s.wrapper.concreteName} = {` : `export interface ${s.wrapper.concreteName} {`;
      resp.push(`${kw}\n${[...fieldLines, `  ${propKey(s.wrapper.key)}: ${s.respExpr};`].join('\n')}\n}${L === 1 ? ';' : ''}`);
    }
  }
  if (s.respModel) resp.push(printModel(s.respModel, L));
  out.push(section(`응답 타입 (${s.method} ${s.rawPath})`, resp.filter(Boolean).join('\n\n')));

  // ── 요청 Body
  const req: string[] = [];
  if (s.bodyModel) {
    req.push(printModel(s.bodyModel, L));
    if (s.bodyModel.rootExpr !== s.bodyTypeName) req.push(`export type ${s.bodyTypeName} = ${s.bodyModel.rootExpr};`);
  }
  out.push(section('요청 Body 타입', req.filter(Boolean).join('\n\n')));

  // ── L4+: 요청 파라미터를 하나의 객체 타입으로
  if (L >= 4 && s.paramsArgType === s.paramsTypeName) {
    const fields = [...s.pathParams, ...s.queryParams, ...(s.bodyMode === 'rows' ? s.bodyRows : [])].map((r) => {
      const doc = r.desc ? `  /** ${r.desc}${r.in === 'path' ? ' (경로)' : ''} */\n` : '';
      return `${doc}  ${propKey(r.name)}${r.required ? '' : '?'}: ${r.type};`;
    });
    if (s.bodyMode === 'exampleWhole') fields.push(`  /** 요청 본문 */\n  body: ${s.bodyTypeName};`);
    const ext = s.bodyMode === 'exampleFields' ? ` extends ${s.bodyTypeName}` : '';
    out.push(
      section(
        '요청 파라미터 (path + query + body 를 하나의 객체로)',
        `export interface ${s.paramsTypeName}${ext} {\n${fields.join('\n')}\n}`,
      ),
    );
  }

  // ── L5: 런타임 타입 가드
  if (L >= 5 && s.respModel?.decls.length) {
    out.push(section('런타임 타입 가드 (응답 구조 검증)', printGuards(s.respModel)));
  }

  const body = out.filter(Boolean).join('\n\n');
  return `${body || '// 이 API 는 별도로 선언할 타입이 없습니다. (응답이 원시값/void, 파라미터가 원시값)\nexport {};'}\n`;
}

/** 타입 파일에 선언된 이름들 (다른 파일에서 import 할 때 사용) */
export function declaredTypeNames(typesCode: string): string[] {
  const names = new Set<string>();
  for (const m of typesCode.matchAll(/export (?:interface|type) ([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  return [...names];
}

export function declaredGuardNames(typesCode: string): string[] {
  return [...typesCode.matchAll(/export const (is[A-Z][\w$]*)/g)].map((m) => m[1]);
}
