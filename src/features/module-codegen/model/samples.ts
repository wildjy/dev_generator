/** 예시 — 공통 틀만 있는 사이트부터 완성 사이트까지 */
import { bottomLink, defaultFrame, menuNode, newArea, newPage } from './defaults';
import { newBlockModule } from './modules';
import type { ModuleInput } from './types';

/** 공통 틀 — 모듈 없이 페이지 세 개를 오간다 */
function frameSample(): ModuleInput {
  const home = newPage('/', '홈');
  const about = newPage('/about', '회사 소개');
  const history = newPage('/about/history', '걸어온 길');
  const notice = newPage('/notices', '공지사항');
  const f = defaultFrame(home.id);
  return {
    pages: [home, about, history, notice],
    apis: {},
    frame: {
      ...f,
      name: '예시 회사',
      menu: [menuNode('회사 소개', about.id, [menuNode('인사말', about.id), menuNode('걸어온 길', history.id)]), menuNode('공지사항', notice.id)],
      footer: { on: true, groups: [{ id: 'g1', title: '회사', links: [{ label: '회사 소개', page: about.id }, { label: '걸어온 길', page: history.id }] }, { id: 'g2', title: '고객 지원', links: [{ label: '공지사항', page: notice.id }] }], text: '예시 회사 · 문의 help@example.com' },
      lnb: { on: true, side: 'left' },
      bottom: { mobile: [bottomLink('홈', home.id, 'home'), bottomLink('소개', about.id, 'user'), bottomLink('공지', notice.id, 'bell')], pc: [bottomLink('공지사항', notice.id, 'bell'), bottomLink('회사 소개', about.id, 'chat')] },
      strip: { on: true, text: '새 사이트를 열었습니다.', page: notice.id },
    },
  };
}

/** 격자 — 꾸밈 블록을 여러 모양으로 놓은 한 페이지 */
function gridSample(): ModuleInput {
  const top = { ...newArea({ x: 1, y: 1, w: 12, h: 4 }, '상단'), items: [newBlockModule('slider', { at: { x: 1, y: 1, w: 12, h: 4 } })] };
  const side = { ...newArea({ x: 1, y: 5, w: 4, h: 6 }, '옆', 'aside'), items: [newBlockModule('notice', { at: { x: 1, y: 1, w: 4, h: 2 } }), newBlockModule('toggle', { at: { x: 1, y: 3, w: 4, h: 2 } })] };
  const main = {
    ...newArea({ x: 5, y: 5, w: 8, h: 6 }, '본문'),
    items: [newBlockModule('heading', { at: { x: 1, y: 1, w: 8, h: 1 } }), newBlockModule('media', { at: { x: 1, y: 2, w: 8, h: 3 } }), newBlockModule('accordion', { at: { x: 1, y: 5, w: 5, h: 2 }, mobile: { order: 1 } }), newBlockModule('empty', { at: { x: 6, y: 5, w: 3, h: 2 }, mobile: { hide: true } })],
  };
  const home = newPage('/', '홈', { areas: [top, side, main], showTitle: false });
  return { pages: [home], apis: {}, frame: { ...defaultFrame(home.id), name: '격자 예시' } };
}

export const MODULE_SAMPLES: { name: string; input: () => ModuleInput }[] = [{ name: '공통 틀만 (페이지 4개)', input: frameSample }, { name: '격자 배치 (꾸밈 블록)', input: gridSample }];
