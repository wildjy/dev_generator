/** 자주 묻는 질문 — 분류 탭 + 펼치기 (sharedUI AccordionOne: 하나를 열면 앞의 것이 닫힌다) */
import { ind, kitOf } from '@/entities/api';
import { apiOf } from '../bind';
import { type Ctx, Uses } from '../ctx';
import { addPart, usePart } from '../parts';
import { contentRows, feedName, feedPart } from './common';
import type { Flow } from './index';

function listCode(c: Ctx, name: string): string[] {
  const u = new Uses().react('useState');
  const k = kitOf(c.kit);
  const tabs = k.tabs('tabs', 'tag', 'setTag');
  const none = k.message('찾는 질문이 없습니다.');
  const find = k.input('질문 찾기', 'text', 'word', 'setWord(e.target.value)');
  k.used.forEach((x) => u.shared.add(x));
  u.shared.add('AccordionOne');
  return [
    `'use client';`,
    '',
    ...u.lines(c.sharedUi),
    '',
    'export interface FaqItem {',
    '  title: string;',
    '  text?: string;',
    '  /** 분류 — 두 가지 이상이면 위에 탭이 생긴다 */',
    '  tag?: string;',
    '}',
    '',
    `export interface ${name}Props {`,
    '  items: FaqItem[];',
    '  /** 분류 탭을 둔다 */',
    '  hasTabs?: boolean;',
    '  /** 질문 · 답변에서 찾는 입력칸을 둔다 */',
    '  hasFind?: boolean;',
    '}',
    '/** 자주 묻는 질문 — 하나를 열면 앞에 연 것은 닫힌다 */',
    `export function ${name}({ items, hasTabs = true, hasFind = false }: ${name}Props) {`,
    "  const [tag, setTag] = useState('');",
    "  const [word, setWord] = useState('');",
    "  const tabs = [{ value: '', label: '전체' }, ...[...new Set(items.flatMap((x) => x.tag || []))].map((x) => ({ value: x, label: x }))];",
    "  const shown = items.filter((x) => (!tag || x.tag === tag) && `${x.title} ${x.text ?? ''}`.toLowerCase().includes(word.trim().toLowerCase()));",
    '  return (',
    '    <div className="flex min-w-0 flex-col gap-3">',
    '      {hasFind && (',
    '        <div className="md:max-w-sm">',
    ...ind(find, 10),
    '        </div>',
    '      )}',
    '      {hasTabs && tabs.length > 2 && (',
    '        <div className="scrollbar-thin overflow-x-auto">',
    ...ind(tabs, 10),
    '        </div>',
    '      )}',
    '      {/* 분류를 바꾸면 모두 접힌 채로 시작한다 */}',
    '      <AccordionOne key={tag} motion>',
    '        {shown.map((x, i) => (',
    '          <AccordionOne.Item key={`${i}-${x.title}`}>',
    '            <AccordionOne.Top addClass="pr-12 break-keep">{x.title}</AccordionOne.Top>',
    '            <AccordionOne.Bottom>',
    '              <p className="whitespace-pre-line p-4 text-sm">{x.text}</p>',
    '            </AccordionOne.Bottom>',
    '          </AccordionOne.Item>',
    '        ))}',
    '      </AccordionOne>',
    `      {!shown.length && ${none}}`,
    '    </div>',
    '  );',
    '}',
  ];
}

export const faq: Flow = (e, m) => {
  const { c } = e;
  const slice = 'faq-list';
  const inner = addPart(c, { base: 'FaqList', slice, types: ['FaqItem', '{N}Props'] }, (n) => listCode(c, n));
  const attrs = `${m.options.tabs === false ? ' hasTabs={false}' : ''}${m.options.find === true ? ' hasFind' : ''}`;
  const api = apiOf(c.v, m);
  if (!api) return [`<${usePart(e, inner)}${attrs} items={${contentRows(e, 'FAQ_ITEMS', m.title.trim() || '자주 묻는 질문', m.content, ['tag', 'title', 'text'])}} />`];
  return [`<${usePart(e, addPart(c, { base: feedName(api, 'Faq'), slice }, (name, path) => feedPart(c, name, path, { api, item: m, inner: inner.name, innerFile: inner.name, prop: 'items', spots: ['title', 'text', 'tag'], count: Math.min(Number(m.options.count) || 50, 100), doc: '자주 묻는 질문' }).map((l) => l.replace(`<${inner.name} `, `<${inner.name}${attrs} `))))} />`];
};
