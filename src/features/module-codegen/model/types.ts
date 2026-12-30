/** 모듈 조립 입력 모델 — 입력 하나 = 사이트 하나 (공통 틀 + 페이지 여러 개) */
import type { ApiInput, ComponentInput } from '@/entities/api';

/** 격자 자리 — 1부터 센다. w · h 는 칸 수 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** 가로 48칸 × 세로 48줄. 생성 코드는 자리가 모두 12칸에 맞으면 12칸 격자로 줄여 쓴다 (lib/grid `gridOf`) */
export const COLS = 48;
export const ROWS = 48;
/** 12칸 격자의 한 칸 = 48칸 격자의 네 칸 */
export const FINE = COLS / 12;

/** 직접 적는 내용 한 줄 — 슬라이드 · 질문 · 약관 · 공지 */
export interface ContentItem {
  title: string;
  text: string;
  /** 작은 글 (슬라이드) · 분류 (자주 묻는 질문) */
  tag: string;
  image: string;
  /** 모바일 이미지 (비우면 image) */
  imageMobile: string;
  /** 버튼 글자 · 갈 페이지 id */
  button: string;
  page: string;
}

export type ModuleId =
  | 'block'
  | 'list'
  | 'detail'
  | 'hero'
  | 'login'
  | 'cards'
  | 'form'
  | 'faq'
  | 'popup'
  | 'alert'
  | 'confirm'
  | 'custom'
  | 'chips'
  | 'reviews'
  | 'steps'
  | 'profile'
  | 'summary'
  | 'tabs'
  | 'phone'
  | 'signup'
  | 'password'
  | 'cart';

/** 끝난 뒤 · 누른 뒤 갈 곳 — page: 만든 페이지로, item: 같은 페이지의 상세에 보이기 */
export interface AfterAction {
  go: 'none' | 'page' | 'item';
  /** 페이지 id 또는 같은 페이지의 모듈 id */
  to: string;
}

/** 조건 칩의 선택지 하나 — when: 앞 조건의 값이 이것일 때만 (조건 id → 값) */
export interface ChipOption {
  value: string;
  label: string;
  when?: Record<string, string>;
}
/** 조건 칩의 조건 하나 */
export interface ChipStep {
  id: string;
  label: string;
  /** 결과 API 로 보낼 요청 값 이름 */
  param: string;
  multi: boolean;
  required: boolean;
  look: 'chip' | 'select';
  /** 선택지 — api 가 비면 직접 적은 options */
  options: ChipOption[];
  api: string;
  valueKey: string;
  labelKey: string;
  /** 기대는 앞 조건 → 선택지 API 의 요청 값 이름 (직접 적은 선택지는 param 을 쓰지 않는다) */
  parents: { step: string; param: string }[];
}

/** 세밀 조정 — 비면 기본값 */
export interface ItemStyle {
  /** 안쪽 여백 (px). 글자는 예전에 저장한 값 — lib/pad 의 padPx 로 읽는다 */
  pad?: number | 'none' | 'sm' | 'md' | 'lg';
  /** 바탕 */
  tone?: 'none' | 'card' | 'gray';
  /** 세로 자리 — 내용이 칸보다 짧을 때 */
  align?: 'start' | 'center' | 'end' | 'stretch';
  /** 그린 높이에 고정하고 넘치면 안에서 스크롤 (md 이상) */
  fixed?: boolean;
}

/** 3단계 화면 설정에서 API 를 뺀 것 — 비면 API 에서 새로 만든다 */
export type Tuned = Partial<Omit<ComponentInput, 'api' | 'source' | 'bulk' | 'detail' | 'linkDetail'>>;

/** 놓은 모듈 — at 은 영역 안 자리. 같은 모듈을 여러 번 놓을 수 있어 id 를 따로 둔다 */
export interface ModuleItem {
  id: string;
  def: ModuleId;
  /** 화면에 보일 제목 (비우면 없음) */
  title: string;
  at: Rect;
  /** API 자리 → API 키 (apiItemKey). 비면 쓰지 않음 */
  apis: Record<string, string>;
  options: Record<string, string | boolean>;
  after: AfterAction;
  content: ContentItem[];
  /** 화면형 모듈(목록 · 상세 · 폼)의 다듬은 설정 — 3단계에서 가져오거나 여기서 고친 것. API 는 넣지 않는다 (apis 가 가리킴) */
  tuned?: Tuned;
  /** 꾸밈 블록만 — 4단계 블록과 같은 모델 */
  block?: import('@/entities/api').PageBlock;
  /** 모바일 — 쌓는 순서 · 숨김 (비면 위 → 아래) */
  mobile?: { order?: number; hide?: boolean };
  /** 내용 탭만 — 탭마다 안에 든 모듈 (탭 안에 탭은 넣지 않는다) */
  tabs?: { id: string; label: string; items: ModuleItem[] }[];
  /** 조건 칩만 */
  steps?: ChipStep[];
  style?: ItemStyle;
}

export interface Area {
  id: string;
  name: string;
  tag: 'section' | 'aside' | 'header';
  /** 시작 틀로 만든 영역 — 틀의 id (다시 누르면 함께 빠진다) */
  layout?: string;
  at: Rect;
  items: ModuleItem[];
}

/** 공통 틀 조각 — 페이지마다 끌 수 있는 것 */
export type FramePart = 'lnb' | 'bottom' | 'crumb' | 'footer' | 'float';

export interface SitePage {
  id: string;
  /** /products · /products/[productId] (주소 값은 하나까지) */
  url: string;
  title: string;
  areas: Area[];
  /** 자리를 잰 가로 칸 수 — 없으면 12칸이던 때 저장한 것 (model/edit `fixGrid` 가 바꾼다) */
  cols?: number;
  /** 끌 때 맞추는 단위 — 가로 칸 수 (비면 1칸) */
  snap?: 2 | 4;
  /** 편집 화면에 보일 격자 줄 수 (비면 내용에 맞춰 자동). 만든 사이트와는 상관없다 */
  rows?: number;
  needLogin: boolean;
  /** 제목(h1)을 화면에 보인다 — 끄면 화면 낭독기만 읽는다 */
  showTitle: boolean;
  /** 격자를 시작하는 너비 — 비면 자동 */
  gridFrom?: 'md' | 'lg';
  /** 격자 사이 간격 */
  gap?: 'sm' | 'md' | 'lg';
  hide: FramePart[];
}

export interface MenuNode {
  id: string;
  label: string;
  /** 페이지 id */
  page: string;
  children: MenuNode[];
}
export type FrameIcon = 'home' | 'search' | 'heart' | 'user' | 'cart' | 'list' | 'bell' | 'chat' | 'phone' | 'mail';
export interface BottomLink {
  id: string;
  label: string;
  page: string;
  icon: FrameIcon;
}
/** 스크롤할 때 — hide: 내리면 숨고 올리면 보임, show: 내리면 보이고 올리면 숨음, fixed: 늘 붙어 있음, static: 제자리 */
export type ScrollMode = 'hide' | 'show' | 'fixed' | 'static';
/** 띠 공지 자리 — top: 헤더 위, under: 헤더 아래, bottom: 화면 아래 */
export type StripPlace = 'top' | 'under' | 'bottom';
export interface StripItem {
  id: string;
  text: string;
  /** 누르면 갈 페이지 id (비면 없음) */
  page: string;
  place: StripPlace;
}
/** 플로팅 버튼 하나 — href(외부 주소 · tel: · mailto:)를 적으면 page 대신 그리로 간다 */
export interface FloatLink extends BottomLink {
  href?: string;
}
export interface FloatMenu {
  on: boolean;
  /** right 는 "맨 위로" 버튼 위 */
  side: 'right' | 'left';
  /** 버튼 하나로 접어 두고 누르면 펼친다 */
  expand: boolean;
  /** 펼치는 버튼의 이름 */
  title: string;
  links: FloatLink[];
}
export interface SiteFrame {
  name: string;
  menu: MenuNode[];
  header: { on: boolean; scroll: ScrollMode; drawer: 'left' | 'right'; logo: 'left' | 'center'; /** 오른쪽 위 로그인 링크 — 페이지 id (비면 없음) */ login: string };
  /** scroll — 비면 static (페이지 끝에) */
  footer: { on: boolean; scroll?: ScrollMode; groups: { id: string; title: string; links: { label: string; page: string }[] }[]; text: string };
  lnb: { on: boolean; side: 'left' | 'right' };
  /** 둘 다 비면 없음. on 이 false 면 적어 둔 채로 끈다. scroll — 비면 hide */
  bottom: { on?: boolean; scroll?: ScrollMode; /** PC 막대의 자리 — 비면 가운데 */ place?: 'left' | 'center' | 'right'; /** 새 페이지를 저절로 넣기 — 비면 넣는다 */ auto?: boolean; mobile: BottomLink[]; pc: BottomLink[] };
  crumb: boolean;
  toTop: boolean;
  /** 첫 띠(place — 비면 top) + 더 넣은 띠(more). 읽을 때는 lib/frame `stripsOf`, 쓸 때는 model/edit `withStrips`. scrolls — 자리마다, 비면 static */
  strip: { on: boolean; text: string; page: string; place?: StripPlace; more?: StripItem[]; scrolls?: Partial<Record<StripPlace, ScrollMode>> };
  /** 플로팅 버튼 — 전에 저장한 것에는 없다 */
  float?: FloatMenu;
  /** React Query 준비(QueryClientProvider)를 틀에 넣는다 — 프로젝트에 이미 있으면 끈다 */
  provider: boolean;
}

export interface ModuleInput {
  frame: SiteFrame;
  pages: SitePage[];
  /** 모듈이 가리키는 API — 사이트에 한 번만 둔다 (키 = apiItemKey) */
  apis: Record<string, ApiInput>;
}

export interface ModuleSettings {
  /** sharedUI 폴더 경로 */
  sharedUiPath: string;
}
