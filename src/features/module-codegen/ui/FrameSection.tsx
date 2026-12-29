import type { ReactNode } from 'react';
import { ChipChecks, ChipGroup, Field, Input, RowActions, Section, SelectBox, TextArea, ToolButton } from '@/shared/ui';
import { paramOf } from '../lib/ctx';
import { bottomScroll, footerScroll, FRAME_ICONS } from '../lib/frame';
import { bottomLink, menuNode, uid } from '../model/defaults';
import { moved, replaced, toggleBottom, without } from '../model/edit';
import type { BottomLink, FrameIcon, MenuNode, ModuleInput, ScrollMode, SiteFrame, SitePage } from '../model/types';

/** 바로 갈 수 있는 페이지 고르기 — 주소 값이 필요한 상세 페이지는 빠진다 */
export function PageSelect({ pages, value, onChange, placeholder, label }: { pages: SitePage[]; value: string; onChange: (id: string) => void; placeholder?: string; label: string }) {
  return <SelectBox name={label} value={value} placeholder={placeholder} options={pages.filter((p) => !paramOf(p.url)).map((p) => ({ value: p.id, label: `${p.title.trim() || '제목 없음'} (${p.url})` }))} onChange={onChange} />;
}

/** 이름 + 갈 페이지 한 줄 (메뉴 · 링크 공통) */
function LinkRow({ label, page, pages, first, last, onChange, onMove, onRemove, children }: { label: string; page: string; pages: SitePage[]; first: boolean; last: boolean; onChange: (n: { label: string; page: string }) => void; onMove: (d: -1 | 1) => void; onRemove: () => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
      <div className="min-w-0 flex-1 basis-32">
        <Input value={label} onChange={(e) => onChange({ label: e.target.value, page })} placeholder="이름" aria-label={`${label || '새 링크'} 이름`} />
      </div>
      <div className="min-w-0 flex-1 basis-40">
        <PageSelect pages={pages} value={page} placeholder="갈 페이지" label={`${label} 갈 페이지`} onChange={(id) => onChange({ label, page: id })} />
      </div>
      {children}
      <RowActions first={first} last={last} onMove={onMove} onRemove={onRemove} name={label || '링크'} />
    </div>
  );
}

/** 사이트 메뉴 — 두 단계까지 */
function MenuEditor({ list, pages, onChange, depth = 0 }: { list: MenuNode[]; pages: SitePage[]; onChange: (n: MenuNode[]) => void; depth?: number }) {
  return (
    <ul className={depth ? 'flex flex-col gap-2 border-l-2 border-grayBlue-200 pl-3' : 'flex flex-col gap-3'}>
      {list.map((m, i) => (
        <li key={m.id} className="flex flex-col gap-2">
          <LinkRow label={m.label} page={m.page} pages={pages} first={i === 0} last={i === list.length - 1} onChange={(x) => onChange(replaced(list, i, { ...m, ...x }))} onMove={(d) => onChange(moved(list, i, d))} onRemove={() => onChange(without(list, i))} />
          {!depth && (m.children.length > 0 ? <MenuEditor depth={1} list={m.children} pages={pages} onChange={(children) => onChange(replaced(list, i, { ...m, children }))} /> : <ToolButton mode="tertiary" addClass="self-start" onClick={() => onChange(replaced(list, i, { ...m, children: [menuNode('', '')] }))}>하위 메뉴 만들기</ToolButton>)}
        </li>
      ))}
      <li>
        <ToolButton mode="tertiary" onClick={() => onChange([...list, menuNode('', '')])}>
          {depth ? '하위 메뉴 추가' : '메뉴 추가'}
        </ToolButton>
      </li>
    </ul>
  );
}

function BottomEditor({ list, pages, onChange }: { list: BottomLink[]; pages: SitePage[]; onChange: (n: BottomLink[]) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {list.map((b, i) => (
        <LinkRow key={b.id} label={b.label} page={b.page} pages={pages} first={i === 0} last={i === list.length - 1} onChange={(x) => onChange(replaced(list, i, { ...b, ...x }))} onMove={(d) => onChange(moved(list, i, d))} onRemove={() => onChange(without(list, i))}>
          <div className="w-28 shrink-0">
            <SelectBox<FrameIcon> name={`${b.label} 아이콘`} value={b.icon} options={Object.entries(FRAME_ICONS).map(([value, x]) => ({ value: value as FrameIcon, label: x.label }))} onChange={(icon) => onChange(replaced(list, i, { ...b, icon }))} />
          </div>
        </LinkRow>
      ))}
      <ToolButton mode="tertiary" addClass="self-start" disabled={list.length >= 5} onClick={() => onChange([...list, bottomLink('', '', 'home')])}>
        {list.length >= 5 ? '다섯 개까지' : '바로 가기 추가'}
      </ToolButton>
    </div>
  );
}

/** 켜고 끄는 공통 틀 — 여러 개를 함께 켠다 */
const PARTS = { header: '헤더', footer: '푸터', bottom: '하단 메뉴', lnb: '옆 메뉴(LNB)', crumb: '이동 경로', toTop: '맨 위로 버튼', strip: '띠 공지', provider: 'React Query 준비' };
type Part = keyof typeof PARTS;
const isOn = (f: SiteFrame, k: Part): boolean => {
  if (k === 'crumb' || k === 'toTop' || k === 'provider') return f[k];
  if (k === 'bottom') return f.bottom.on ?? f.bottom.mobile.length + f.bottom.pc.length > 0;
  return f[k].on;
};
function togglePart(v: ModuleInput, k: Part): ModuleInput {
  const f = v.frame;
  const on = !isOn(f, k);
  if (k === 'bottom') return toggleBottom(v, on);
  return { ...v, frame: { ...f, [k]: k === 'crumb' || k === 'toTop' || k === 'provider' ? on : { ...f[k], on } } };
}

/** 켠 틀 하나의 설정 묶음 */
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={`${title} 설정`} className="flex min-w-0 flex-col gap-3 rounded-lg border border-grayBlue-200 p-3">
      <h4 className="text-sm font-semi text-gray-900">{title}</h4>
      {children}
    </section>
  );
}
/** 스크롤할 때 — 헤더 · 푸터 · 하단 메뉴가 같은 선택지를 쓴다 */
function ScrollField({ value, at, onChange, hint }: { value: ScrollMode; at: '위' | '아래'; onChange: (s: ScrollMode) => void; hint?: string }) {
  return (
    <Field label="스크롤할 때" hint={hint}>
      <ChipGroup<ScrollMode> options={[{ value: 'hide', label: '내리면 숨고 올리면 보임' }, { value: 'fixed', label: `늘 ${at}에 고정` }, { value: 'static', label: '고정하지 않음' }]} value={value} onChange={onChange} />
    </Field>
  );
}

/** ② 사이트 이름 · 메뉴 */
export function MenuSection({ value: v, onChange }: { value: ModuleInput; onChange: (n: ModuleInput) => void }) {
  const f = v.frame;
  const set = (n: Partial<SiteFrame>) => onChange({ ...v, frame: { ...f, ...n } });
  return (
    <Section step={2} tone="teal" title="사이트 메뉴" desc="헤더 · 햄버거 메뉴 · 옆 메뉴 · 이동 경로가 같이 씁니다.">
      <Field label="사이트 이름">
        <Input value={f.name} onChange={(e) => set({ name: e.target.value })} aria-label="사이트 이름" />
      </Field>
      <Field label="메뉴">
        <MenuEditor list={f.menu} pages={v.pages} onChange={(menu) => set({ menu })} />
      </Field>
    </Section>
  );
}

/** ③ 공통 틀 — 모든 페이지에 나오는 것. 켠 것의 설정을 함께 보인다 */
export function FrameSection({ value: v, onChange }: { value: ModuleInput; onChange: (n: ModuleInput) => void }) {
  const f = v.frame;
  const set = (n: Partial<SiteFrame>) => onChange({ ...v, frame: { ...f, ...n } });
  const { pages } = v;
  const keys = Object.keys(PARTS) as Part[];
  const on = keys.filter((k) => isOn(f, k));
  const has = (k: Part) => on.includes(k);
  return (
    <Section step={3} tone="violet" title="공통 틀" desc="모든 페이지에 나오는 것입니다. 쓸 것을 모두 고르면 고른 것의 설정이 아래에 나옵니다.">
      <ChipChecks label="쓸 공통 틀" options={keys.map((k) => ({ value: k, label: PARTS[k] }))} values={on} onChange={(next) => onChange(togglePart(v, keys.find((k) => next.includes(k) !== has(k))!))} />
      <div className="grid items-start gap-3 xl:grid-cols-2">
        {has('header') && (
          <Panel title="헤더">
            <ScrollField at="위" value={f.header.scroll} onChange={(scroll) => set({ header: { ...f.header, scroll } })} />
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="햄버거 메뉴가 나오는 쪽 (모바일)">
                <ChipGroup options={[{ value: 'right' as const, label: '오른쪽' }, { value: 'left' as const, label: '왼쪽' }]} value={f.header.drawer} onChange={(drawer) => set({ header: { ...f.header, drawer } })} />
              </Field>
              <Field label="사이트 이름 자리">
                <ChipGroup options={[{ value: 'left' as const, label: '왼쪽' }, { value: 'center' as const, label: '가운데' }]} value={f.header.logo} onChange={(logo) => set({ header: { ...f.header, logo } })} />
              </Field>
            </div>
            <Field label="로그인 링크">
              <PageSelect pages={pages} value={f.header.login} placeholder="넣지 않음" label="로그인 페이지" onChange={(login) => set({ header: { ...f.header, login } })} />
            </Field>
          </Panel>
        )}
        {has('bottom') && (
          <Panel title="하단 메뉴">
            <ScrollField at="아래" value={bottomScroll(f)} onChange={(scroll) => set({ bottom: { ...f.bottom, scroll } })} />
            <Field label="모바일 — 화면 아래 탭 막대" hint="비워 두면 모바일에는 만들지 않습니다.">
              <BottomEditor list={f.bottom.mobile} pages={pages} onChange={(mobile) => set({ bottom: { ...f.bottom, mobile } })} />
            </Field>
            <Field label="PC · 태블릿 — 가운데 아래에 뜬 막대" hint="비워 두면 PC 에는 만들지 않습니다.">
              <BottomEditor list={f.bottom.pc} pages={pages} onChange={(pc) => set({ bottom: { ...f.bottom, pc } })} />
            </Field>
          </Panel>
        )}
        {has('footer') && (
          <Panel title="푸터">
            <ScrollField at="아래" value={footerScroll(f)} hint={footerScroll(f) === 'static' ? undefined : '화면의 절반보다 길면 푸터 안에서 넘겨 봅니다.'} onChange={(scroll) => set({ footer: { ...f.footer, scroll } })} />
            {f.footer.groups.map((g, i) => {
              const setGroup = (n: Partial<typeof g>) => set({ footer: { ...f.footer, groups: replaced(f.footer.groups, i, { ...g, ...n }) } });
              return (
                <div key={g.id} className="flex flex-col gap-2 rounded-lg border border-grayBlue-200 p-3">
                  <div className="flex items-center gap-2">
                    <Input value={g.title} onChange={(e) => setGroup({ title: e.target.value })} placeholder="묶음 제목 (예: 고객 지원)" aria-label={`푸터 묶음 ${i + 1} 제목`} />
                    <RowActions first={i === 0} last={i === f.footer.groups.length - 1} name={g.title || '묶음'} onMove={(d) => set({ footer: { ...f.footer, groups: moved(f.footer.groups, i, d) } })} onRemove={() => set({ footer: { ...f.footer, groups: without(f.footer.groups, i) } })} />
                  </div>
                  {g.links.map((l, j) => (
                    <LinkRow key={j} label={l.label} page={l.page} pages={pages} first={j === 0} last={j === g.links.length - 1} onChange={(x) => setGroup({ links: replaced(g.links, j, x) })} onMove={(d) => setGroup({ links: moved(g.links, j, d) })} onRemove={() => setGroup({ links: without(g.links, j) })} />
                  ))}
                  <ToolButton mode="tertiary" addClass="self-start" onClick={() => setGroup({ links: [...g.links, { label: '', page: '' }] })}>
                    링크 추가
                  </ToolButton>
                </div>
              );
            })}
            <ToolButton mode="tertiary" addClass="self-start" onClick={() => set({ footer: { ...f.footer, groups: [...f.footer.groups, { id: uid('g'), title: '', links: [{ label: '', page: '' }] }] } })}>
              링크 묶음 추가
            </ToolButton>
            <Field label="회사 정보">
              <TextArea rows={3} value={f.footer.text} onChange={(e) => set({ footer: { ...f.footer, text: e.target.value } })} aria-label="푸터 회사 정보" />
            </Field>
          </Panel>
        )}
        {has('lnb') && (
          <Panel title="옆 메뉴(LNB)">
            <Field label="놓는 쪽" hint="하위 메뉴가 있는 페이지에만 나옵니다.">
              <ChipGroup options={[{ value: 'left' as const, label: '왼쪽에' }, { value: 'right' as const, label: '오른쪽에' }]} value={f.lnb.side} onChange={(side) => set({ lnb: { ...f.lnb, side } })} />
            </Field>
          </Panel>
        )}
        {has('strip') && (
          <Panel title="띠 공지">
            <Input value={f.strip.text} onChange={(e) => set({ strip: { ...f.strip, text: e.target.value } })} placeholder="헤더 위 한 줄에 알릴 내용" aria-label="띠 공지 글" />
            <PageSelect pages={pages} value={f.strip.page} placeholder="누르면 갈 페이지 (없음)" label="띠 공지 페이지" onChange={(page) => set({ strip: { ...f.strip, page } })} />
          </Panel>
        )}
      </div>
      {has('provider') && <p className="text-2xs text-gray-500">React Query 준비: QueryClientProvider 를 틀에 함께 만듭니다. 프로젝트에 이미 있으면 끄세요.</p>}
    </Section>
  );
}
