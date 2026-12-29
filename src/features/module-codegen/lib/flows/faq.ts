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
    '/** 자주 묻는 질문 — 하나를 열면 앞에 연 것은 닫힌다 */',
    `export function ${name}({ items }: { items: FaqItem[] }) {`,
    "  const [tag, setTag] = useState('');",
    "  const tabs = [{ value: '', label: '전체' }, ...[...new Set(items.flatMap((x) => x.tag || []))].map((x) => ({ value: x, label: x }))];",
    '  const shown = tag ? items.filter((x) => x.tag === tag) : items;',
    '  return (',
    '    <div className="flex min-w-0 flex-col gap-3">',
    '      {tabs.length > 2 && (',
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
    '    </div>',
    '  );',
    '}',
  ];
}

export const faq: Flow = (e, m) => {
  const { c } = e;
  const slice = 'faq-list';
  const inner = addPart(c, { base: 'FaqList', slice, types: ['FaqItem'] }, (n) => listCode(c, n));
  const api = apiOf(c.v, m);
  if (!api) return [`<${usePart(e, inner)} items={${contentRows(e, 'FAQ_ITEMS', m.title.trim() || '자주 묻는 질문', m.content, ['tag', 'title', 'text'])}} />`];
  return [`<${usePart(e, addPart(c, { base: feedName(api, 'Faq'), slice }, (name, path) => feedPart(c, name, path, { api, item: m, inner: inner.name, innerFile: inner.name, prop: 'items', spots: ['title', 'text', 'tag'], count: Math.min(Number(m.options.count) || 50, 100), doc: '자주 묻는 질문' })))} />`];
};
