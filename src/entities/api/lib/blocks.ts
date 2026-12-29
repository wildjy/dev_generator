/**
 * 꾸밈 블록 → 코드. UI 키트와 상관없이 sharedUI 공통 컴포넌트를 가져와 만든다.
 * 목록 내용(아코디언 항목 · 슬라이드 · 안내 줄)은 상수로 — L3+ 는 {페이지}.content.ts 로 나눈다.
 */
import type { PageBlock, PageTip } from '../model/block.types';
import { HEADING_SIZES } from '../model/blocks';
import { ind, jsxText } from './respView';

export const lit = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n')}'`;
/** JSX 자식 글자 — 줄바꿈이 있으면 식으로 */
const text = (s: string) => (/[\r\n]/.test(s) ? `{${lit(s)}}` : jsxText(s));
/** JSX 속성 글자 */
export const attrText = (s: string) => (/["\\\r\n&{}<>]/.test(s) ? `{${lit(s)}}` : `"${s}"`);

/** 한 페이지 파일에 모이는 것 */
export interface BlockUses {
  /** 쓴 sharedUI 부품 */
  shared: Set<string>;
  /** 내용 상수 (이름 → 선언 줄, export 없이) */
  consts: Map<string, string[]>;
  swiper: boolean;
  link: boolean;
}
export const newBlockUses = (shared: Set<string>): BlockUses => ({ shared, consts: new Map(), swiper: false, link: false });

/** 내용 상수 하나 — 이름이 겹치면 번호를 붙이고 정한 이름을 돌려준다. rows = 값 식 */
export function contentConst(u: BlockUses, base: string, doc: string, rows: string[]): string {
  let name = base;
  for (let i = 2; u.consts.has(name); i++) name = `${base}_${i}`;
  u.consts.set(name, [`/** ${doc} */`, `const ${name} = [`, ...rows.map((r) => `  ${r},`), '];']);
  return name;
}
const row = (o: Record<string, string>) => `{ ${Object.entries(o).filter(([, v]) => v.trim()).map(([k, v]) => `${k}: ${lit(v.trim())}`).join(', ')} }`;

/** 놓인 자리 — popup: 팝업 안, from · width: 페이지 너비를 1 로 본 왼쪽 끝 · 너비 */
export interface BlockPlace {
  popup?: boolean;
  from?: number;
  width?: number;
}
/** 툴팁을 펼칠 쪽 — 태블릿(768px)에서 아이콘 오른쪽에 자리(320px)가 없으면 왼쪽으로. 글자 너비는 어림한다 (한글 1em · 나머지 0.6em) */
function tipSide(title: string, px: number, at: BlockPlace): 'left' | 'right' {
  const page = 720;
  const wide = [...title].reduce((sum, ch) => sum + (ch.charCodeAt(0) > 0x2e7f || /[\uac00-\ud7a3]/.test(ch) ? 1 : 0.6), 0) * px;
  return (at.from ?? 0) * page + Math.min(wide, (at.width ?? 1) * page) > 360 ? 'right' : 'left';
}

/** 블록 하나 → JSX 줄. sliderId = 화면 안에서 겹치지 않는 값 */
export function blockJsx(b: PageBlock, u: BlockUses, sliderId: string, at: BlockPlace = {}): string[] {
  const use = (...names: string[]) => names.forEach((n) => u.shared.add(n));
  const title = (): string[] => (b.title.trim() ? (use('Title'), [`<Title tag="h2" title=${attrText(b.title.trim())} addClass="text-lg" />`]) : []);
  /** 제목이 있으면 묶는다 */
  const wrap = (body: string[]) => {
    const t = title();
    return t.length ? ['<section className="flex min-w-0 flex-col gap-2">', ...ind([...t, ...body], 2), '</section>'] : body;
  };
  switch (b.kind) {
    case 'heading': {
      const size = HEADING_SIZES[b.size ?? 'md'];
      use('Title');
      const h = `<Title tag="h2" title=${attrText(b.title.trim())} addClass="${b.tip ? 'min-w-0 ' : ''}${size.title}" />`;
      const t = b.tip ? ['<div className="flex min-w-0 items-center gap-2">', ...ind([h, ...tipJsx(b.tip, u.shared, !!at.popup, tipSide(b.title.trim(), size.px, at))], 2), '</div>'] : [h];
      if (!b.text.trim()) return t;
      use('SubTitle');
      return ['<div>', ...ind([...t, `<SubTitle addClass="mt-1 whitespace-pre-line${size.text ? ` ${size.text}` : ''}">${text(b.text.trim())}</SubTitle>`], 2), '</div>'];
    }
    case 'notice': {
      use('Notice');
      const lines = b.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) return [`<Notice tone="${b.tone}">${text(lines[0] ?? '')}</Notice>`];
      return [`<Notice tone="${b.tone}" items={${contentConst(u, 'NOTICE_LINES', '안내 상자', lines.map(lit))}} />`];
    }
    case 'accordion': {
      const C = b.on ? 'AccordionOne' : 'Accordion';
      use(C);
      const name = contentConst(u, 'ACCORDION_ITEMS', b.title.trim() || '아코디언', b.items.map((x) => row({ title: x.title, text: x.text })));
      return wrap([
        `<${C} motion>`,
        `  {${name}.map((item) => (`,
        `    <${C}.Item key={item.title}>`,
        `      <${C}.Top>{item.title}</${C}.Top>`,
        `      <${C}.Bottom>`,
        '        <p className="whitespace-pre-line p-4 text-sm">{item.text}</p>',
        `      </${C}.Bottom>`,
        `    </${C}.Item>`,
        '  ))}',
        `</${C}>`,
      ]);
    }
    case 'toggle':
      use('ToggleBox');
      return [
        `<ToggleBox${b.on ? ' isOpen' : ''}>`,
        `  <ToggleBox.Top>${text(b.title.trim())}</ToggleBox.Top>`,
        `  <ToggleBox.Bottom addClass="whitespace-pre-line text-sm">${text(b.text.trim())}</ToggleBox.Bottom>`,
        '</ToggleBox>',
      ];
    case 'slider': {
      use('SwiperSlider');
      u.swiper = true;
      const any = (k: 'image' | 'text' | 'href') => b.items.some((x) => x[k].trim());
      const every = (k: 'image' | 'text' | 'href') => b.items.every((x) => x[k].trim());
      /** 있는 슬라이드에만 그린다 */
      const when = (k: 'image' | 'text' | 'href', jsx: string) => (!any(k) ? [] : every(k) ? [jsx] : [`{slide.${k} && ${jsx}}`]);
      if (any('href')) u.link = true;
      const many = b.items.length > 1;
      const name = contentConst(u, 'SLIDES', b.title.trim() || '슬라이드', b.items.map((x) => row({ title: x.title, text: x.text, image: x.image, href: x.href })));
      return wrap([
        '<SwiperSlider',
        `  id="${sliderId}"`,
        '  slidesPerView={1}',
        '  spaceBetween={12}',
        '  freeMode={false}',
        ...(many ? ['  arrow', "  pager={{ show: true, type: 'fraction' }}", "  controller={{ show: true, type: 'fraction', addClass: 'mt-2' }}"] : ["  controller={{ show: false, type: 'default' }}"]),
        ...(b.on && many ? ['  loop', '  autoplay={{ auto: true, delay: 4000 }}'] : []),
        '  addClass="w-full overflow-hidden"',
        '>',
        `  {${name}.map((slide${any('image') && many ? ', i' : ''}) => (`,
        '    <SwiperSlide key={slide.title}>',
        '      <div className="relative overflow-hidden rounded-lg border border-gray-200 bg-gray-50">',
        ...ind(when('image', `<img src={slide.image} alt=""${many ? " loading={i ? 'lazy' : 'eager'}" : ''} className="aspect-[2/1] w-full object-cover md:aspect-[3/1]" />`), 8),
        '        <div className="p-5">',
        '          <p className="text-lg font-semibold">{slide.title}</p>',
        ...ind(when('text', '<p className="mt-1 whitespace-pre-line text-sm text-gray-600">{slide.text}</p>'), 10),
        '        </div>',
        ...ind(when('href', '<Link href={slide.href} aria-label={slide.title} className="absolute inset-0" />'), 8),
        '      </div>',
        '    </SwiperSlide>',
        '  ))}',
        '</SwiperSlider>',
      ]);
    }
    case 'media': {
      const image = b.items[0]?.image.trim();
      const words = [...title(), `<p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">${text(b.text.trim())}</p>`];
      if (!image) return ['<div className="flex min-w-0 flex-col gap-2">', ...ind(words, 2), '</div>'];
      // 좁은 칸에서는 위아래로 — 화면 너비가 아니라 놓인 칸의 너비를 따른다 (flex-wrap + 최소 너비)
      return [
        `<div className="flex min-w-0 flex-wrap items-center gap-5${b.on ? ' flex-row-reverse' : ''}">`,
        `  <img src=${attrText(image)} alt="" loading="lazy" className="aspect-[4/3] min-w-0 flex-1 basis-56 rounded-lg bg-gray-100 object-cover" />`,
        '  <div className="flex min-w-0 flex-1 basis-56 flex-col gap-2">',
        ...ind(words, 4),
        '  </div>',
        '</div>',
      ];
    }
    case 'empty':
      return ['<div className="flex min-h-24 items-center justify-center whitespace-pre-line rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-4 text-center text-sm text-gray-500">', `  {/* TODO: 여기를 채우세요 */}`, `  ${text(b.text.trim())}`, '</div>'];
  }
}

/** 제목 옆 툴팁 — 팝업 안에서는 잘리지 않게 화면 가운데(layer)에 뜬다 */
export function tipJsx(tip: PageTip, shared: Set<string>, inPopup: boolean, side?: 'left' | 'right'): string[] {
  shared.add('ToolTip');
  shared.add('ToolTipTexts');
  return [`<ToolTip${inPopup ? ' type="layer"' : side ? ` align="${side}" addClass="md:max-w-xs"` : ''}>`, `  <ToolTipTexts${tip.title.trim() ? ` title=${attrText(tip.title.trim())}` : ''} text=${attrText(tip.text.trim())} />`, '</ToolTip>'];
}

/** 내용 상수 줄 — exported 면 파일로 나눈 것 */
export const constLines = (u: BlockUses, exported: boolean) => [...u.consts.values()].flatMap(([doc, head, ...rest]) => [doc, exported ? `export ${head}` : head, ...rest, '']);
