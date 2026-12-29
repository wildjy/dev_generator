/** 공지 팝업 — 페이지에 들어오면 뜨는 창. 여러 개면 닫을 때마다 다음 것, "오늘 하루 보지 않기"(끌 수 있음)는 전부 */
import { viewButton, ind } from '@/entities/api';
import { apiOf } from '../bind';
import { type Ctx, Uses } from '../ctx';
import { domId } from '../env';
import { addPart, usePart } from '../parts';
import { contentRows, dialogAttrs, feedName, feedPart, placeDecl } from './common';
import type { Flow } from './index';

function popupCode(c: Ctx, name: string): string[] {
  const u = new Uses().react('useEffect', 'useState').def('next/link', 'Link');
  u.shared.add('LayerPopup');
  const ui = { kit: c.kit, used: u.shared };
  const later = viewButton(ui, '오늘 하루 보지 않기', { onClick: 'hideToday', wide: true });
  const done = viewButton(ui, '닫기', { onClick: 'close', primary: true });
  return [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    'export interface PopupNotice {',
    '  title: string;',
    '  text?: string;',
    '  image?: string;',
    '  /** 버튼 글자 — href 와 함께 있을 때만 */',
    '  button?: string;',
    '  href?: string;',
    '}',
    '',
    ...placeDecl(),
    '',
    '/** 오늘 날짜 (이 브라우저의 시간) */',
    'const today = () => new Date().toDateString();',
    '',
    `export interface ${name}Props {`,
    '  id: string;',
    '  items: PopupNotice[];',
    '  /** "오늘 하루 보지 않기" 버튼을 둔다 */',
    '  canHideToday?: boolean;',
    '  /** 뜨는 자리 — 비우면 PC 는 가운데, 모바일은 아래에 붙는다 */',
    '  place?: keyof typeof PLACES;',
    '  /** 창 밖을 누르면 닫는다 */',
    '  outClose?: boolean;',
    '}',
    '/** 공지 팝업 — 하나씩 차례로 뜬다. id = 닫은 것을 기억하는 이름 (내용을 새로 바꾸면 id 도 바꾼다) */',
    `export function ${name}({ id, items, canHideToday = true, place, outClose }: ${name}Props) {`,
    '  // 오늘 보지 않기로 했는지는 브라우저에서만 알 수 있어 처음에는 그리지 않는다',
    '  const [at, setAt] = useState(-1);',
    '  const key = `popup-hidden-${id}`;',
    '  useEffect(() => {',
    '    if (!canHideToday || window.localStorage.getItem(key) !== today()) setAt(0);',
    '  }, [key, canHideToday]);',
    '  const item = items[at];',
    '  if (!item) return null;',
    '  const close = () => setAt(at + 1);',
    '  const hideToday = () => {',
    '    window.localStorage.setItem(key, today());',
    '    setAt(items.length);',
    '  };',
    '  return (',
    '    <LayerPopup key={at} type={place ? \'base\' : \'bottomSheet\'} parentClass={place && PLACES[place]} outClose={outClose} isOpen OpenEvent={close} close={false} role="dialog" aria-modal="true" aria-label={item.title} addClass="w-[100dvw] md:w-[480px]">',
    '      <div className="scrollbar-thin flex min-h-0 flex-col gap-3 overflow-y-auto">',
    '        {item.image && <img src={item.image} alt="" className="w-full rounded-lg object-cover" />}',
    '        <h2 className="text-lg font-semibold">{item.title}</h2>',
    '        {item.text && <p className="whitespace-pre-line text-sm text-gray-700">{item.text}</p>}',
    '        {item.href && (',
    '          <Link href={item.href} className="text-sm font-semibold text-blue-700 underline">',
    "            {item.button || '자세히 보기'}",
    '          </Link>',
    '        )}',
    '      </div>',
    '      <div className="mt-4 flex shrink-0 justify-end gap-2">',
    '        {canHideToday && (',
    '          <div className="mr-auto">',
    ...ind(later, 12),
    '          </div>',
    '        )}',
    ...ind(done, 8),
    '      </div>',
    '    </LayerPopup>',
    '  );',
    '}',
  ];
}

export const popup: Flow = (e, m) => {
  const { c } = e;
  const slice = 'notice-popup';
  const attrs = `id="${domId(e, m)}"${m.options.today === false ? ' canHideToday={false}' : ''}${dialogAttrs(e, m).map((x) => ` ${x}`).join('')}`;
  const inner = addPart(c, { base: 'NoticePopup', slice, types: ['PopupNotice', '{N}Props'] }, (n) => popupCode(c, n));
  const api = apiOf(c.v, m);
  if (!api) return [`<${usePart(e, inner)} ${attrs} items={${contentRows(e, 'POPUP_NOTICES', '공지 팝업', m.content, ['title', 'text', 'image', 'button', 'page'])}} />`];
  const part = addPart(c, { base: feedName(api, 'Popup'), slice }, (name, path) => feedPart(c, name, path, { api, item: m, inner: inner.name, innerFile: inner.name, prop: 'items', spots: ['title', 'text', 'image'], count: Math.min(Number(m.options.count) || 1, 5), doc: '공지 팝업', quiet: true }).map((l) => l.replace(`<${inner.name} `, `<${inner.name} ${attrs} `)));
  return [`<${usePart(e, part)} />`];
};
