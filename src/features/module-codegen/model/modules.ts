/** 모듈 목록 — 이름 · 처음 크기 · 최소 너비. 하는 일은 lib/render, 설정 화면은 ui/ItemSettings */
import { type ApiInput, BLOCKS, type BlockKind, newBlock } from '@/entities/api';
import { uid } from './defaults';
import type { ChipStep, ContentItem, ModuleId, ModuleItem, SitePage } from './types';

export interface ModuleInfo {
  id: ModuleId;
  label: string;
  hint: string;
  group: '목록 · 내용' | '팝업' | '회원' | '입력' | '구매' | '조합' | '꾸밈';
  size: { w: number; h: number };
  /** 이보다 좁으면 쓰기 어렵다 — 크기 조절이 여기서 멈춘다 */
  minW: number;
}

export const MODULES: ModuleInfo[] = [
  { id: 'list', label: '목록 세트', hint: '검색 · 필터 · 정렬 · 페이지 번호', group: '목록 · 내용', size: { w: 48, h: 7 }, minW: 12 },
  { id: 'detail', label: '상세', hint: '항목 하나 · 수정 · 삭제', group: '목록 · 내용', size: { w: 48, h: 6 }, minW: 12 },
  { id: 'cards', label: '카드 목록', hint: '앞의 몇 개만 · 더 보기', group: '목록 · 내용', size: { w: 48, h: 4 }, minW: 12 },
  { id: 'hero', label: '비주얼 슬라이드', hint: '큰 이미지 · 글 · 버튼', group: '목록 · 내용', size: { w: 48, h: 4 }, minW: 24 },
  { id: 'faq', label: '자주 묻는 질문', hint: '분류 탭 · 펼치기', group: '목록 · 내용', size: { w: 48, h: 4 }, minW: 16 },
  { id: 'chips', label: '조건 칩', hint: '조건을 차례로 골라 결과', group: '목록 · 내용', size: { w: 48, h: 8 }, minW: 16 },
  { id: 'reviews', label: '댓글 · 리뷰', hint: '쓰기 · 더 보기 · 지우기', group: '목록 · 내용', size: { w: 48, h: 5 }, minW: 16 },
  { id: 'tabs', label: '내용 탭', hint: '탭마다 다른 모듈', group: '목록 · 내용', size: { w: 48, h: 6 }, minW: 16 },
  { id: 'summary', label: '요약 · 그래프', hint: '숫자 카드 · 막대', group: '목록 · 내용', size: { w: 48, h: 4 }, minW: 16 },
  { id: 'popup', label: '공지 팝업', hint: '들어오면 뜨는 창', group: '팝업', size: { w: 12, h: 1 }, minW: 8 },
  { id: 'alert', label: '알림창 (알럿)', hint: '알리고 확인 하나', group: '팝업', size: { w: 12, h: 1 }, minW: 8 },
  { id: 'confirm', label: '확인창 (컨펌)', hint: '확인 · 취소로 묻기', group: '팝업', size: { w: 12, h: 1 }, minW: 8 },
  { id: 'login', label: '로그인', hint: '아이디 · 비밀번호', group: '회원', size: { w: 24, h: 4 }, minW: 16 },
  { id: 'signup', label: '회원가입', hint: '중복 확인 · 인증 · 약관', group: '회원', size: { w: 24, h: 8 }, minW: 16 },
  { id: 'phone', label: '휴대폰 인증', hint: '발송 · 남은 시간 · 확인', group: '회원', size: { w: 24, h: 3 }, minW: 16 },
  { id: 'password', label: '비밀번호 찾기 · 바꾸기', hint: '인증 뒤 새 비밀번호', group: '회원', size: { w: 24, h: 5 }, minW: 16 },
  { id: 'profile', label: '내 정보', hint: '보기 ↔ 고치기', group: '회원', size: { w: 32, h: 5 }, minW: 16 },
  { id: 'form', label: '등록 · 수정 폼', hint: '검증 · 저장 뒤 이동', group: '입력', size: { w: 48, h: 6 }, minW: 16 },
  { id: 'steps', label: '단계 입력', hint: '2 ~ 5단계로 나눠 적기', group: '입력', size: { w: 48, h: 6 }, minW: 16 },
  { id: 'cart', label: '장바구니', hint: '고르기 · 수량 · 합계', group: '구매', size: { w: 48, h: 6 }, minW: 16 },
  { id: 'custom', label: '조합 모듈', hint: '목록 모양 + 검색 · 탭 · 페이지 번호', group: '조합', size: { w: 48, h: 7 }, minW: 12 },
];

export const BLOCK_INFO: ModuleInfo = { id: 'block', label: '꾸밈 블록', hint: '', group: '꾸밈', size: { w: 48, h: 2 }, minW: 2 };
export const moduleInfo = (id: ModuleId): ModuleInfo => MODULES.find((m) => m.id === id) ?? BLOCK_INFO;

const BLOCK_SIZE: Record<BlockKind, { w: number; h: number }> = { heading: { w: 48, h: 1 }, notice: { w: 48, h: 1 }, accordion: { w: 48, h: 3 }, toggle: { w: 48, h: 2 }, slider: { w: 48, h: 4 }, media: { w: 48, h: 3 }, empty: { w: 24, h: 3 } };

/** 고르는 목록의 한 칸 */
export interface PaletteEntry {
  key: string;
  label: string;
  hint: string;
  group: ModuleInfo['group'];
  size: { w: number; h: number };
  make: () => ModuleItem;
  /** 모듈이 이미 고른 API — 내 모듈만 */
  apis?: Record<string, ApiInput>;
}

const blank = (def: ModuleId): ModuleItem => ({ id: uid('i'), def, title: '', at: { x: 1, y: 1, w: 1, h: 1 }, apis: {}, options: {}, after: { go: 'none', to: '' }, content: [] });
export const newContent = (o: Partial<ContentItem> = {}): ContentItem => ({ title: '', text: '', tag: '', image: '', imageMobile: '', button: '', page: '', ...o });
export const newStep = (o: Partial<ChipStep> = {}): ChipStep => ({ id: uid('s'), label: '', param: '', multi: false, required: false, look: 'chip', options: [], api: '', valueKey: '', labelKey: '', parents: [], ...o });
export const newTab = (label: string, items: ModuleItem[] = []) => ({ id: uid('t'), label, items });
/** 조합 모듈의 부품 — 차례대로 놓인다 */
export const CUSTOM_PARTS = { search: '검색', tabs: '분류 탭', count: '전체 개수', list: '목록', pages: '페이지 번호' };
export type CustomPart = keyof typeof CUSTOM_PARTS;
const DEFAULT_PARTS = 'count,list,pages';
export const customParts = (m: Pick<ModuleItem, 'options'>): CustomPart[] => {
  const parts = String(m.options.parts ?? DEFAULT_PARTS).split(',').filter((x): x is CustomPart => x in CUSTOM_PARTS);
  return parts.includes('list') ? parts : [...parts, 'list'];
};
/** 팝업 모듈 — 격자에서 다른 모듈과 겹쳐도 된다 */
export const isDialog = (m: Pick<ModuleItem, 'def'>) => m.def === 'popup' || m.def === 'alert' || m.def === 'confirm';
/** 그중 페이지에 들어오면 뜨는 것 — 격자에 아무것도 그리지 않는다 (버튼으로 여는 창은 버튼을 그 자리에 그린다) */
export const isFloating = (m: Pick<ModuleItem, 'def' | 'options'>) => isDialog(m) && m.options.open !== 'button';
/** 창이 뜨는 자리 — 클래스는 생성 코드에 그대로 쓴다. LayerPopup 이 가운데를 뒤에 붙이므로 ! 로 이긴다 */
export const DIALOG_PLACES: Record<string, { label: string; cls: string }> = {
  center: { label: '가운데', cls: '' },
  top: { label: '위', cls: 'p-4 md:p-10 !items-start' },
  bottom: { label: '아래', cls: 'p-4 md:p-10 !items-end' },
  leftTop: { label: '왼쪽 위', cls: 'p-4 md:p-10 !items-start !justify-start' },
  rightTop: { label: '오른쪽 위', cls: 'p-4 md:p-10 !items-start !justify-end' },
  leftBottom: { label: '왼쪽 아래', cls: 'p-4 md:p-10 !items-end !justify-start' },
  rightBottom: { label: '오른쪽 아래', cls: 'p-4 md:p-10 !items-end !justify-end' },
};
/** 들어오면 뜨는 창이 여럿이면 바깥을 한 번 눌러 모두 닫히므로 "밖을 누르면 닫기" 를 쓰지 않는다 */
export const canOutClose = (p: Pick<SitePage, 'areas'>, m: ModuleItem) => !isFloating(m) || p.areas.flatMap((a) => a.items).filter(isFloating).length < 2;
/** 새 모듈의 처음 설정 — 모듈마다 채우는 값 */
const START: Partial<Record<ModuleId, () => Partial<ModuleItem>>> = {
  hero: () => ({ content: [newContent({ tag: '새 소식', title: '첫 번째 슬라이드 제목', text: '한두 줄로 소개합니다.' }), newContent({ title: '두 번째 슬라이드 제목', text: '이미지 주소를 넣으면 배경이 됩니다.' })], options: { auto: true, seconds: '5' } }),
  faq: () => ({ title: '자주 묻는 질문', content: [newContent({ tag: '이용', title: '이용 시간은 어떻게 되나요?', text: '평일 09:00 ~ 18:00 입니다.' }), newContent({ tag: '회원', title: '비밀번호를 잊었습니다.', text: '로그인 화면의 비밀번호 찾기를 이용해 주세요.' })] }),
  popup: () => ({ content: [newContent({ title: '서비스 점검 안내', text: '1월 5일 02:00 ~ 04:00 에는 이용할 수 없습니다.' })] }),
  alert: () => ({ content: [newContent({ title: '알립니다', text: '알릴 내용을 적어 주세요.' })] }),
  confirm: () => ({ content: [newContent({ title: '계속할까요?', text: '확인을 누르면 다음으로 넘어갑니다.' })] }),
  custom: () => ({ options: { look: 'thumb', parts: DEFAULT_PARTS } }),
  cards: () => ({ options: { count: '4', cols: '4' } }),
  chips: () => ({ steps: [newStep({ label: '조건 1' })], options: { url: true } }),
  tabs: () => ({ tabs: [newTab('설명'), newTab('리뷰')] }),
};
export const newItem = (def: ModuleId, o: Partial<ModuleItem> = {}): ModuleItem => ({ ...blank(def), ...START[def]?.(), ...o });
export const newBlockModule = (kind: BlockKind, o: Partial<ModuleItem> = {}): ModuleItem => newItem('block', { block: newBlock(kind, 'top'), ...o });

export const PALETTE: PaletteEntry[] = [
  ...MODULES.map((m) => ({ key: m.id, label: m.label, hint: m.hint, group: m.group, size: m.size, make: () => newItem(m.id) })),
  ...BLOCKS.map((b) => ({ key: `block-${b.kind}`, label: b.label, hint: b.hint, group: '꾸밈' as const, size: BLOCK_SIZE[b.kind], make: () => newBlockModule(b.kind) })),
];
