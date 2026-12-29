/** 처음 값 · 새 페이지 · 새 영역 */
import type { Area, FrameIcon, MenuNode, ModuleInput, ModuleSettings, Rect, SiteFrame, SitePage } from './types';

let seq = 0;
/** 겹치지 않는 id — 저장된 입력과도 겹치지 않게 시각을 붙인다 */
export const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

export const newArea = (at: Rect, name = '본문', tag: Area['tag'] = 'section'): Area => ({ id: uid('a'), name, tag, at, items: [] });
export const newPage = (url: string, title: string, o: Partial<SitePage> = {}): SitePage => ({ id: uid('p'), url, title, areas: [], needLogin: false, showTitle: true, hide: [], ...o });
export const menuNode = (label: string, page: string, children: MenuNode[] = []): MenuNode => ({ id: uid('m'), label, page, children });
export const bottomLink = (label: string, page: string, icon: FrameIcon) => ({ id: uid('b'), label, page, icon });

/** 시작 틀 — 페이지의 1차 레이아웃 */
export const LAYOUTS: { id: string; label: string; areas: () => Area[] }[] = [
  { id: 'one', label: '한 칸', areas: () => [newArea({ x: 1, y: 1, w: 12, h: 8 })] },
  { id: 'side', label: '옆 + 본문', areas: () => [newArea({ x: 1, y: 1, w: 3, h: 8 }, '옆', 'aside'), newArea({ x: 4, y: 1, w: 9, h: 8 })] },
  { id: 'top', label: '상단 + 옆 + 본문', areas: () => [newArea({ x: 1, y: 1, w: 12, h: 3 }, '상단'), newArea({ x: 1, y: 4, w: 3, h: 8 }, '옆', 'aside'), newArea({ x: 4, y: 4, w: 9, h: 8 })] },
  { id: 'two', label: '두 칸', areas: () => [newArea({ x: 1, y: 1, w: 6, h: 8 }, '왼쪽'), newArea({ x: 7, y: 1, w: 6, h: 8 }, '오른쪽')] },
];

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
