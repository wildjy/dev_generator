/** 모듈 → 페이지 안의 JSX. 모듈마다 필요한 import · 상태 · 파일은 env 에 더한다 */
import { type ApiInput, blockJsx, hasBack, isIdent, propKey, screenCall, viewButton } from '@/entities/api';
import type { ModuleItem, SitePage } from '../model/types';
import { apiOf, idSource, itemKeys, resultField } from './bind';
import { argName, type Ctx, hrefOf, ind, pageById, type SiteScreen } from './ctx';
import type { PageEnv } from './env';
import { allItems, domId, useRouter } from './env';
import { FLOWS } from './flows';
import { checkAttrs } from './flows/phone';
import { boundKey, importScreen, linkTarget, removeScreen, screenOf, useScreen } from './screens';

/** 이 모듈이 주소의 값을 숫자로 받는지 */
export const numericParam = (c: Ctx, page: SitePage, item: ModuleItem): boolean => idSource(page, item)?.from === 'page' && !!boundKey(c.v, page, item)?.num;
/** 주소 값을 숫자로 쓰는 곳이 하나라도 있는지 — 있으면 숫자로 읽고, 글자로 받는 곳에는 바꿔 넘긴다 */
export const pageParamNum = (c: Ctx, page: SitePage): boolean => allItems(page.areas.flatMap((a) => a.items)).some((i) => numericParam(c, page, i));

/** 주소의 값 식 — L4+ 는 이미 해석한 값, 그 아래는 글자 */
export function pageValue(e: PageEnv, num: boolean): string {
  e.param.used = true;
  const local = argName(e.p.param!);
  if (e.c.level < 4) return num ? `Number(${local})` : local;
  return num === pageParamNum(e.c, e.p.page) ? local : `${num ? 'Number' : 'String'}(${local})`;
}

/** 같은 페이지의 목록에서 고른 값 — 상태를 하나 만든다 (목록 · 상세 중 먼저 그리는 쪽이) */
function pickedState(e: PageEnv, target: string, num: boolean): string {
  const had = e.picked.get(target);
  if (had) return had.name;
  const name = e.picked.size ? `picked${e.picked.size + 1}` : 'picked';
  e.picked.set(target, { name, num });
  e.u.react('useState');
  e.state.push(`const [${name}, set${name[0].toUpperCase()}${name.slice(1)}] = useState<${num ? 'number' : 'string'} | null>(null);`);
  return name;
}
const setter = (n: string) => `set${n[0].toUpperCase()}${n.slice(1)}`;

/** 이 모듈이 받는 항목 값 — null 이면 받을 것이 없다. picked = 아직 고르지 않았을 수 있는 상태 이름 */
export function itemValue(e: PageEnv, m: ModuleItem): { key: string; expr: string; picked: string | null } | null {
  const k = boundKey(e.c.v, e.p.page, m);
  if (!k) return null;
  if (idSource(e.p.page, m)!.from === 'page') return { key: k.key, expr: pageValue(e, k.num), picked: null };
  const name = pickedState(e, m.id, k.num);
  return { key: k.key, expr: name, picked: name };
}

/** 눌러서 갈 페이지 버튼 — 갈 곳에 주소 값이 있으면 이 페이지의 값을 넘긴다 */
export function goButton(e: PageEnv, label: string, pageId: string, primary = false, value?: string): string[] {
  const to = pageById(e.c, pageId);
  if (!to) return [];
  useRouter(e);
  const ui = { kit: e.c.kit, used: e.u.shared };
  return viewButton(ui, label, { onClick: `() => router.push(${hrefOf(e.c, pageId, e.path, e.u, value ?? (to.param && e.p.param ? pageValue(e, pageParamNum(e.c, e.p.page)) : undefined))})`, primary });
}
const buttonRow = (buttons: string[]) => (buttons.length ? ['<div className="flex flex-wrap justify-end gap-2">', ...ind(buttons, 2), '</div>'] : []);

/** 저장 · 로그인한 뒤 할 일 — onSuccess 속성 줄. 없으면 빈 배열 */
export function afterAttr(e: PageEnv, m: ModuleItem, value: string | null, o: { note?: string; name?: string; done?: string[] } = {}): string[] {
  const { c } = e;
  const to = m.after.go === 'page' ? pageById(c, m.after.to) : undefined;
  const lines = [...(o.note ? [`// ${o.note}`] : []), ...(o.done ?? [])];
  let arg = '';
  if (to) {
    useRouter(e);
    let id: string | undefined;
    if (to.param && value !== null) id = value;
    else if (to.param && e.p.param) id = pageValue(e, pageParamNum(c, e.p.page));
    else if (to.param) {
      const f = resultField(apiOf(c.v, m)!, to.param);
      if (f) {
        arg = 'result';
        id = `result${/^[A-Za-z_$][\w$]*$/.test(f.key) ? `.${f.key}` : `[${JSON.stringify(f.key)}]`}${f.nullable ? " ?? ''" : ''}`;
      }
    }
    lines.push(`router.push(${hrefOf(c, to.page.id, e.path, e.u, id)});`);
  }
  if (!lines.length || lines.every((l) => l.startsWith('//')) ) return [];
  const name = o.name ?? 'onSuccess';
  return lines.length === 1 ? [`${name}={(${arg}) => ${lines[0].replace(/;$/, '')}}`] : [`${name}={(${arg}) => {`, ...ind(lines, 2), '}}'];
}

const dot = (o: string, k: string) => (isIdent(k) ? `${o}.${k}` : `${o}[${JSON.stringify(k)}]`);
const tag = (comp: string, attrs: string[]) => (attrs.length === 1 && attrs[0].length < 90 ? [`<${comp} ${attrs[0]} />`] : attrs.length ? [`<${comp}`, ...ind(attrs, 2), '/>'] : [`<${comp} />`]);

/** 어느 모듈의 항목 값을 다른 API 의 타입(숫자 · 글자)에 맞춰 — 리뷰 쓰기 · 내 정보 고치기 */
export function valueFor(e: PageEnv, m: ModuleItem, num: boolean): string | null {
  const from = idSource(e.p.page, m);
  if (!from) return null;
  if (from.from === 'page') return pageValue(e, num);
  const id = itemValue(e, m);
  const mine = boundKey(e.c.v, e.p.page, m);
  return id && mine ? (mine.num === num ? id.expr : `${num ? 'Number' : 'String'}(${id.expr})`) : null;
}

/** 입력 화면 하나 — 이 모듈의 다른 자리 API 로 (리뷰 쓰기 · 내 정보 고치기). done = 저장한 뒤 할 일 */
export function formTag(e: PageEnv, m: ModuleItem, s: SiteScreen, done: string[]): string[] {
  const screen = useScreen(e.c, s);
  const comp = importScreen(e, screen);
  const key = itemKeys(screen.api!)[0];
  const id = key && valueFor(e, m, key.num);
  return tag(comp, [...(key && id ? [`${key.key}={${id}}`] : []), ...(done.length === 1 ? [`onSuccess={() => ${done[0]}}`] : [])]);
}

/** 화면형 모듈 — given = 조건 칩이 고른 값으로 부르는 결과 목록 */
export function renderScreen(e: PageEnv, m: ModuleItem, given?: { api: ApiInput; names: string[]; from: string }): string[] {
  const { c } = e;
  const { v } = c;
  const page = e.p.page;
  const made = screenOf(v, page, m);
  if (!made) return [];
  const screen = useScreen(c, made);
  const comp = importScreen(e, screen);
  const id = itemValue(e, m);
  const attrs: string[] = [];
  if (['form', 'steps', 'login', 'signup', 'password'].includes(m.def)) {
    if (screen.formChecks) attrs.push(...checkAttrs(e, m, screen.formChecks));
    if (id) attrs.push(`${id.key}={${id.expr}}`);
    attrs.push(...afterAttr(e, m, id?.expr ?? null, { note: m.def === 'login' ? 'TODO: 로그인 결과(토큰)를 프로젝트 방식으로 저장하세요' : undefined }));
  } else {
    const call = screenCall(screen, c.level);
    for (const x of given ? call.props : []) {
      // 조건 이름이 요청 값 이름과 같다 — 객체로 받으면 그대로, 하나씩 받으면 하나씩
      const body = new Set(call.spec.bodyFields?.map((f) => f.name));
      if (x.name === 'params') attrs.push(`params={${given!.from}}`);
      else if (x.name === 'body') attrs.push(`body={{ ${given!.names.filter((n) => body.has(n)).map((n) => `${propKey(n)}: ${dot(given!.from, n)}`).join(', ')} }}`);
      else if (given!.names.includes(x.name)) attrs.push(`${x.name}={${dot(given!.from, x.name)}}`);
    }
    for (const x of given ? [] : call.props) {
      if (c.level >= 4 && x.name === 'params') attrs.push(`params={{${id ? ` ${id.key === id.expr ? id.key : `${propKey(id.key)}: ${id.expr}`} ` : ''}}}`);
      else if (id && x.name === id.key) attrs.push(`${x.name}={${id.expr}}`);
    }
    if (call.select) {
      const to = linkTarget(v, page, m)!;
      if (m.after.go === 'item') {
        const num = !!itemKeys(to.api!)[0]?.num;
        const set = setter(pickedState(e, m.after.to, num));
        const { shape } = call.select;
        const same = shape.kind === 'prim' && shape.t === (num ? 'number' : 'string');
        attrs.push(`onSelect={${same ? set : `(id) => ${set}(${num ? 'Number' : 'String'}(id))`}}`);
      } else {
        useRouter(e);
        attrs.push(`onSelect={(id) => router.push(${hrefOf(c, m.after.to, e.path, e.u, 'id')})}`);
      }
    }
    const back = String(m.options.listPage ?? '');
    if (m.def === 'detail' && hasBack(screen) && pageById(c, back)) {
      useRouter(e);
      attrs.push(`onBack={() => router.push(${hrefOf(c, back, e.path, e.u)})}`);
    }
  }
  const body = tag(comp, id?.picked ? [`key={${id.picked}}`, ...attrs] : attrs);
  const buttons: string[] = [];
  const opt = (k: string) => String(m.options[k] ?? '');
  if (m.def === 'list') buttons.push(...goButton(e, '등록', opt('newPage'), true));
  if (m.def === 'login') buttons.push(...goButton(e, '비밀번호 찾기', opt('findPage')), ...goButton(e, '회원가입', opt('joinPage')));
  if (['detail', 'form', 'steps', 'signup', 'password'].includes(m.def)) buttons.push(...goButton(e, m.def !== 'detail' ? '취소' : '목록으로', opt('listPage')));
  if (m.def === 'detail') {
    buttons.push(...goButton(e, '수정', opt('editPage'), false, id?.expr));
    buttons.push(...goButton(e, opt('goLabel').trim() || '신청하기', opt('goPage'), true, id?.expr));
    const gone = removeScreen(v, m);
    if (gone && id) {
      const rs = useScreen(c, gone);
      const key = itemKeys(gone.screen.api!)[0];
      const mine = itemKeys(screen.api!)[0];
      const num = key.num === mine.num ? id.expr : `${key.num ? 'Number' : 'String'}(${id.expr})`;
      let done: string;
      if (id.picked) done = `${setter(id.picked)}(null)`;
      else {
        useRouter(e);
        // 지운 항목의 주소로 뒤로 가지 않게 replace
        done = pageById(c, opt('listPage')) ? `router.replace(${hrefOf(c, opt('listPage'), e.path, e.u)})` : 'router.back()';
      }
      buttons.push(`<${importScreen(e, rs)} ${key.key}={${num}} onSuccess={() => ${done}} />`);
    }
  }
  const all = m.def === 'list' || m.def === 'chips' ? [...buttonRow(buttons), ...body] : [...body, ...buttonRow(buttons)];
  return whenPicked(id?.picked ?? null, all, all.length > body.length);
}

/** 같은 페이지의 목록에서 고르기 전에는 안내만 */
export function whenPicked(picked: string | null, all: string[], many: boolean): string[] {
  if (!picked) return all;
  return [
    `{${picked} === null ? (`,
    '  <p className="rounded-lg border border-dashed border-gray-300 py-10 text-center text-sm text-gray-500">목록에서 고르면 여기에 보입니다.</p>',
    ') : (',
    ...(many ? ['  <>', ...ind(all, 4), '  </>'] : ind(all, 2)),
    ')}',
  ];
}

/** width = 놓인 칸 수 (12칸 기준) */
export function renderItem(e: PageEnv, item: ModuleItem, width: number, from = 0): string[] {
  if (item.def === 'block') return item.block ? blockJsx(item.block, e.consts, domId(e, item), { from: from / 12, width: width / 12 }) : [];
  const flow = FLOWS[item.def];
  return flow ? flow(e, item, width) : renderScreen(e, item);
}
