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

export const NOTICE_APIS: ApiInput[] = [fetchNotices, fetchNotice, createNotice, updateNotice, deleteNotice];
export const SITE_SAMPLE_APIS = { fetchNotices, fetchNotice, createNotice, updateNotice, deleteNotice, fetchBanners, fetchFaqs, login };
