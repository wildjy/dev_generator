import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { ChipChecks, ChipGroup, Field, Input, Notice, PackedGrid, RowActions, Section, type SectionTone, SelectBox, SubBox, TextArea, ToneCard, ToolButton } from '@/shared/ui';
import { paramOf } from '../lib/ctx';
import { bottomScroll, footerScroll, FRAME_ICONS, PLACES, stripScroll, stripsOf } from '../lib/frame';
import { bottomLink, menuNode, uid } from '../model/defaults';
import { BOTTOM_MAX, moved, pickPage, replaced, toggleBottom, toggleFloat, without, withStrips } from '../model/edit';
import { Check } from './PageSection';
import type { BottomLink, FloatLink, FloatMenu, FrameIcon, MenuNode, ModuleInput, ScrollMode, SiteFrame, SitePage, StripItem, StripPlace } from '../model/types';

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
        <PageSelect pages={pages} value={page} placeholder="갈 페이지" label={`${label} 갈 페이지`} onChange={(id) => onChange(pickPage(pages, { label, page }, id))} />
      </div>
      {children}
      <RowActions first={first} last={last} onMove={onMove} onRemove={onRemove} name={label || '링크'} />
    </div>
  );
}

/** 사이트 메뉴 — 두 단계까지 */
function MenuEditor({ list, pages, onChange, depth = 0 }: { list: MenuNode[]; pages: SitePage[]; onChange: (n: MenuNode[]) => void; depth?: number }) {
  // 한 줄 늘면(메뉴 추가 · 페이지 추가) 새 줄이 보이게 — 예시를 불러와 한꺼번에 바뀐 것은 처음부터
  const box = useRef<HTMLUListElement>(null);
  const count = useRef(list.length);
  useLayoutEffect(() => {
    if (!depth && box.current) {
      if (list.length === count.current + 1) box.current.scrollTop = box.current.scrollHeight;
      else if (Math.abs(list.length - count.current) > 1) box.current.scrollTop = 0;
    }
    count.current = list.length;
  }, [list.length, depth]);
  const add = (
    <ToolButton mode="tertiary" addClass="shrink-0 self-start" onClick={() => onChange([...list, menuNode('', '')])}>
      {depth ? '하위 메뉴 추가' : '메뉴 추가'}
    </ToolButton>
  );
  const rows = (
    <ul ref={box} aria-label={depth ? undefined : '사이트 메뉴 목록'} className={depth ? 'flex flex-col gap-2 border-l-2 border-grayBlue-200 pl-3' : 'scrollbar-thin -m-1 flex max-h-[22rem] min-h-0 flex-col gap-3 overflow-y-auto p-1 xl:max-h-none'}>
      {list.map((m, i) => (
        <li key={m.id} className="flex flex-col gap-2">
          <LinkRow label={m.label} page={m.page} pages={pages} first={i === 0} last={i === list.length - 1} onChange={(x) => onChange(replaced(list, i, { ...m, ...x }))} onMove={(d) => onChange(moved(list, i, d))} onRemove={() => onChange(without(list, i))} />
          {!depth && (m.children.length > 0 ? <MenuEditor depth={1} list={m.children} pages={pages} onChange={(children) => onChange(replaced(list, i, { ...m, children }))} /> : <ToolButton mode="tertiary" addClass="self-start" onClick={() => onChange(replaced(list, i, { ...m, children: [menuNode('', '')] }))}>하위 메뉴 만들기</ToolButton>)}
        </li>
      ))}
      {depth > 0 && <li>{add}</li>}
    </ul>
  );
  if (depth) return rows;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {rows}
      {add}
    </div>
  );
}

/** 아이콘이 있는 바로 가기 — 하단 메뉴 · 플로팅 버튼. extra 는 줄 아래에 덧붙이는 칸 */
function BottomEditor<T extends BottomLink>({ list, pages, onChange, add = '바로 가기 추가', extra }: { list: T[]; pages: SitePage[]; onChange: (n: T[]) => void; add?: string; extra?: (l: T, patch: (n: Partial<T>) => void) => ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      {list.map((b, i) => {
        const row = (
          <LinkRow key={b.id} label={b.label} page={b.page} pages={pages} first={i === 0} last={i === list.length - 1} onChange={(x) => onChange(replaced(list, i, { ...b, ...x }))} onMove={(d) => onChange(moved(list, i, d))} onRemove={() => onChange(without(list, i))}>
            <div className="w-28 shrink-0">
              <SelectBox<FrameIcon> name={`${b.label} 아이콘`} value={b.icon} options={Object.entries(FRAME_ICONS).map(([value, x]) => ({ value: value as FrameIcon, label: x.label }))} onChange={(icon) => onChange(replaced(list, i, { ...b, icon }))} />
            </div>
          </LinkRow>
        );
        return extra ? (
          <SubBox key={b.id}>
            {row}
            {extra(b, (n) => onChange(replaced(list, i, { ...b, ...n })))}
          </SubBox>
        ) : (
          row
        );
      })}
      <ToolButton mode="tertiary" addClass="self-start" disabled={list.length >= BOTTOM_MAX} onClick={() => onChange([...list, bottomLink('', '', 'home') as T])}>
        {list.length >= BOTTOM_MAX ? '다섯 개까지' : add}
      </ToolButton>
    </div>
  );
}

/** 켜고 끄는 공통 틀 — 여러 개를 함께 켠다 */
const PARTS = { header: '헤더', footer: '푸터', bottom: '하단 메뉴', lnb: '옆 메뉴(LNB)', crumb: '이동 경로', toTop: '맨 위로 버튼', float: '플로팅 버튼', strip: '띠 공지', provider: 'React Query 준비' };
type Part = keyof typeof PARTS;
const isOn = (f: SiteFrame, k: Part): boolean => {
  if (k === 'crumb' || k === 'toTop' || k === 'provider') return f[k];
  if (k === 'bottom') return f.bottom.on ?? f.bottom.mobile.length + f.bottom.pc.length > 0;
  return !!f[k]?.on;
};
function togglePart(v: ModuleInput, k: Part): ModuleInput {
  const f = v.frame;
  const on = !isOn(f, k);
  if (k === 'bottom') return toggleBottom(v, on);
  if (k === 'float') return toggleFloat(v, on);
  return { ...v, frame: { ...f, [k]: k === 'crumb' || k === 'toTop' || k === 'provider' ? on : { ...f[k], on } } };
}

/** 거의 모든 사이트가 쓰는 틀은 진하게 */
const BASIC = { strong: true, badge: '기본 틀' };
/** 설정이 있는 틀 — 색과 나오는 자리로 구분한다 */
const PANELS: Partial<Record<Part, { tone: SectionTone; desc: string; strong?: boolean; badge?: string }>> = {
  header: { tone: 'blue', desc: '화면 맨 위', ...BASIC },
  bottom: { tone: 'teal', desc: '화면 아래에 떠 있는 바로 가기', ...BASIC },
  footer: { tone: 'gray', desc: '페이지 맨 끝', ...BASIC },
  lnb: { tone: 'green', desc: '본문 옆' },
  float: { tone: 'amber', desc: '화면 모서리의 둥근 버튼' },
  strip: { tone: 'rose', desc: '한 줄 알림' },
};
/** 켠 틀 하나의 설정 묶음 */
function Panel({ part, children }: { part: Part; children: ReactNode }) {
  return (
    <ToneCard title={PARTS[part]} label={`${PARTS[part]} 설정`} {...PANELS[part]}>
      {children}
    </ToneCard>
  );
}
/** 스크롤할 때 — 헤더 · 푸터 · 하단 메뉴 · 띠 공지가 같은 선택지를 쓴다 */
const PLACE_LABEL: Record<StripPlace, string> = { top: '헤더 위', under: '헤더 아래', bottom: '화면 아래' };
function ScrollField({ label = '스크롤할 때', value, at, onChange, hint }: { label?: string; value: ScrollMode; at: '위' | '아래'; onChange: (s: ScrollMode) => void; hint?: string }) {
  return (
    <Field label={label} hint={[value === 'hide' || value === 'show' ? '페이지 맨 위와 맨 끝에서는 늘 보입니다.' : '', hint].filter(Boolean).join(' ') || undefined}>
      <ChipGroup<ScrollMode> options={[{ value: 'hide', label: '내리면 숨고 올리면 보임' }, { value: 'show', label: '내리면 보이고 올리면 숨음' }, { value: 'fixed', label: `늘 ${at}에 고정` }, { value: 'static', label: '고정하지 않음' }]} value={value} onChange={onChange} />
    </Field>
  );
}

/** ② 사이트 이름 · 메뉴 */
export function MenuSection({ value: v, onChange }: { value: ModuleInput; onChange: (n: ModuleInput) => void }) {
  const f = v.frame;
  const set = (n: Partial<SiteFrame>) => onChange({ ...v, frame: { ...f, ...n } });
  return (
    <Section fill step={2} tone="teal" title="사이트 메뉴" desc="헤더 · 햄버거 메뉴 · 옆 메뉴 · 이동 경로가 같이 씁니다.">
      <Field label="사이트 이름">
        <Input value={f.name} onChange={(e) => set({ name: e.target.value })} aria-label="사이트 이름" />
      </Field>
      <Field label={`메뉴 (${f.menu.length}개)`} addClass="min-h-0 flex-1">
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
  const strips = stripsOf(f);
  const setStrips = (list: StripItem[]) => onChange({ ...v, frame: withStrips(f, list) });
  const setFloat = (n: Partial<FloatMenu>) => f.float && set({ float: { ...f.float, ...n } });
  const keys = Object.keys(PARTS) as Part[];
  const on = keys.filter((k) => isOn(f, k));
  const has = (k: Part) => on.includes(k);
  return (
    <Section step={3} tone="violet" title="공통 틀" desc="모든 페이지에 나오는 것입니다. 쓸 것을 모두 고르면 고른 것의 설정이 아래에 나옵니다.">
      <ChipChecks label="쓸 공통 틀" options={keys.map((k) => ({ value: k, label: PARTS[k] }))} values={on} onChange={(next) => onChange(togglePart(v, keys.find((k) => next.includes(k) !== has(k))!))} />
      <PackedGrid>
        {has('header') && (
          <Panel part="header">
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
          <Panel part="bottom">
            <ScrollField at="아래" value={bottomScroll(f)} onChange={(scroll) => set({ bottom: { ...f.bottom, scroll } })} />
            <div>
              <Check label="새 페이지를 저절로 넣기" checked={f.bottom.auto !== false} onChange={(auto) => set({ bottom: { ...f.bottom, auto } })} />
              <p className="text-2xs text-gray-500">페이지를 추가하면 다섯 개가 찰 때까지만 들어갑니다. 그 뒤에는 아래에서 갈 페이지 · 이름 · 아이콘 · 차례를 바꾸세요.</p>
            </div>
            {!f.bottom.pc.length !== !f.bottom.mobile.length && (
              <div className="flex flex-col items-start gap-2">
                <Notice tone="warn" items={[f.bottom.pc.length ? '모바일 바로 가기가 비어 있어 768px 보다 좁은 화면에는 하단 메뉴가 나오지 않습니다.' : 'PC · 태블릿 바로 가기가 비어 있어 768px 이상 화면(미리 보기의 패널 너비 · PC)에는 하단 메뉴가 나오지 않습니다.']} />
                <ToolButton onClick={() => set({ bottom: { ...f.bottom, [f.bottom.pc.length ? 'mobile' : 'pc']: (f.bottom.pc.length ? f.bottom.pc : f.bottom.mobile).map((x) => bottomLink(x.label, x.page, x.icon)) } })}>{f.bottom.pc.length ? 'PC 와 같게 채우기' : '모바일과 같게 채우기'}</ToolButton>
              </div>
            )}
            <SubBox>
            <Field label="모바일 — 화면 아래 탭 막대" hint="비워 두면 모바일에는 만들지 않습니다.">
              <BottomEditor list={f.bottom.mobile} pages={pages} onChange={(mobile) => set({ bottom: { ...f.bottom, mobile } })} />
            </Field>
            </SubBox>
            <SubBox>
            {f.bottom.pc.length > 0 && (
              <Field label="PC · 태블릿 막대의 위치" hint="모바일은 화면 너비 전체를 쓰는 막대라 위치가 없습니다.">
                <ChipGroup options={[{ value: 'left' as const, label: '왼쪽 아래' }, { value: 'center' as const, label: '가운데 아래' }, { value: 'right' as const, label: '오른쪽 아래' }]} value={f.bottom.place ?? 'center'} onChange={(place) => set({ bottom: { ...f.bottom, place } })} />
              </Field>
            )}
            <Field label="PC · 태블릿 — 화면 아래에 뜬 막대" hint="비워 두면 PC 에는 만들지 않습니다.">
              <BottomEditor list={f.bottom.pc} pages={pages} onChange={(pc) => set({ bottom: { ...f.bottom, pc } })} />
            </Field>
            </SubBox>
          </Panel>
        )}
        {has('footer') && (
          <Panel part="footer">
            <ScrollField at="아래" value={footerScroll(f)} hint={footerScroll(f) === 'static' ? undefined : '화면의 절반보다 길면 푸터 안에서 넘겨 봅니다.'} onChange={(scroll) => set({ footer: { ...f.footer, scroll } })} />
            {f.footer.groups.map((g, i) => {
              const setGroup = (n: Partial<typeof g>) => set({ footer: { ...f.footer, groups: replaced(f.footer.groups, i, { ...g, ...n }) } });
              return (
                <SubBox key={g.id}>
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
                </SubBox>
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
          <Panel part="lnb">
            <Field label="놓는 쪽" hint="하위 메뉴가 있는 페이지에만 나옵니다.">
              <ChipGroup options={[{ value: 'left' as const, label: '왼쪽에' }, { value: 'right' as const, label: '오른쪽에' }]} value={f.lnb.side} onChange={(side) => set({ lnb: { ...f.lnb, side } })} />
            </Field>
          </Panel>
        )}
        {has('float') && f.float && (
          <Panel part="float">
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="위치">
                <ChipGroup options={[{ value: 'right' as const, label: '오른쪽 아래' }, { value: 'left' as const, label: '왼쪽 아래' }]} value={f.float.side} onChange={(side) => setFloat({ side })} />
              </Field>
              <Field label="보이기">
                <ChipGroup options={[{ value: 'open' as const, label: '늘 펼쳐 두기' }, { value: 'fold' as const, label: '누르면 펼치기' }]} value={f.float.expand ? 'fold' : 'open'} onChange={(x) => setFloat({ expand: x === 'fold' })} />
              </Field>
            </div>
            <p className="text-2xs text-gray-500">{f.float.side === 'right' ? (f.toTop ? '"맨 위로" 버튼 바로 위에 놓입니다.' : '오른쪽 아래 끝에 놓입니다.') : '왼쪽 아래 끝에 놓입니다.'} 하단 메뉴 · 아래 띠 공지와는 겹치지 않게 비켜 섭니다.</p>
            {f.float.expand && (
              <Field label="펼치는 버튼의 이름" hint="화면에는 + 로 보이고, 화면 낭독기가 이 이름을 읽습니다.">
                <Input value={f.float.title} onChange={(e) => setFloat({ title: e.target.value })} aria-label="펼치는 버튼의 이름" />
              </Field>
            )}
            <Field label="버튼" hint="주소를 적으면 갈 페이지 대신 그 주소로 갑니다 (예: https://example.com · tel:02-000-0000).">
              <BottomEditor<FloatLink>
                list={f.float.links}
                pages={pages}
                onChange={(links) => setFloat({ links })}
                add="버튼 추가"
                extra={(l, patch) => <Input value={l.href ?? ''} onChange={(e) => patch({ href: e.target.value })} placeholder="다른 사이트 · 전화 · 메일 주소 (선택)" aria-label={`${l.label || '새 버튼'} 주소`} />}
              />
            </Field>
          </Panel>
        )}
        {has('strip') && (
          <Panel part="strip">
            {strips.map((s, i) => {
              const patch = (n: Partial<StripItem>) => setStrips(replaced(strips, i, { ...s, ...n }));
              const no = strips.length > 1 ? `띠 공지 ${i + 1}` : '띠 공지';
              return (
                <SubBox key={s.id} data-strip>
                  <div className="flex items-center gap-2">
                    <Input value={s.text} onChange={(e) => patch({ text: e.target.value })} placeholder="한 줄로 알릴 내용" aria-label={`${no} 글`} />
                    <RowActions first={i === 0} last={i === strips.length - 1} name={no} onMove={(d) => setStrips(moved(strips, i, d))} onRemove={() => setStrips(without(strips, i))} />
                  </div>
                  <ChipGroup<StripPlace> options={PLACES.map((value) => ({ value, label: PLACE_LABEL[value] }))} value={s.place} onChange={(place) => patch({ place })} />
                  <PageSelect pages={pages} value={s.page} placeholder="누르면 갈 페이지 (없음)" label={`${no} 페이지`} onChange={(page) => patch({ page })} />
                </SubBox>
              );
            })}
            <ToolButton mode="tertiary" addClass="self-start" onClick={() => setStrips([...strips, { id: uid('s'), text: '', page: '', place: PLACES.find((p) => !strips.some((s) => s.place === p)) ?? 'top' }])}>
              띠 공지 추가
            </ToolButton>
            {PLACES.filter((p) => strips.some((s) => s.place === p)).map((p) => (
              <ScrollField key={p} label={`${PLACE_LABEL[p]} 띠 — 스크롤할 때`} at={p === 'bottom' ? '아래' : '위'} value={stripScroll(f, p)} onChange={(scroll) => set({ strip: { ...f.strip, scrolls: { ...f.strip.scrolls, [p]: scroll } } })} />
            ))}
          </Panel>
        )}
      </PackedGrid>
      {has('provider') && <p className="text-2xs text-gray-500">React Query 준비: QueryClientProvider 를 틀에 함께 만듭니다. 프로젝트에 이미 있으면 끄세요.</p>}
    </Section>
  );
}
