/**
 * 영어로만 적힌 설명 → 짧은 한국어 라벨. 폐쇄망이라 번역기 없이 이름의 낱말을 사전으로 옮긴다.
 * 모르는 낱말이 하나라도 있으면 null — 틀린 라벨보다 문서의 말을 쓰는 편이 낫다.
 */
import { nameWords, periodOf, sameLabel } from './period';

/** 한국어 없이 영어로만 적힌 설명인지 */
export const isEnglish = (desc: string | undefined): boolean => /[A-Za-z]{2}/.test(desc ?? '') && !/[가-힣]/.test(desc ?? '');

/** 이름 전체로 뜻이 정해지는 것 (소문자 · 낱말 붙임) */
const WHOLE: Record<string, string> = {
  q: '검색어', query: '검색어', search: '검색어', keyword: '검색어', searchterm: '검색어', searchtext: '검색어', searchkeyword: '검색어', searchquery: '검색어',
  limit: '가져올 개수', take: '가져올 개수', size: '한 페이지 개수', pagesize: '한 페이지 개수', perpage: '한 페이지 개수', pagelimit: '한 페이지 개수',
  skip: '건너뛸 개수', offset: '건너뛸 개수', page: '페이지', pageno: '페이지', pagenumber: '페이지', cursor: '다음 목록 위치',
  sort: '정렬', sortby: '정렬 기준', orderby: '정렬 기준', sortfield: '정렬 기준', sortkey: '정렬 기준',
  sortorder: '정렬 방향', sortdirection: '정렬 방향', sortdir: '정렬 방향', orderdirection: '정렬 방향',
  fields: '가져올 항목', startdate: '시작일', enddate: '종료일', instock: '재고 있음', soldout: '품절', birthdate: '생년월일', birthday: '생년월일',
  discountpercentage: '할인율', discountrate: '할인율', zipcode: '우편번호', postalcode: '우편번호', phonenumber: '전화번호', firstname: '이름', lastname: '성', username: '사용자 이름', thumbnail: '대표 이미지',
};
/** 낱말 하나씩 */
const WORD: Record<string, string> = {
  product: '상품', products: '상품', item: '항목', items: '항목', order: '주문', orders: '주문', user: '사용자', users: '사용자', member: '회원', customer: '고객', seller: '판매자', owner: '소유자', author: '작성자', writer: '작성자', reviewer: '작성자',
  id: 'ID', ids: 'ID', uuid: 'ID', no: '번호', number: '번호', code: '코드', name: '이름', title: '제목', subject: '제목', content: '내용', contents: '내용', description: '설명', memo: '메모', comment: '댓글', comments: '댓글', note: '메모', message: '메시지',
  status: '상태', state: '상태', type: '종류', category: '카테고리', categories: '카테고리', tag: '태그', tags: '태그', brand: '브랜드', group: '그룹', role: '권한', level: '등급', grade: '등급', color: '색상', weight: '무게', width: '너비', height: '높이', depth: '깊이',
  price: '가격', amount: '금액', cost: '비용', total: '전체', discount: '할인', discounted: '할인된', stock: '재고', quantity: '수량', qty: '수량', count: '개수', rating: '평점', score: '점수', review: '리뷰', reviews: '리뷰',
  email: '이메일', phone: '전화번호', mobile: '휴대전화', address: '주소', city: '도시', country: '국가', region: '지역', street: '도로명', password: '비밀번호', gender: '성별', age: '나이', language: '언어', nickname: '별명',
  image: '이미지', images: '이미지', file: '파일', files: '파일', url: '주소', link: '링크', date: '날짜', year: '연도', month: '월', payment: '결제', shipping: '배송', delivery: '배송', coupon: '쿠폰', notice: '공지', post: '게시글', cart: '장바구니',
  active: '활성', visible: '노출', deleted: '삭제', enabled: '사용', public: '공개',
};
const compose = (ws: string[]): string | null => {
  const out = ws.map((w) => (Object.hasOwn(WORD, w) ? WORD[w] : null));
  return out.length && out.every(Boolean) ? out.join(' ') : null;
};

/**
 * 응답에 담을 필드를 고르는 파라미터 (select · fields) — 행을 찾는 조건이 아니라 검색 조건에서 뺀다.
 * 화면이 쓰는 필드가 빠지면 열이 비므로 사용자가 고를 값도 아니다. 이름만으로는 정하지 않고 설명으로 확인한다
 */
export function isFieldsParam(p: { name: string; type: string; desc?: string; required: boolean }): boolean {
  return !p.required && /^string/.test(p.type) && /^(select|fields|include_?fields|select_?fields)$/i.test(p.name) && !/search|filter|검색|찾/i.test(p.desc ?? '') && /\bfields?\b|propert|column|필드|항목|속성|컬럼/i.test(p.desc ?? '');
}

/** 이름(+ 설명 · 선택지로 뜻 가리기) → 한국어 라벨, 모르면 null */
export function koLabel(name: string, desc = '', options: readonly unknown[] = []): string | null {
  const ws = nameWords(name);
  const flat = ws.join('');
  // select 는 "가져올 항목" 일 때만, order 는 방향일 때만 (주문 · 선택과 헷갈리지 않게)
  const commas = /comma[- ]separated/i.test(desc) ? ' (쉼표 구분)' : '';
  if (flat === 'fields' || (/^(select|include)$/.test(flat) && /\bfields?\b|propert|column/i.test(desc))) return `가져올 항목${commas}`;
  if (/^(order|direction|dir)$/.test(flat)) {
    if (options.some((o) => /^(asc|desc)/i.test(String(o))) || /\basc|\bdesc|direction/i.test(desc)) return '정렬 방향';
    if (/(sort|order) by|field to/i.test(desc)) return '정렬 기준';
    if (flat !== 'order' || /\bsort/i.test(desc)) return '정렬 방향';
  }
  if (Object.hasOwn(WHOLE, flat)) return WHOLE[flat];
  // createdAt · updatedDate
  if (ws.length === 2 && /^(at|date|time|datetime|dt)$/.test(ws[1])) {
    const day = sameLabel(ws[0]);
    if (day && ws[0] !== 'order' && ws[0] !== 'payment') return day;
    if (ws[0] === 'order') return '주문일';
    if (ws[0] === 'payment') return '결제일';
  }
  // minPrice · priceTo · createdFrom
  const p = periodOf(name);
  if (p?.base.length) {
    const what = (p.base.length === 1 && p.base[0] !== 'order' && p.base[0] !== 'payment' && sameLabel(p.base[0])) || compose(p.base);
    if (!what) return null;
    const amount = p.word === 'min' || p.word === 'max' || p.base.some((b) => /price|amount|cost|rating|score|stock|quantity|qty|count|age|weight/.test(b));
    return amount ? `${p.edge === 'start' ? '최소' : '최대'} ${what}` : `${what} ${p.edge === 'start' ? '시작' : '끝'}`;
  }
  if (ws.length > 1 && /^(is|has)$/.test(ws[0])) {
    const rest = compose(ws.slice(1));
    return rest && `${rest} 여부`;
  }
  return compose(ws);
}
