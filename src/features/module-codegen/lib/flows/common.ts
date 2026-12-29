/** 흐름형 모듈이 같이 쓰는 조각 — 내용 상수 · 조회 화면의 상태 · API 이름 */
import { type ApiInput, contentConst, type FieldAccess, ind, type Kit, kitOf, listRowsExpr, lit, screenName, analyzeScreen } from '@/entities/api';
import type { ContentItem, ModuleItem } from '../../model/types';
import { fieldFor, mustText, queryLine, specOf, textExpr, type Values } from '../api';
import { type Ctx, hrefOf, pageById, Uses } from '../ctx';
import { canOutClose, DIALOG_PLACES } from '../../model/modules';
import type { PageEnv } from '../env';

/** 화면 이름 바탕 — fetchNotices → Notice */
export const baseName = (api: ApiInput) => screenName(api, 'list').replace(/List$/, '');

/** API 로 채우는 조각 이름 — BannerHero · FaqFeed (API 이름이 이미 그 말이면) */
export const feedName = (api: ApiInput, kind: string) => (baseName(api).endsWith(kind) ? `${baseName(api)}Feed` : `${baseName(api)}${kind}`);

/** 직접 적은 내용 → 상수. 갈 페이지는 주소 식으로 (L3+ 는 경로 상수) */
export function contentRows(e: PageEnv, name: string, doc: string, items: ContentItem[], keys: (keyof ContentItem)[], more: Record<string, string> = {}): string {
  const rows = items.map((x) => {
    const own = keys.filter((k) => k !== 'page' && x[k].trim()).map((k) => `${k}: ${lit(x[k].trim())}`);
    const to = keys.includes('page') && pageById(e.c, x.page) ? [`href: ${e.content ? hrefOf(e.c, x.page, e.content, e.cu) : hrefOf(e.c, x.page, e.path, e.u)}`] : [];
    const extra = Object.entries(more).filter(([, x]) => x).map(([k, x]) => `${k}: ${lit(x)}`);
    return `{ ${[...own, ...to, ...extra].join(', ')} }`;
  });
  return contentConst(e.consts, name, doc, rows);
}

/** 창이 뜨는 자리 선언 — 공지 팝업 · 알림창이 같이 쓴다 */
export const placeDecl = (): string[] => ['/** 창이 뜨는 자리 (비우면 기본 자리) */', 'const PLACES = {', ...Object.entries(DIALOG_PLACES).map(([k, x]) => `  ${k}: '${x.cls}',`), '};'];
/** 창 모듈의 자리 · 밖을 누르면 닫기 속성 */
export const dialogAttrs = (e: PageEnv, m: ModuleItem): string[] => {
  const place = String(m.options.place ?? '');
  return [...(DIALOG_PLACES[place] ? [`place="${place}"`] : []), ...(m.options.outClose === true && canOutClose(e.p.page, m) ? ['outClose'] : [])];
};

/** 목록 요청에 화면이 정해 보내는 값 — 첫 페이지 · 개수 */
export function firstPage(api: ApiInput, count: string): Values {
  const a = analyzeScreen(api);
  const v: Values = {};
  const as = (type: string | undefined, x: string) => (type === 'string' ? `String(${x})` : x);
  if (a.pageParam) v[a.pageParam.name] = as(a.pageParam.type, a.offset ? '0' : String(a.pageStart));
  if (a.sizeParam) v[a.sizeParam.name] = as(a.sizeParam.type, count);
  return v;
}

/** 조회 상태 — 불러오는 중 · 오류. quiet 면 아무것도 그리지 않는다 (팝업) */
export function stateLines(k: Kit, quiet = false): string[] {
  return quiet ? ['if (!data) return null;'] : [`if (isLoading) return ${k.loading()};`, 'if (isError)', '  return (', ...ind(k.queryError(), 4), '  );'];
}

/**
 * API 로 채우는 모듈 — 조회해서 행을 내용 모양으로 바꿔 안쪽 조각(Inner)에 넘긴다.
 * spots = 자리 → 응답 필드 (title 은 꼭 있어야 한다)
 */
export function feedPart(c: Ctx, name: string, path: string, o: { api: ApiInput; item: ModuleItem; inner: string; innerFile: string; prop: string; spots: string[]; count: number; doc: string; quiet?: boolean; extra?: { sig: string; type: string; doc: string; pass: string }[] }): string[] {
  const u = new Uses();
  const k = kitOf(c.kit);
  const a = analyzeScreen(o.api);
  const map = spotFields(o.api, o.item, o.spots);
  const line = queryLine(c, u, path, o.api, firstPage(o.api, 'COUNT'), o.quiet ? 'data' : undefined);
  const state = stateLines(k, o.quiet);
  k.used.forEach((x) => u.shared.add(x));
  u.add(`./${o.innerFile}`, o.inner);
  const extra = o.extra ?? [];
  return [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    '/** 보일 개수 */',
    `const COUNT = ${o.count};`,
    '',
    ...(extra.length ? [`export interface ${name}Props {`, ...extra.flatMap((x) => [`  /** ${x.doc} */`, `  ${x.sig}: ${x.type};`]), '}', ''] : []),
    `/** ${o.doc} — ${specOf(c, o.api).fnName} 응답으로 채운다 */`,
    `export function ${name}(${extra.length ? `{ ${extra.map((x) => x.sig).join(', ')} }: ${name}Props` : ''}) {`,
    `  ${line}`,
    ...ind(state, 2),
    `  const items = ${a.rowsKey || a.entries ? listRowsExpr(a, 'data').replace(/\bdata\b/, o.quiet ? 'data' : 'data!').replace('data!!', 'data!') : o.quiet ? 'data' : 'data!'}.slice(0, COUNT).map((row) => ({`,
    ...Object.entries(map).flatMap(([spot, f]) => (f ? [`    ${spot}: ${spot === 'title' ? mustText(f) : textExpr(f)},`] : [])),
    '  }));',
    ...(o.quiet ? ['  if (!items.length) return null;'] : [`  if (!items.length) return ${k.message('보일 내용이 없습니다.')};`]),
    `  return <${o.inner}${extra.map((x) => ` ${x.pass}`).join('')} ${o.prop}={items} />;`,
    '}',
  ];
}
export function spotFields(api: ApiInput, item: ModuleItem, spots: string[]): Record<string, FieldAccess | undefined> {
  const a = analyzeScreen(api);
  const out: Record<string, FieldAccess | undefined> = {};
  for (const s of spots) out[s] = fieldFor(a, item, s, Object.values(out));
  return out;
}
