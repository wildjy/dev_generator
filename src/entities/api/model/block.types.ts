/** 꾸밈 블록 모델 — 4단계 페이지 조립 · 모듈 조립이 같이 쓴다 */

/** 꾸밈 블록 종류 — API 없이 적은 내용만으로 그리는 sharedUI 부품 */
export type BlockKind = 'heading' | 'notice' | 'accordion' | 'toggle' | 'slider' | 'media' | 'empty';
export interface BlockItem {
  title: string;
  text: string;
  /** 슬라이드 이미지 주소 · 누르면 갈 주소 (비워 두면 없음) */
  image: string;
  href: string;
}
export interface PageBlock {
  id: string;
  kind: BlockKind;
  /** 3단계 화면의 위 · 아래 */
  at: 'top' | 'bottom';
  title: string;
  /** 내용 — 안내 상자는 줄마다 한 항목 */
  text: string;
  /** 아코디언 항목 · 슬라이드 · 글과 이미지는 첫 항목의 image */
  items: BlockItem[];
  /** 안내 상자 색 */
  tone: 'info' | 'warn' | 'error';
  /** 종류마다 하나 있는 선택 — 아코디언: 하나만 열기 · 접는 상자: 처음부터 열기 · 슬라이더: 자동으로 넘기기 · 글과 이미지: 이미지를 오른쪽에 */
  on: boolean;
  /** 제목 — 글자 크기 (비면 보통) · 옆 툴팁 (비면 없음) */
  size?: HeadingSize;
  tip?: PageTip;
}
export type HeadingSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';
export interface PageTip {
  title: string;
  text: string;
}
