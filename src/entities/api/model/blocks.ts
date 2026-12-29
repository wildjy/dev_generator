/** 꾸밈 블록 — 종류 · 입력칸 · 처음 내용. 생성은 lib/blocks.ts, 입력 화면은 ui/BlockFields.tsx */
import type { BlockItem, BlockKind, HeadingSize, PageBlock } from './block.types';

export interface BlockInfo {
  kind: BlockKind;
  label: string;
  hint: string;
  /** 제목 칸 — required: 꼭 적는다 */
  title: 'required' | 'optional' | null;
  text: 'required' | 'optional' | null;
  textLabel?: string;
  /** 여러 줄 항목 */
  items?: { label: string; image?: boolean };
  /** 이미지 하나 */
  image?: boolean;
  /** 켜고 끄는 선택 하나 */
  on?: string;
  start: Partial<PageBlock>;
}

const item = (title: string, text: string, o: Partial<BlockItem> = {}): BlockItem => ({ title, text, image: '', href: '', ...o });

export const BLOCKS: BlockInfo[] = [
  { kind: 'heading', label: '제목', hint: '큰 글 · 작은 글', title: 'required', text: 'optional', textLabel: '작은 글', start: { title: '이번 주 추천', text: '많이 찾는 상품을 모았습니다.' } },
  { kind: 'notice', label: '안내 상자', hint: '색 있는 알림', title: null, text: 'required', textLabel: '내용 (줄마다 한 항목)', start: { text: '평일 오후 3시 전 주문은 당일 보냅니다.\n주말 주문은 월요일에 보냅니다.' } },
  {
    kind: 'accordion',
    label: '아코디언',
    hint: '누르면 펼쳐지는 목록 (자주 묻는 질문)',
    title: 'optional',
    text: null,
    items: { label: '항목' },
    on: '한 번에 하나만 열기',
    start: { title: '자주 묻는 질문', items: [item('배송은 얼마나 걸리나요?', '주문 후 2~3일 걸립니다.'), item('주문을 취소할 수 있나요?', '배송 전까지 취소할 수 있습니다.')] },
  },
  { kind: 'toggle', label: '접는 상자', hint: '제목을 누르면 내용이 열림', title: 'required', text: 'required', on: '처음부터 열어 두기', start: { title: '교환 · 반품 안내', text: '받은 날부터 7일 안에 신청하세요.' } },
  {
    kind: 'slider',
    label: '슬라이더',
    hint: '좌우로 넘기는 배너 · 카드',
    title: 'optional',
    text: null,
    items: { label: '슬라이드', image: true },
    on: '자동으로 넘기기',
    start: { items: [item('신상품 모음', '이번 달에 들어온 상품을 만나 보세요.'), item('무료 배송', '3만원 이상 주문하면 배송비가 없습니다.')] },
  },
  { kind: 'media', label: '글과 이미지', hint: '이미지 옆에 제목 · 글', title: 'required', text: 'required', image: true, on: '이미지를 오른쪽에', start: { title: '우리가 하는 일', text: '좋은 상품을 골라 빠르게 전합니다.', items: [item('', '', { image: '/images/sample.png' })] } },
  { kind: 'empty', label: '빈 상자', hint: '직접 채울 자리 (지도 · 결제 등)', title: null, text: 'required', textLabel: '무엇을 넣을 자리인지', start: { text: '지도를 넣을 자리' } },
];
/** 제목 글자 크기 — px 는 태블릿 · PC 의 크기. 큰 것은 모바일에서 한 단계 작게 (클래스는 통째로 적는다) */
export const HEADING_SIZES: Record<HeadingSize, { label: string; px: number; title: string; text: string }> = {
  sm: { label: '작게', px: 16, title: 'text-base', text: 'text-xs sm:text-xs md:text-xs lg:text-xs' },
  md: { label: '보통', px: 18, title: 'text-lg', text: '' },
  lg: { label: '크게', px: 24, title: 'text-xl md:text-3xl', text: 'text-sm sm:text-sm md:text-base lg:text-base' },
  xl: { label: '더 크게', px: 32, title: 'text-3xl md:text-5xl', text: 'text-sm sm:text-sm md:text-lg lg:text-lg' },
  '2xl': { label: '아주 크게', px: 42, title: 'text-4xl md:text-7xl', text: 'text-md sm:text-md md:text-xl lg:text-xl' },
};
export const blockInfo = (kind: BlockKind) => BLOCKS.find((b) => b.kind === kind)!;

/** 새 블록 — 예시 내용을 채워 둔다 */
export function newBlock(kind: BlockKind, at: PageBlock['at'], taken: PageBlock[] = []): PageBlock {
  let n = taken.length + 1;
  while (taken.some((b) => b.id === `b${n}`)) n++;
  return { id: `b${n}`, kind, at, title: '', text: '', items: [], tone: 'info', on: false, ...structuredClone(blockInfo(kind).start) };
}
export const newBlockItem = (): BlockItem => item('', '');

/** 위 · 아래로 한 칸 — 위쪽 끝 · 아래쪽 끝에서는 화면을 건너간다. 더 갈 곳이 없으면 null */
export function moveBlock(all: PageBlock[], id: string, d: -1 | 1): PageBlock[] | null {
  const top = all.filter((b) => b.at === 'top');
  const bottom = all.filter((b) => b.at === 'bottom');
  const b = all.find((x) => x.id === id);
  if (!b) return null;
  const [mine, other] = b.at === 'top' ? [top, bottom] : [bottom, top];
  const i = mine.indexOf(b);
  const j = i + d;
  if (j >= 0 && j < mine.length) [mine[i], mine[j]] = [mine[j], mine[i]];
  else if ((b.at === 'top') === (d === 1)) {
    mine.splice(i, 1);
    const moved: PageBlock = { ...b, at: b.at === 'top' ? 'bottom' : 'top' };
    if (d === 1) other.unshift(moved);
    else other.push(moved);
  } else return null;
  return [...top, ...bottom];
}

/** 적은 내용 검사 — 비면 통과 */
export function blockErrors(b: PageBlock): string[] {
  const info = blockInfo(b.kind);
  const errs: string[] = [];
  if (info.title === 'required' && !b.title.trim()) errs.push('제목을 적어 주세요.');
  if (b.kind === 'heading' && b.tip && !b.tip.text.trim()) errs.push('툴팁에 보일 설명을 적거나 툴팁을 끄세요.');
  if (info.text === 'required' && !b.text.trim()) errs.push('내용을 적어 주세요.');
  const okUrl = (u: string) => !u.trim() || /^(\/(?!\/)|https?:\/\/)\S*$/i.test(u.trim());
  if (info.image && !okUrl(b.items[0]?.image ?? '')) errs.push('이미지 주소는 / 또는 http(s):// 로 시작해야 합니다.');
  if (info.items) {
    if (!b.items.length) errs.push(`${info.items.label}을(를) 하나 이상 넣어 주세요.`);
    if (b.items.some((x) => !x.title.trim() || (b.kind === 'accordion' && !x.text.trim()))) errs.push(b.kind === 'accordion' ? '항목마다 제목 · 내용을 적어 주세요.' : '슬라이드마다 제목을 적어 주세요 (이미지의 설명 글로도 씁니다).');
    const names = b.items.map((x) => x.title.trim()).filter(Boolean);
    if (new Set(names).size < names.length) errs.push(`${info.items.label} 제목이 서로 달라야 합니다.`);
    if (b.kind === 'slider' && b.items.some((x) => [x.image, x.href].some((u) => !okUrl(u)))) errs.push('이미지 · 이동 주소는 / 또는 http(s):// 로 시작해야 합니다.');
  }
  return errs;
}
