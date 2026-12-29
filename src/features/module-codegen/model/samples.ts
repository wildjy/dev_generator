/** 예시 — 공통 틀만 있는 사이트부터 완성 사이트까지 */
import { bottomLink, defaultFrame, menuNode, newPage } from './defaults';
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

export const MODULE_SAMPLES: { name: string; input: () => ModuleInput }[] = [{ name: '공통 틀만 (페이지 4개)', input: frameSample }];
