/** 예시 — 공통 틀만 있는 사이트부터 완성 사이트까지 */
import { bottomLink, defaultFrame, menuNode, newArea, newPage } from './defaults';
import { apiItemKey, type ApiInput, SCREEN_SAMPLES as S } from '@/entities/api';
import { addBundle, bundleOf } from './bundle';
import { newBlockModule, newContent, newItem, newStep, newTab } from './modules';
import { NOTICE_APIS, SITE_SAMPLE_APIS as A } from './sampleApis';
import type { ModuleInput, Rect } from './types';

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

const R = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const use = (...list: ApiInput[]) => Object.fromEntries(list.map((a) => [apiItemKey(a), a]));
const key = apiItemKey;

/** 회사 소개 — 슬라이드 · 소식 · 자주 묻는 질문 · 공지 팝업 */
function companySample(): ModuleInput {
  const home = newPage('/', '홈', { showTitle: false });
  const about = newPage('/about', '회사 소개');
  const support = newPage('/support', '고객 지원');
  const news = newPage('/notices', '공지사항');
  const view = newPage('/notices/[noticeId]', '공지사항 상세');
  home.areas = [
    { ...newArea(R(1, 1, 12, 4), '첫 화면'), items: [newItem('hero', { at: R(1, 1, 12, 4), title: '첫 화면 슬라이드', content: [newContent({ tag: '새 소식', title: '더 나은 하루를 만드는 회사', text: '필요한 것을 제때 전합니다.', button: '회사 소개', page: about.id }), newContent({ title: '무엇이든 물어보세요', text: '자주 묻는 질문을 모았습니다.', button: '고객 지원', page: support.id })], options: { auto: true, seconds: '5' } })] },
    { ...newArea(R(1, 5, 12, 6), '본문'), items: [newItem('cards', { at: R(1, 1, 7, 5), title: '새 소식', apis: { main: key(A.fetchNotices) }, options: { count: '4', cols: '2', morePage: news.id }, after: { go: 'page', to: view.id } }), newItem('faq', { at: R(8, 1, 5, 5), title: '자주 묻는 질문', content: [newContent({ title: '방문 상담이 되나요?', text: '예약하시면 가능합니다.' }), newContent({ title: '운영 시간이 궁금합니다.', text: '평일 09:00 ~ 18:00 입니다.' })] }), newItem('popup', { at: R(1, 6, 3, 1), content: [newContent({ title: '연말 고객센터 안내', text: '12월 31일은 오후 3시까지 운영합니다.', button: '공지 보기', page: news.id })] })] },
  ];
  about.areas = [{ ...newArea(R(1, 1, 12, 8)), items: [newBlockModule('heading', { at: R(1, 1, 12, 1) }), newBlockModule('media', { at: R(1, 2, 12, 3) }), newBlockModule('accordion', { at: R(1, 5, 12, 3) })] }];
  support.areas = [{ ...newArea(R(1, 1, 12, 6)), items: [newItem('faq', { at: R(1, 1, 12, 5), title: '', apis: { main: key(A.fetchFaqs) }, content: [] })] }];
  news.areas = [{ ...newArea(R(1, 1, 12, 8)), items: [newItem('list', { at: R(1, 1, 12, 8), apis: { main: key(A.fetchNotices) }, after: { go: 'page', to: view.id } })] }];
  view.areas = [{ ...newArea(R(1, 1, 12, 6)), items: [newItem('detail', { at: R(1, 1, 12, 6), apis: { main: key(A.fetchNotice) }, options: { listPage: news.id } })] }];
  return {
    pages: [home, about, support, news, view],
    apis: use(A.fetchNotices, A.fetchNotice, A.fetchFaqs),
    frame: { ...defaultFrame(home.id), name: '예시 회사', menu: [menuNode('회사 소개', about.id), menuNode('공지사항', news.id), menuNode('고객 지원', support.id)], bottom: { mobile: [bottomLink('홈', home.id, 'home'), bottomLink('공지', news.id, 'bell'), bottomLink('고객 지원', support.id, 'chat')], pc: [] } },
  };
}

/** 게시판 — 목록 · 상세 · 등록 · 수정 · 삭제 + 로그인 */
function boardSample(): ModuleInput {
  const home = newPage('/', '홈');
  const signIn = newPage('/login', '로그인', { hide: ['lnb', 'bottom', 'crumb'] });
  const base: ModuleInput = { pages: [home, signIn], apis: use(A.fetchNotices, A.login), frame: { ...defaultFrame(home.id), name: '예시 게시판', menu: [] } };
  const { value } = addBundle(base, bundleOf(A.fetchNotices, NOTICE_APIS)!, '공지사항');
  const [list, , view] = value.pages.slice(2);
  home.areas = [{ ...newArea(R(1, 1, 12, 6)), items: [newItem('hero', { at: R(1, 1, 12, 3), content: [newContent({ title: '공지사항과 소식을 전합니다', text: '새 글은 아래에서 바로 볼 수 있습니다.' })], options: { ratio: 'low' } }), newItem('cards', { at: R(1, 4, 12, 3), title: '새 글', apis: { main: key(A.fetchNotices) }, options: { count: '4', cols: '4', morePage: list.id }, after: { go: 'page', to: view.id } })] }];
  signIn.areas = [{ ...newArea(R(4, 1, 6, 5)), items: [newItem('login', { at: R(1, 1, 6, 5), apis: { main: key(A.login) }, after: { go: 'page', to: home.id } })] }];
  value.pages.filter((p) => /new$|edit$/.test(p.url)).forEach((p) => (p.needLogin = true));
  return { ...value, frame: { ...value.frame, header: { ...value.frame.header, login: signIn.id } } };
}

/** 시설 찾기 — 지역 › 서비스 › 편의 시설을 골라 찾고, 단계로 나눠 신청한다 */
function facilitySample(): ModuleInput {
  const home = newPage('/', '홈', { showTitle: false });
  const find = newPage('/facilities', '시설 찾기');
  const view = newPage('/facilities/[facilityId]', '시설 상세');
  const apply = newPage('/facilities/[facilityId]/apply', '이용 신청', { needLogin: true });
  const mine = newPage('/my/reservations', '내 신청', { needLogin: true });
  const me = newPage('/my', '내 정보', { needLogin: true });
  const signIn = newPage('/login', '로그인', { hide: ['lnb', 'bottom', 'crumb'] });
  const region = newStep({ label: '지역', param: 'regionCode', required: true, api: key(A.fetchRegions), valueKey: 'regionCode', labelKey: 'regionName' });
  const service = newStep({ label: '서비스', param: 'serviceCode', api: key(A.fetchServices), valueKey: 'serviceCode', labelKey: 'serviceName', parents: [{ step: region.id, param: 'regionCode' }] });
  const extra = newStep({ label: '편의 시설', param: 'options', multi: true, options: [['PARKING', '주차'], ['SHOWER', '샤워실'], ['KIDS', '유아 공간']].map(([value, label]) => ({ value, label })) });
  home.areas = [{ ...newArea(R(1, 1, 12, 7)), items: [newItem('hero', { at: R(1, 1, 12, 3), content: [newContent({ title: '가까운 시설을 찾아 바로 신청하세요', text: '지역과 서비스를 고르면 됩니다.', button: '시설 찾기', page: find.id })], options: { ratio: 'low' } }), newItem('faq', { at: R(1, 4, 12, 3), title: '이용 안내', content: [newContent({ title: '신청은 언제까지 되나요?', text: '이용일 하루 전까지 됩니다.' }), newContent({ title: '취소할 수 있나요?', text: '내 신청에서 확인한 뒤 고객센터로 알려 주세요.' })] })] }];
  find.areas = [{ ...newArea(R(1, 1, 12, 9)), items: [newItem('chips', { at: R(1, 1, 12, 9), apis: { main: key(A.fetchFacilities) }, steps: [region, service, extra], after: { go: 'page', to: view.id } })] }];
  const detail = newItem('detail', { apis: { main: key(A.fetchFacility) }, options: { listPage: find.id } });
  const review = newItem('reviews', { apis: { main: key(A.fetchFacilityReviews), create: key(A.createFacilityReview), remove: key(A.deleteFacilityReview) }, options: { count: '5' } });
  view.areas = [{ ...newArea(R(1, 1, 9, 9)), items: [newItem('tabs', { at: R(1, 1, 9, 9), tabs: [newTab('시설 안내', [detail]), newTab('후기', [review])] })] }, { ...newArea(R(10, 1, 3, 4), '신청', 'aside'), items: [newItem('faq', { at: R(1, 1, 3, 3), title: '신청 전에', content: [newContent({ title: '준비물', text: '운동복과 수건을 챙겨 주세요.' })] })] }];
  apply.areas = [{ ...newArea(R(3, 1, 8, 7)), items: [newItem('steps', { at: R(1, 1, 8, 7), apis: { main: key(A.createReservation) }, options: { listPage: view.id }, after: { go: 'page', to: mine.id } })] }];
  mine.areas = [{ ...newArea(R(1, 1, 12, 7)), items: [newItem('list', { at: R(1, 1, 12, 7), apis: { main: key(A.fetchReservations) } })] }];
  me.areas = [{ ...newArea(R(3, 1, 8, 6)), items: [newItem('profile', { at: R(1, 1, 8, 6), apis: { main: key(A.fetchMe), edit: key(A.updateMe) } })] }];
  signIn.areas = [{ ...newArea(R(4, 1, 6, 5)), items: [newItem('login', { at: R(1, 1, 6, 5), apis: { main: key(A.login) }, after: { go: 'page', to: home.id } })] }];
  detail.options.goPage = apply.id;
  const f = defaultFrame(home.id);
  return {
    pages: [home, find, view, apply, mine, me, signIn],
    apis: use(A.fetchRegions, A.fetchServices, A.fetchFacilities, A.fetchFacility, A.fetchFacilityReviews, A.createFacilityReview, A.deleteFacilityReview, A.createReservation, A.fetchReservations, A.fetchMe, A.updateMe, A.login),
    frame: { ...f, name: '예시 시설', menu: [menuNode('시설 찾기', find.id), menuNode('내 정보', me.id, [menuNode('내 정보', me.id), menuNode('내 신청', mine.id)])], header: { ...f.header, login: signIn.id }, bottom: { mobile: [bottomLink('홈', home.id, 'home'), bottomLink('찾기', find.id, 'search'), bottomLink('내 신청', mine.id, 'list'), bottomLink('내 정보', me.id, 'user')], pc: [] } },
  };
}

/** 관리자 — 요약 그래프 · 주문 · 상품 */
function adminSample(): ModuleInput {
  const home = newPage('/', '현황');
  const orders = newPage('/orders', '주문 관리');
  const order = newPage('/orders/[orderId]', '주문 상세');
  const base: ModuleInput = { pages: [home, orders, order], apis: use(A.fetchSalesSummary, S.fetchAdminOrders, S.updateOrdersStatus, S.fetchOrderDetail), frame: { ...defaultFrame(home.id), name: '예시 관리자', menu: [menuNode('현황', home.id), menuNode('주문 관리', orders.id)], lnb: { on: false, side: 'left' } } };
  home.areas = [{ ...newArea(R(1, 1, 12, 9)), items: [newItem('summary', { at: R(1, 1, 12, 9), apis: { main: key(A.fetchSalesSummary) }, options: { chart_orderStatuses: 'share' } })] }];
  orders.areas = [{ ...newArea(R(1, 1, 12, 9)), items: [newItem('list', { at: R(1, 1, 12, 9), apis: { main: key(S.fetchAdminOrders), bulk: key(S.updateOrdersStatus) }, after: { go: 'page', to: order.id } })] }];
  order.areas = [{ ...newArea(R(1, 1, 12, 7)), items: [newItem('detail', { at: R(1, 1, 12, 7), apis: { main: key(S.fetchOrderDetail) }, options: { listPage: orders.id } })] }];
  const products = [S.fetchSortedProducts, S.fetchProduct, S.createProduct, S.updateProduct, S.deleteProduct];
  return addBundle(base, bundleOf(S.fetchSortedProducts, products)!, '상품').value;
}

export const MODULE_SAMPLES: { name: string; input: () => ModuleInput }[] = [
  { name: '회사 소개 (슬라이드 · 소식 · 질문 · 팝업)', input: companySample },
  { name: '게시판 (목록 · 상세 · 등록 · 수정 · 로그인)', input: boardSample },
  { name: '시설 찾기 (조건 칩 · 후기 · 단계 신청)', input: facilitySample },
  { name: '관리자 (요약 그래프 · 주문 · 상품)', input: adminSample },
  { name: '공통 틀만 (페이지 4개)', input: frameSample },
  { name: '격자 배치 (꾸밈 블록)', input: gridSample },
];
