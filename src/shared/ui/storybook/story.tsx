/** 스토리 작성 도우미 — *.stories.tsx 에서만 쓴다 (앱 코드에서 가져오지 않는다). 앱 CSS 에 섞이지 않게 Tailwind 클래스 대신 style 로 */
import { useState, type CSSProperties, type ReactNode } from 'react';

/** 값을 들고 있는 상자 — value · onChange 를 밖에서 받는 컴포넌트를 눌러 볼 수 있게 */
export function Stateful<T>({ init, children }: { init: T; children: (value: T, set: (v: T) => void) => ReactNode }) {
  const [value, set] = useState(init);
  return <>{children(value, set)}</>;
}

/** 가로로 늘어놓기 (넘치면 줄바꿈) */
export const Row = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, ...style }}>{children}</div>
);

/** 세로로 늘어놓기 */
export const Stack = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 16, ...style }}>{children}</div>
);

/** 자리 표시 상자 — 레이아웃 컴포넌트 안에 넣을 내용 */
export const Box = ({ children, style }: { children?: ReactNode; style?: CSSProperties }) => (
  <div style={{ padding: 16, border: '1px dashed #94a3b8', borderRadius: 8, background: 'rgba(148,163,184,0.12)', ...style }}>{children}</div>
);

/** 변형(cva) 고르기 — argTypes 용 (VariantProps 는 자동으로 읽히지 않는다) */
export const opts = <T,>(...options: T[]) => ({ control: 'select' as const, options });

/** 화면에 고정(fixed · sticky)되는 컴포넌트 — 문서 화면에서 따로 떨어진 틀(iframe) 안에 그린다 */
export const framed = (height: number) => ({ docs: { story: { inline: false, height: `${height}px` } } });

/** 표 스토리용 예시 상품 */
export const PRODUCTS = [
  { name: '키보드', price: '89,000원', stock: '12개' },
  { name: '마우스', price: '35,000원', stock: '40개' },
  { name: '모니터', price: '320,000원', stock: '품절' },
];
