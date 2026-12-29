/** 비주얼 슬라이드 — 큰 이미지 위에 글 · 버튼. sharedUI SwiperSlider 로 넘기고, 조작 막대는 직접 둔다 (멈춤 버튼이 필요) */
import { ind } from '@/entities/api';
import { apiOf } from '../bind';
import { Uses } from '../ctx';
import { domId } from '../env';
import { addPart, usePart } from '../parts';
import { contentRows, feedName, feedPart } from './common';
import type { Flow } from './index';

const RATIO: Record<string, string> = { low: 'aspect-[4/3] md:aspect-[4/1]', mid: 'aspect-[4/5] md:aspect-[5/2]', high: 'aspect-[3/4] md:aspect-[2/1]' };
const BTN = 'inline-flex h-11 min-w-11 items-center justify-center rounded-full bg-black/40 px-3 text-sm text-white hover:bg-black/60';

const sliderCode = (sharedUi: string, name: string): string[] => {
  const u = new Uses().react('useEffect', 'useState').add('swiper/react', 'SwiperSlide').type('swiper', 'Swiper').def('next/link', 'Link');
  u.shared.add('SwiperSlider');
  return [
    `'use client';`,
    '',
    ...u.lines(sharedUi),
    '',
    'export interface HeroSlide {',
    '  title: string;',
    '  /** 제목 위의 작은 글 */',
    '  tag?: string;',
    '  text?: string;',
    '  image?: string;',
    '  /** 768px 미만에서 쓸 이미지 — 없으면 image */',
    '  imageMobile?: string;',
    '  /** 버튼 글자 — href 와 함께 있을 때만 버튼이 나온다 */',
    '  button?: string;',
    '  href?: string;',
    '}',
    '',
    `export interface ${name}Props {`,
    '  /** 화면 안에서 겹치지 않는 이름 */',
    '  id: string;',
    '  slides: HeroSlide[];',
    '  /** 자동으로 넘기는 간격(초) — 0 이면 넘기지 않는다 */',
    '  seconds?: number;',
    "  effect?: 'slide' | 'fade';",
    '  /** 화살표 · 번호 막대 */',
    '  arrow?: boolean;',
    "  pager?: 'dots' | 'number' | 'none';",
    '  center?: boolean;',
    '  /** 높이 비율 클래스 — aspect-* */',
    '  ratio?: string;',
    '}',
    '',
    `const BUTTON = '${BTN}';`,
    '',
    '/** 비주얼 슬라이드 — 움직임 줄이기를 켠 사용자에게는 자동으로 넘기지 않고, 넘기는 동안에는 멈춤 버튼을 둔다 */',
    `export function ${name}({ id, slides, seconds = 0, effect = 'slide', arrow = true, pager = 'dots', center = false, ratio = '${RATIO.mid}' }: ${name}Props) {`,
    '  const [swiper, setSwiper] = useState<Swiper | null>(null);',
    '  const [now, setNow] = useState(0);',
    '  const [playing, setPlaying] = useState(false);',
    '  const many = slides.length > 1;',
    '  const auto = many && seconds > 0;',
    '  useEffect(() => {',
    "    setPlaying(auto && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);",
    '  }, [auto]);',
    '  useEffect(() => {',
    '    if (!swiper || swiper.destroyed || !auto) return;',
    '    if (playing) swiper.autoplay.start();',
    '    else swiper.autoplay.stop();',
    '  }, [swiper, auto, playing]);',
    '',
    '  return (',
    '    <section aria-label="주요 소식" aria-roledescription="슬라이드" className="relative overflow-hidden">',
    '      <SwiperSlider',
    '        id={id}',
    '        slideType={effect}',
    '        slidesPerView={1}',
    '        freeMode={false}',
    '        loop={many}',
    '        autoplay={{ auto, delay: Math.max(seconds, 2) * 1000 }}',
    "        controller={{ show: false, type: 'default' }}",
    '        onSwiper={setSwiper}',
    '        onSlideChange={(s) => setNow(s.realIndex)}',
    '        addClass="w-full overflow-hidden"',
    '      >',
    '        {slides.map((slide, i) => (',
    '          <SwiperSlide key={`${i}-${slide.title}`}>',
    '            <div className={`relative w-full overflow-hidden bg-gray-700 ${ratio}`}>',
    '              {(slide.image || slide.imageMobile) && (',
    '                <picture>',
    '                  {slide.image && <source media="(min-width: 768px)" srcSet={slide.image} />}',
    '                  {/* 첫 이미지만 바로 받는다 */}',
    "                  <img src={slide.imageMobile || slide.image} alt=\"\" loading={i ? 'lazy' : 'eager'} className=\"absolute inset-0 h-full w-full object-cover\" />",
    '                </picture>',
    '              )}',
    '              {/* 글이 읽히게 어두운 막 */}',
    '              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/40 to-black/20" />',
    "              <div className={`absolute inset-0 flex flex-col justify-end gap-2 p-5 pb-20 text-white md:justify-center md:p-12 md:pb-16 ${center ? 'items-center text-center' : 'items-start'}`}>",
    '                {slide.tag && <p className="text-sm font-medium">{slide.tag}</p>}',
    '                <p className="max-w-2xl break-keep text-2xl font-bold leading-tight md:text-4xl">{slide.title}</p>',
    '                {slide.text && <p className="line-clamp-3 max-w-xl whitespace-pre-line text-sm md:text-base">{slide.text}</p>}',
    '                {slide.href && (',
    '                  <Link href={slide.href} className="mt-2 inline-flex h-11 items-center rounded-lg bg-white px-5 text-sm font-semibold text-gray-900">',
    "                    {slide.button || '자세히 보기'}",
    '                  </Link>',
    '                )}',
    '              </div>',
    '            </div>',
    '          </SwiperSlide>',
    '        ))}',
    '      </SwiperSlider>',
    '      {many && (',
    '        <div className="absolute inset-x-0 bottom-3 z-10 flex items-center justify-center gap-2">',
    '          {arrow && (',
    '            <button type="button" aria-label="이전 슬라이드" className={BUTTON} onClick={() => swiper?.slidePrev()}>',
    '              ‹',
    '            </button>',
    '          )}',
    "          {pager === 'number' && (",
    '            <span className="rounded-full bg-black/40 px-3 py-1 text-sm text-white">',
    '              {now + 1} / {slides.length}',
    '            </span>',
    '          )}',
    "          {pager === 'dots' && (",
    '            <span aria-label={`${slides.length}장 중 ${now + 1}번째`} role="img" className="flex gap-1.5 px-1 text-white">',
    '              {slides.map((_, i) => (',
    "                <i key={i} className={`h-2 w-2 rounded-full bg-current ${i === now ? '' : 'opacity-40'}`} />",
    '              ))}',
    '            </span>',
    '          )}',
    '          {arrow && (',
    '            <button type="button" aria-label="다음 슬라이드" className={BUTTON} onClick={() => swiper?.slideNext()}>',
    '              ›',
    '            </button>',
    '          )}',
    '          {auto && (',
    '            <button type="button" className={BUTTON} onClick={() => setPlaying(!playing)}>',
    "              {playing ? '멈춤' : '재생'}",
    '            </button>',
    '          )}',
    '        </div>',
    '      )}',
    '    </section>',
    '  );',
    '}',
  ];
};

export const hero: Flow = (e, m) => {
  const { c } = e;
  const slice = 'hero-slider';
  const inner = addPart(c, { base: 'HeroSlider', slice, types: ['HeroSlide', '{N}Props'] }, (n) => sliderCode(c.sharedUi, n));
  const o = m.options;
  const props = [
    `id="${domId(e, m)}"`,
    ...(o.auto === false ? [] : [`seconds={${Math.min(Math.max(Number(o.seconds) || 5, 2), 30)}}`]),
    ...(o.effect === 'fade' ? ['effect="fade"'] : []),
    ...(o.arrow === false ? ['arrow={false}'] : []),
    ...(o.pager === 'number' || o.pager === 'none' ? [`pager="${o.pager}"`] : []),
    ...(o.align === 'center' ? ['center'] : []),
    ...(o.ratio && o.ratio !== 'mid' && RATIO[String(o.ratio)] ? [`ratio="${RATIO[String(o.ratio)]}"`] : []),
  ];
  const api = apiOf(c.v, m);
  let jsx: string[];
  if (api) {
    const pass = props.map((p) => p);
    const part = addPart(c, { base: feedName(api, 'Hero'), slice }, (name, path) => feedPart(c, name, path, { api, item: m, inner: inner.name, innerFile: inner.name, prop: 'slides', spots: ['image', 'title', 'text', 'href'], count: Math.min(Number(o.count) || 5, 10), doc: '비주얼 슬라이드', extra: [] }).map((l) => l.replace(`<${inner.name} `, `<${inner.name} ${pass.join(' ')} `)));
    jsx = [`<${usePart(e, part)} />`];
  } else {
    const rows = contentRows(e, 'HERO_SLIDES', m.title.trim() || '비주얼 슬라이드', m.content, ['tag', 'title', 'text', 'image', 'imageMobile', 'button', 'page']);
    jsx = [`<${usePart(e, inner)} ${props.join(' ')} slides={${rows}} />`];
  }
  // 화면 끝까지 — 부모의 여백을 빼고 창 너비로. 넘친 스크롤 막대 자리는 공통 틀이 자른다
  return o.full === true ? ['<div className="mx-[calc(50%-50vw)]">', ...ind(jsx, 2), '</div>'] : ['<div className="overflow-hidden rounded-lg">', ...ind(jsx, 2), '</div>'];
};
