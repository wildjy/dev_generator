/** 모듈 조립 미리 보기의 목 서버 — 사이트의 목록마다 여러 쪽이 되게 늘리고, 삭제 · 일괄 처리를 목록에 반영한다 */
import { analyzeScreen, isRemoveApi, sameItem } from '@/entities/api';
import { apiOf, buildSite, itemKeys, type ModuleInput, pageItems, phonePlan, qtyNeed } from '@/features/module-codegen';
import type { Level } from '@/shared/lib/generator';
import { bulkPlan, canGrow } from './buildComponentPreview';
import type { FramePayload } from './frameMessage';

/** 목록에 보일 데이터 개수 — 페이지 번호가 나오게 */
const ROWS = 23;

export function mockPlan(v: ModuleInput, level: Level): Pick<FramePayload, 'apis' | 'lists' | 'rowEdits' | 'phoneCodes'> {
  const apis = Object.values(v.apis);
  const { screens } = buildSite(v, { sharedUiPath: '' }, level, {});
  const lists: FramePayload['lists'] = [];
  const rowEdits: FramePayload['rowEdits'] = [];
  apis.forEach((api, i) => {
    const a = analyzeScreen(api);
    if (a.kind !== 'list') return;
    const screen = screens.find((s) => s.screen.api === api)?.screen;
    // 댓글 · 리뷰는 화면 컴포넌트가 아니라 조각이 부른다 — 개수는 요청의 size 로
    const talk = !screen && v.pages.some((p) => pageItems(p).some((m) => m.def === 'reviews' && apiOf(v, m) === api));
    lists.push({ api: i, pageStart: a.pageStart, pageSize: screen?.pageSize || undefined, paged: (talk || !!screen?.more) && !!a.more && level >= 2, grow: (screen || talk) && canGrow(api) ? { count: ROWS, idKey: a.idKey, columns: a.columns } : undefined });
    const detail = apis.find((x) => x.domain === api.domain && x.purpose === 'query' && x !== api && itemKeys(x).length === 1);
    const gone = apis.find((x) => isRemoveApi(x) && x.domain === api.domain && itemKeys(x).length === 1 && (!detail || sameItem(detail, x)));
    if (gone && a.idKey) rowEdits.push({ api: gone, rowKey: a.idKey, idName: null, field: null });
  });
  for (const m of v.pages.flatMap(pageItems).filter((x) => x.def === 'cart')) {
    const list = apiOf(v, m);
    const update = apiOf(v, m, 'update');
    const rowKey = list && analyzeScreen(list).idKey;
    const field = update && qtyNeed(update)?.name;
    if (rowKey && update && field) rowEdits.push({ api: update, rowKey, idName: null, field });
  }
  for (const { screen } of screens) {
    const plan = bulkPlan(screen);
    if (plan && !rowEdits.some((r) => r.api === plan.edits.api)) rowEdits.push(plan.edits);
  }
  const phoneCodes: FramePayload['phoneCodes'] = [];
  for (const m of v.pages.flatMap(pageItems).filter((x) => ['phone', 'signup', 'password'].includes(x.def))) {
    const [send, check, p] = [apiOf(v, m, 'send'), apiOf(v, m, 'check'), phonePlan(v, m)];
    if (send && check && p?.phone && p.code && !phoneCodes.some((x) => x.send === send && x.check === check)) phoneCodes.push({ send, check, phone: p.phone.name, checkPhone: p.checkPhone?.name, code: p.code.name, digits: p.digits, ok: p.ok?.key });
  }
  return { apis, lists, rowEdits, phoneCodes };
}
