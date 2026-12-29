/** 예시 사이트의 API — 3단계 예시(상품 · 공지)에 없는 것만 */
import { type ApiInput, emptyParam, SCREEN_SAMPLES } from '@/entities/api';

const { api, json, fetchNotice, fetchNotices, login } = SCREEN_SAMPLES;
const noticeId = () => emptyParam({ name: 'noticeId', type: 'number', in: 'path', desc: '공지 ID' });

const createNotice = api({ url: 'POST https://api.example.com/api/v1/notices', method: 'POST', purpose: 'mutation', domain: 'notice', fnName: 'createNotice', description: '공지사항 등록', typeName: 'NoticeCreated', bodyExample: json({ title: '연말 배송 안내', content: '12월 31일 주문은 1월 2일에 발송합니다.', pinned: false }), responseExample: json({ noticeId: 13 }) });
const updateNotice = api({ url: 'PUT https://api.example.com/api/v1/notices/{noticeId}', method: 'PUT', purpose: 'mutation', domain: 'notice', fnName: 'updateNotice', description: '공지사항 수정', typeName: 'NoticeUpdated', params: [noticeId()], bodyExample: json({ title: '연말 배송 안내', content: '12월 31일 주문은 1월 2일에 발송합니다.', pinned: true }), responseExample: json({ noticeId: 12 }) });
const deleteNotice = api({ url: 'DELETE https://api.example.com/api/v1/notices/{noticeId}', method: 'DELETE', purpose: 'mutation', domain: 'notice', fnName: 'deleteNotice', description: '공지사항 삭제', typeName: 'NoticeDeleted', params: [noticeId()], responseExample: json({ noticeId: 12 }) });

const fetchBanners = api({
  url: 'GET https://api.example.com/api/v1/banners', method: 'GET', purpose: 'query', domain: 'banner', fnName: 'fetchBanners', description: '메인 배너', typeName: 'BannerList',
  responseExample: json([
    { bannerId: 1, title: '새 상품을 만나 보세요', description: '이번 주에 들어온 상품입니다.', imageUrl: 'https://example.com/banner-1.png', linkUrl: '/products' },
    { bannerId: 2, title: '연말 배송 안내', description: null, imageUrl: null, linkUrl: null },
  ]),
});
const fetchFaqs = api({
  url: 'GET https://api.example.com/api/v1/faqs', method: 'GET', purpose: 'query', domain: 'faq', fnName: 'fetchFaqs', description: '자주 묻는 질문', typeName: 'FaqList',
  responseExample: json({ items: [{ faqId: 1, question: '배송은 얼마나 걸리나요?', answer: '보통 2~3일 걸립니다.', categoryName: '배송' }, { faqId: 2, question: '반품은 어떻게 하나요?', answer: '받은 날부터 7일 안에 신청해 주세요.', categoryName: '반품' }] }),
});

/* 시설 찾기 · 예약 */
const { withSchema, pageParams } = SCREEN_SAMPLES;
const q = (name: string, desc: string, o: Partial<ReturnType<typeof emptyParam>> = {}) => emptyParam({ name, in: 'query', required: false, desc, ...o });
const get = (path: string, domain: string, fnName: string, description: string, typeName: string, params: ReturnType<typeof emptyParam>[], response: unknown) => api({ url: `GET https://api.example.com/api/v1${path}`, method: 'GET', purpose: 'query', domain, fnName, description, typeName, params, responseExample: json(response) });
const send = (method: 'POST' | 'PUT' | 'DELETE', path: string, domain: string, fnName: string, description: string, typeName: string, params: ReturnType<typeof emptyParam>[], body: unknown, response: unknown) => api({ url: `${method} https://api.example.com/api/v1${path}`, method, purpose: 'mutation', domain, fnName, description, typeName, params, ...(body ? { bodyExample: json(body) } : {}), responseExample: json(response) });

/** 목록 세트에 붙일 기능(검색 · 필터 · 분류 탭 · 정렬 · 페이지 번호)이 모두 되는 목록 — 목 서버도 조건대로 거른다 */
const GOODS: [string, string, number][] = [
  ['무선 키보드', '주변기기', 39000], ['27인치 모니터', '주변기기', 219000], ['노트북 거치대', '주변기기', 25000], ['무선 마우스', '주변기기', 19000], ['웹캠', '주변기기', 57000], ['USB-C 허브', '주변기기', 32000], ['블루투스 스피커', '주변기기', 89000], ['유선 키보드', '주변기기', 15000],
  ['높이 조절 책상', '가구', 289000], ['사무용 의자', '가구', 159000], ['3단 책장', '가구', 69000], ['모니터 받침대', '가구', 29000], ['접이식 테이블', '가구', 45000], ['이동식 서랍', '가구', 79000], ['벽 선반', '가구', 22000], ['발 받침대', '가구', 18000],
  ['스탠드 조명', '생활', 42000], ['텀블러', '생활', 17000], ['탁상시계', '생활', 23000], ['담요', '생활', 27000], ['가습기', '생활', 49000], ['멀티탭', '생활', 12000], ['수납 상자', '생활', 9000], ['디퓨저', '생활', 21000],
];
const searchGoods = withSchema(
  get(
    '/goods?keyword={keyword}&categoryName={categoryName}&saleStatus={saleStatus}&minPrice={minPrice}&maxPrice={maxPrice}&sort={sort}&page={page}&size={size}', 'goods', 'searchGoods', '상품 찾기 (검색 · 필터 · 탭 · 정렬 · 페이지 번호 모두)', 'GoodsPage',
    [
      q('keyword', '검색어 (상품명)'),
      q('categoryName', '분류', { enum: ['주변기기', '가구', '생활'] }),
      q('saleStatus', '판매 상태', { enum: ['판매 중', '품절'] }),
      q('minPrice', '최저 가격', { type: 'number', rules: { min: 0 } }),
      q('maxPrice', '최고 가격', { type: 'number', rules: { min: 0 } }),
      q('sort', '정렬', { enum: Object.keys(SCREEN_SAMPLES.SORT_LABEL) }),
      ...pageParams,
    ],
    { totalCount: GOODS.length, items: GOODS.map(([goodsName, categoryName, price], i) => ({ goodsId: i + 1, goodsName, categoryName, saleStatus: i % 6 === 5 ? '품절' : '판매 중', price, createdAt: `2026-12-${String(1 + ((i * 7) % 24)).padStart(2, '0')}T09:00:00` })) },
  ),
  { 'items[].goodsName': { desc: '상품명' }, 'items[].categoryName': { desc: '분류' }, 'items[].saleStatus': { desc: '판매 상태' }, 'items[].price': { desc: '가격' }, 'items[].createdAt': { format: 'date-time', desc: '등록일' } },
);

const fetchRegions = get('/regions', 'facility', 'fetchRegions', '지역 목록', 'RegionList', [], [{ regionCode: 'SEOUL', regionName: '서울' }, { regionCode: 'GYEONGGI', regionName: '경기' }, { regionCode: 'BUSAN', regionName: '부산' }]);
const fetchServices = get('/services?regionCode={regionCode}', 'facility', 'fetchServices', '지역의 서비스 목록', 'ServiceList', [q('regionCode', '지역 코드', { required: true })], [{ serviceCode: 'SWIM', serviceName: '수영' }, { serviceCode: 'GYM', serviceName: '헬스' }, { serviceCode: 'YOGA', serviceName: '요가' }]);
const fetchFacilities = withSchema(
  get('/facilities?regionCode={regionCode}&serviceCode={serviceCode}&options={options}&page={page}&size={size}', 'facility', 'fetchFacilities', '시설 목록', 'FacilityPage', [q('regionCode', '지역 코드', { required: true }), q('serviceCode', '서비스 코드'), q('options', '편의 시설', { type: 'string[]' }), ...pageParams], {
    totalCount: 3,
    items: [
      { facilityId: 31, facilityName: '한강 수영장', regionName: '서울', serviceName: '수영', price: 9000, openTime: '06:00 ~ 22:00' },
      { facilityId: 32, facilityName: '숲속 체육관', regionName: '서울', serviceName: '헬스', price: 12000, openTime: '07:00 ~ 23:00' },
      { facilityId: 33, facilityName: '바른 요가', regionName: '서울', serviceName: '요가', price: 15000, openTime: '09:00 ~ 21:00' },
    ],
  }),
  { 'items[].facilityName': { desc: '시설' }, 'items[].regionName': { desc: '지역' }, 'items[].serviceName': { desc: '서비스' }, 'items[].price': { desc: '이용료' }, 'items[].openTime': { desc: '여는 시간' } },
);
const facilityId = () => emptyParam({ name: 'facilityId', type: 'number', in: 'path', desc: '시설 ID' });
const fetchFacility = withSchema(
  get('/facilities/{facilityId}', 'facility', 'fetchFacility', '시설 상세', 'FacilityDetail', [facilityId()], { facilityId: 31, facilityName: '한강 수영장', regionName: '서울', serviceName: '수영', price: 9000, openTime: '06:00 ~ 22:00', address: '서울시 예시구 예시로 31', description: '25m 레인 6개와 어린이 풀이 있습니다.' }),
  { facilityName: { desc: '시설' }, regionName: { desc: '지역' }, serviceName: { desc: '서비스' }, price: { desc: '이용료' }, openTime: { desc: '여는 시간' }, address: { desc: '주소' }, description: { desc: '소개' } },
);
const fetchFacilityReviews = get('/facilities/{facilityId}/reviews?page={page}&size={size}', 'facilityReview', 'fetchFacilityReviews', '시설 후기', 'FacilityReviewPage', [facilityId(), ...pageParams], {
  totalCount: 3,
  items: [
    { reviewId: 1, writer: '홍길동', rating: 5, comment: '물이 깨끗해요.', createdAt: '2026-12-20T09:00:00', isMine: true },
    { reviewId: 2, writer: '김철수', rating: 4, comment: '주차가 편합니다.', createdAt: '2026-12-19T18:30:00', isMine: false },
    { reviewId: 3, writer: '이영희', rating: 3, comment: '주말에는 붐벼요.', createdAt: '2026-12-18T12:10:00', isMine: false },
  ],
});
const createFacilityReview = send('POST', '/facilities/{facilityId}/reviews', 'facilityReview', 'createFacilityReview', '후기 쓰기', 'FacilityReviewCreated', [facilityId()], { rating: 5, comment: '물이 깨끗해요.' }, { reviewId: 4 });
const deleteFacilityReview = send('DELETE', '/facilities/{facilityId}/reviews/{reviewId}', 'facilityReview', 'deleteFacilityReview', '후기 지우기', 'FacilityReviewDeleted', [facilityId(), emptyParam({ name: 'reviewId', type: 'number', in: 'path', desc: '후기 ID' })], null, { reviewId: 1 });
const createReservation = send('POST', '/facilities/{facilityId}/reservations', 'reservation', 'createReservation', '이용 신청', 'ReservationCreated', [facilityId(), ...[emptyParam({ name: 'applicantName', in: 'body', desc: '신청자' }), emptyParam({ name: 'phone', in: 'body', desc: '연락처' }), emptyParam({ name: 'useDate', in: 'body', desc: '이용일', rules: { format: 'date' } }), emptyParam({ name: 'peopleCount', type: 'number', in: 'body', desc: '인원', rules: { integer: true, min: 1, max: 20 } }), emptyParam({ name: 'request', in: 'body', required: false, desc: '요청 사항', rules: { maxLength: 200 } }), emptyParam({ name: 'agreed', type: 'boolean', in: 'body', desc: '이용 규칙에 동의' })]], null, { reservationId: 501 });
const fetchReservations = withSchema(
  get('/reservations?status={status}&page={page}&size={size}', 'reservation', 'fetchReservations', '내 신청 목록', 'ReservationPage', [q('status', '상태', { enum: ['REQUESTED', 'CONFIRMED', 'CANCELLED'] }), ...pageParams], { totalCount: 2, items: [{ reservationId: 501, facilityName: '한강 수영장', status: 'REQUESTED', useDate: '2027-01-08', peopleCount: 2 }, { reservationId: 488, facilityName: '바른 요가', status: 'CONFIRMED', useDate: '2026-12-30', peopleCount: 1 }] }),
  { 'items[].reservationId': { desc: '신청 번호' }, 'items[].facilityName': { desc: '시설' }, 'items[].status': { enum: ['REQUESTED', 'CONFIRMED', 'CANCELLED'], desc: '상태' }, 'items[].useDate': { format: 'date', desc: '이용일' }, 'items[].peopleCount': { desc: '인원' } },
);
const meShape = { name: '홍길동', email: 'hong@example.com', phone: '010-0000-0000', birthDate: '1990-01-01', marketingAgreed: false };
const meDesc = { name: { desc: '이름' }, email: { format: 'email', desc: '이메일' }, phone: { desc: '연락처' }, birthDate: { format: 'date', desc: '생년월일' }, marketingAgreed: { desc: '소식 받기' } };
const fetchMe = withSchema(get('/members/me', 'member', 'fetchMe', '내 정보', 'Me', [], meShape), meDesc);
const updateMe = send('PUT', '/members/me', 'member', 'updateMe', '내 정보 수정', 'MeUpdated', [emptyParam({ name: 'name', in: 'body', desc: '이름' }), emptyParam({ name: 'email', in: 'body', desc: '이메일', rules: { format: 'email' } }), emptyParam({ name: 'phone', in: 'body', desc: '연락처' }), emptyParam({ name: 'marketingAgreed', type: 'boolean', in: 'body', required: false, desc: '소식 받기' })], null, { name: '홍길동' });

/* 관리자 */
const fetchSalesSummary = withSchema(
  get('/admin/summary', 'dashboard', 'fetchSalesSummary', '오늘의 현황', 'SalesSummary', [], {
    orderCount: 128, salesAmount: 4520000, cancelCount: 3, newMemberCount: 37,
    dailySales: [320, 410, 290, 520, 610, 480, 452].map((n, i) => ({ date: `2026-12-${22 + i}`, amount: n * 10000 })),
    categorySales: [['주변기기', 182], ['모니터', 121], ['노트북', 87], ['소프트웨어', 34]].map(([categoryName, amount]) => ({ categoryName, amount: Number(amount) * 10000 })),
    orderStatuses: [['결제완료', 54], ['배송중', 41], ['배송완료', 30], ['취소', 3]].map(([statusName, count]) => ({ statusName, count })),
  }),
  { orderCount: { desc: '오늘 주문' }, salesAmount: { desc: '오늘 매출' }, cancelCount: { desc: '취소 요청' }, newMemberCount: { desc: '새 회원' }, dailySales: { desc: '날짜별 매출' }, categorySales: { desc: '분류별 매출' }, orderStatuses: { desc: '주문 상태' } },
);

/* 쇼핑몰 */
const bodyOf = (name: string, desc: string, o: Partial<ReturnType<typeof emptyParam>> = {}) => emptyParam({ name, in: 'body', desc, ...o });
const signUp = send('POST', '/members', 'member', 'signUp', '회원 가입', 'SignedUp', [bodyOf('loginId', '아이디', { rules: { minLength: 4, maxLength: 20 } }), bodyOf('password', '비밀번호', { rules: { minLength: 8 } }), bodyOf('name', '이름'), bodyOf('phone', '휴대폰 번호'), bodyOf('verifyToken', '휴대폰 인증 결과'), bodyOf('email', '이메일', { required: false, rules: { format: 'email' } })], null, { memberId: 7 });
const checkLoginId = get('/members/check-id?loginId={loginId}', 'member', 'checkLoginId', '아이디 중복 확인', 'LoginIdCheck', [q('loginId', '아이디', { required: true })], { available: true });
const sendPhoneCode = send('POST', '/phone-codes', 'member', 'sendPhoneCode', '인증번호 발송', 'PhoneCodeSent', [bodyOf('phone', '휴대폰 번호'), bodyOf('purpose', '용도', { enum: ['SIGN_UP', 'RESET_PASSWORD'] })], null, { requestId: 'req-1', expiresInSeconds: 180 });
const verifyPhoneCode = send('POST', '/phone-codes/verify', 'member', 'verifyPhoneCode', '인증번호 확인', 'PhoneCodeVerified', [bodyOf('requestId', '발송 번호'), bodyOf('phone', '휴대폰 번호'), bodyOf('code', '인증번호')], null, { verified: true, verifyToken: 'verify-token-1' });
const resetPassword = send('POST', '/members/password/reset', 'member', 'resetPassword', '비밀번호 다시 정하기', 'PasswordReset', [bodyOf('loginId', '아이디'), bodyOf('verifyToken', '휴대폰 인증 결과'), bodyOf('newPassword', '새 비밀번호', { rules: { minLength: 8 } })], null, { memberId: 7 });
const cartItemId = () => emptyParam({ name: 'cartItemId', type: 'number', in: 'path', desc: '장바구니 줄 ID' });
const fetchCartItems = get('/cart/items', 'cart', 'fetchCartItems', '장바구니', 'CartItemList', [], [
  { cartItemId: 1, productId: 11, productName: '무선 키보드', imageUrl: null, price: 39000, quantity: 1 },
  { cartItemId: 2, productId: 12, productName: '27인치 모니터', imageUrl: null, price: 219000, quantity: 2 },
  { cartItemId: 3, productId: 13, productName: '노트북 거치대', imageUrl: null, price: 25000, quantity: 1 },
]);
const updateCartItem = send('PUT', '/cart/items/{cartItemId}', 'cart', 'updateCartItem', '장바구니 수량 바꾸기', 'CartItemUpdated', [cartItemId(), bodyOf('quantity', '수량', { type: 'number', rules: { integer: true, min: 1 } })], null, { cartItemId: 1, quantity: 2 });
const deleteCartItem = send('DELETE', '/cart/items/{cartItemId}', 'cart', 'deleteCartItem', '장바구니에서 빼기', 'CartItemDeleted', [cartItemId()], null, { cartItemId: 1 });
const createOrder = send('POST', '/orders', 'order', 'createOrder', '주문하기', 'OrderCreated', [bodyOf('receiverName', '받는 사람'), bodyOf('receiverPhone', '연락처'), bodyOf('zipCode', '우편번호', { rules: { pattern: '^\\d{5}$' } }), bodyOf('address', '주소'), bodyOf('deliveryRequest', '배송 요청', { required: false }), bodyOf('payMethod', '결제 방법', { enum: ['CARD', 'BANK_TRANSFER'] })], null, { orderId: 1001 });

export const NOTICE_APIS: ApiInput[] = [fetchNotices, fetchNotice, createNotice, updateNotice, deleteNotice];
export const SITE_SAMPLE_APIS = { searchGoods, fetchNotices, fetchNotice, createNotice, updateNotice, deleteNotice, fetchBanners, fetchFaqs, login, fetchRegions, fetchServices, fetchFacilities, fetchFacility, fetchFacilityReviews, createFacilityReview, deleteFacilityReview, createReservation, fetchReservations, fetchMe, updateMe, fetchSalesSummary, signUp, checkLoginId, sendPhoneCode, verifyPhoneCode, resetPassword, fetchCartItems, updateCartItem, deleteCartItem, createOrder };
