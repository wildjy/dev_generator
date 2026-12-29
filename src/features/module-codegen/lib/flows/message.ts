/** 알림창 · 확인창 — 들어오면 뜨거나 버튼을 누르면 뜬다. 확인 · 취소 뒤 다른 페이지로 갈 수 있다 */
import { ind, lit, viewButton } from '@/entities/api';
import type { ModuleItem } from '../../model/types';
import { type Ctx, hrefOf, pageById, Uses } from '../ctx';
import { domId, type PageEnv, useRouter } from '../env';
import { addPart, usePart } from '../parts';
import { pageParamNum, pageValue } from '../render';
import { contentRows, dialogAttrs, placeDecl } from './common';

function messageCode(c: Ctx, name: string): string[] {
  const u = new Uses().react('useEffect', 'useRef', 'useState');
  u.shared.add('LayerPopup');
  const ui = { kit: c.kit, used: u.shared };
  const opener = viewButton(ui, '{button}', { onClick: '() => setOpen(true)', wide: true });
  const later = viewButton(ui, '오늘 하루 보지 않기', { onClick: 'hideToday', wide: true });
  const no = viewButton(ui, '{message.cancel}', { onClick: '() => close(onCancel)', wide: true });
  const yes = viewButton(ui, "{message.ok || '확인'}", { onClick: '() => close(onOk)', primary: true, wide: true });
  return [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    'export interface Message {',
    '  title: string;',
    '  text?: string;',
    '  /** 확인 버튼 글자 (비우면 확인) */',
    '  ok?: string;',
    '  /** 취소 버튼 글자 — 있으면 확인 · 취소로 묻는 창이 된다 */',
    '  cancel?: string;',
    '}',
    '',
    ...placeDecl(),
    '',
    `export interface ${name}Props {`,
    '  /** 오늘 보지 않기로 한 것을 기억하는 이름 (내용을 새로 바꾸면 이것도 바꾼다) */',
    '  id: string;',
    '  message: Message;',
    '  /** 창을 여는 버튼 글자 — 비우면 페이지에 들어올 때 뜬다 */',
    '  button?: string;',
    '  /** "오늘 하루 보지 않기" 버튼을 둔다 (들어올 때 뜨는 창만) */',
    '  canHideToday?: boolean;',
    '  /** 뜨는 자리 — 비우면 가운데 */',
    '  place?: keyof typeof PLACES;',
    '  /** 창 밖을 누르면 닫는다 (Esc 와 같다) */',
    '  outClose?: boolean;',
    '  onOk?: () => void;',
    '  onCancel?: () => void;',
    '}',
    '',
    '/** 오늘 날짜 (이 브라우저의 시간) */',
    'const today = () => new Date().toDateString();',
    '',
    '/** 알림창 · 확인창 — Esc 는 취소(알림창은 확인 없이 닫기)와 같다 */',
    `export function ${name}({ id, message, button, canHideToday = false, place, outClose, onOk, onCancel }: ${name}Props) {`,
    '  // 오늘 보지 않기로 했는지는 브라우저에서만 알 수 있어 처음에는 그리지 않는다',
    '  const [open, setOpen] = useState(false);',
    '  const opener = useRef<HTMLDivElement>(null);',
    '  const key = `message-hidden-${id}`;',
    '  const onEnter = !button;',
    '  useEffect(() => {',
    '    if (onEnter && !(canHideToday && window.localStorage.getItem(key) === today())) setOpen(true);',
    '  }, [onEnter, canHideToday, key]);',
    '  const close = (then?: () => void) => {',
    '    setOpen(false);',
    '    // 초점을 연 버튼으로 돌려준다',
    "    opener.current?.querySelector('button')?.focus();",
    '    then?.();',
    '  };',
    '  const hideToday = () => {',
    '    window.localStorage.setItem(key, today());',
    '    close();',
    '  };',
    '  return (',
    '    <>',
    '      {button && (',
    '        <div ref={opener}>',
    ...ind(opener, 10),
    '        </div>',
    '      )}',
    '      {open && (',
    '        <LayerPopup type="base" parentClass={place && PLACES[place]} outClose={outClose} isOpen OpenEvent={() => close(message.cancel ? onCancel : undefined)} close={false} role="alertdialog" aria-modal="true" aria-label={message.title} addClass="w-[calc(100dvw-2.5rem)] max-w-[420px] md:w-[420px] md:px-8 md:pb-6 md:pt-8">',
    '          <div className="scrollbar-thin flex min-h-0 flex-col gap-2 overflow-y-auto">',
    '            <h2 className="break-keep text-lg font-semibold">{message.title}</h2>',
    '            {message.text && <p className="whitespace-pre-line break-keep text-sm text-gray-700">{message.text}</p>}',
    '          </div>',
    '          <div className="mt-5 flex shrink-0 flex-wrap justify-end gap-2">',
    '            {onEnter && canHideToday && (',
    '              <div className="mr-auto">',
    ...ind(later, 16),
    '              </div>',
    '            )}',
    '            {message.cancel && (',
    ...ind(no, 14),
    '            )}',
    ...ind(yes, 12),
    '          </div>',
    '        </LayerPopup>',
    '      )}',
    '    </>',
    '  );',
    '}',
  ];
}

/** 확인 · 취소 뒤 갈 페이지 — onOk 속성. 없으면 닫기만 한다 */
function goAttr(e: PageEnv, name: string, id: string): string[] {
  const to = pageById(e.c, id);
  if (!to) return [];
  useRouter(e);
  return [`${name}={() => router.push(${hrefOf(e.c, id, e.path, e.u, to.param && e.p.param ? pageValue(e, pageParamNum(e.c, e.p.page)) : undefined)})}`];
}

function message(e: PageEnv, m: ModuleItem): string[] {
  const opt = (k: string) => String(m.options[k] ?? '').trim();
  const part = addPart(e.c, { base: 'MessagePopup', slice: 'message-popup', types: ['Message', '{N}Props'] }, (n) => messageCode(e.c, n));
  const ask = m.def === 'confirm';
  const rows = contentRows(e, ask ? 'CONFIRM_MESSAGE' : 'ALERT_MESSAGE', ask ? '확인창' : '알림창', m.content.slice(0, 1), ['title', 'text'], { ok: opt('ok'), cancel: ask ? opt('cancel') || '취소' : '' });
  const button = opt('open') === 'button' ? opt('button') : '';
  const attrs = [`id="${domId(e, m)}"`, `message={${rows}[0]}`, ...(button ? [`button=${/["{}<>&\\]/.test(button) ? `{${lit(button)}}` : `"${button}"`}`] : m.options.today === true ? ['canHideToday'] : []), ...dialogAttrs(e, m), ...goAttr(e, 'onOk', opt('okPage')), ...(ask ? goAttr(e, 'onCancel', opt('cancelPage')) : [])];
  const comp = usePart(e, part);
  const line = `<${comp} ${attrs.join(' ')} />`;
  return [...(ask && !opt('okPage') ? ['{/* TODO: 확인을 누르면 할 일을 onOk 에 적으세요 */}'] : []), ...(line.length < 110 ? [line] : [`<${comp}`, ...ind(attrs, 2), '/>'])];
}
export const alert = message;
export const confirm = message;
