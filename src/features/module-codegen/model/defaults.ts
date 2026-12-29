/** 처음 값 · 새 페이지 · 새 영역 */
import { COLS, FINE } from './types';
import type { Area, FrameIcon, MenuNode, ModuleInput, ModuleSettings, Rect, SiteFrame, SitePage } from './types';

let seq = 0;
/** 겹치지 않는 id — 저장된 입력과도 겹치지 않게 시각을 붙인다 */
export const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

export const newArea = (at: Rect, name = '본문', tag: Area['tag'] = 'section'): Area => ({ id: uid('a'), name, tag, at, items: [] });
export const newPage = (url: string, title: string, o: Partial<SitePage> = {}): SitePage => ({ id: uid('p'), url, title, areas: [], cols: COLS, needLogin: false, showTitle: true, hide: [], ...o });
/** 12칸으로 적은 자리 → 48칸 자리 */
export const twelfth = (x: number, y: number, w: number, h: number): Rect => ({ x: (x - 1) * FINE + 1, y, w: w * FINE, h });
export const menuNode = (label: string, page: string, children: MenuNode[] = []): MenuNode => ({ id: uid('m'), label, page, children });
export const bottomLink = (label: string, page: string, icon: FrameIcon) => ({ id: uid('b'), label, page, icon });

/** 시작 틀 — 페이지의 1차 레이아웃. 여러 개를 고르면 아래로 이어 붙는다 (model/edit `toggleLayout`) */
export const LAYOUTS: { id: string; label: string; areas: () => Area[] }[] = [
  { id: 'one', label: '한 칸', areas: () => [newArea(twelfth(1, 1, 12, 8))] },
  { id: 'side', label: '옆 + 본문', areas: () => [newArea(twelfth(1, 1, 3, 8), '옆', 'aside'), newArea(twelfth(4, 1, 9, 8))] },
  { id: 'top', label: '상단 + 옆 + 본문', areas: () => [newArea(twelfth(1, 1, 12, 3), '상단'), newArea(twelfth(1, 4, 3, 8), '옆', 'aside'), newArea(twelfth(4, 4, 9, 8))] },
  { id: 'two', label: '두 칸', areas: () => [newArea(twelfth(1, 1, 6, 8), '왼쪽'), newArea(twelfth(7, 1, 6, 8), '오른쪽')] },
].map((l) => ({ ...l, areas: () => l.areas().map((a) => ({ ...a, layout: l.id })) }));

export const defaultFrame = (home: string): SiteFrame => ({
  name: '우리 사이트',
  menu: [menuNode('홈', home)],
  header: { on: true, scroll: 'hide', drawer: 'right', logo: 'left', login: '' },
  footer: { on: true, groups: [], text: '문의 help@example.com' },
  lnb: { on: false, side: 'left' },
  bottom: { mobile: [], pc: [] },
  crumb: true,
  toTop: true,
  strip: { on: false, text: '', page: '' },
  provider: true,
});

export const defaultModuleInput = (): ModuleInput => {
  const home = newPage('/', '홈', { areas: LAYOUTS[0].areas() });
  return { frame: defaultFrame(home.id), pages: [home], apis: {} };
};
export const defaultModuleSettings = (): ModuleSettings => ({ sharedUiPath: '@/shared/ui/sharedUI' });
