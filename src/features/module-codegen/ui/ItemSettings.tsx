import { analyzeScreen, type ApiInput, apiItemKey, BlockFields, linkedSource, ListControls, loadApiStack, savedScreen } from '@/entities/api';
import { COMPONENT_ID, menuHref, STORAGE_KEY } from '@/shared/config/storage';
import { save } from '@/shared/lib/io';
import { Field, IconLabel, Input, NumberInput, SelectBox, ToolButton, ToolLink } from '@/shared/ui';
import { fieldFor, plainFields } from '../lib/api';
import { apiOf, itemKeys, pageItems } from '../lib/bind';
import { paramOf } from '../lib/ctx';
import { API_SLOTS, apiReason, CONTENT_MODULES } from '../lib/pick';
import { baseScreen, chartsOf, isScreen } from '../lib/screens';
import { itemName, PAGE_LINKS } from '../lib/validate';
import { mapAreas, patchPage } from '../model/edit';
import { tunedOf, withScreen } from '../model/tuned';
import type { AfterAction, ModuleInput, ModuleItem, SitePage } from '../model/types';
import { AccountSettings } from './AccountSettings';
import { ApiPick, apiChoices } from './ApiPick';
import { ChipSteps } from './ChipSteps';
import { Choice, ContentEditor } from './ContentEditor';
import { FormSteps } from './FormSteps';
import { Check } from './PageSection';
import { TabItems } from './TabItems';

/** API 로 채우는 모듈의 자리 → 응답 필드 */
const SPOTS: Partial<Record<ModuleItem['def'], [string, string][]>> = {
  cards: [['title', '제목'], ['image', '이미지'], ['text', '설명']],
  hero: [['title', '제목'], ['text', '설명'], ['image', '이미지'], ['href', '이동 주소']],
  faq: [['title', '질문'], ['text', '답변'], ['tag', '분류']],
  popup: [['title', '제목'], ['text', '내용'], ['image', '이미지']],
  reviews: [['text', '내용'], ['writer', '작성자'], ['rating', '별점'], ['date', '날짜']],
  cart: [['title', '상품 이름'], ['image', '이미지'], ['price', '한 개 값'], ['qty', '수량']],
};

/** 고른 모듈의 설정 — API 를 고르면 사이트의 apis 도 바뀌므로 입력 전체를 돌려준다 */
export function ItemSettings({ item: m, value: v, page, onChange }: { item: ModuleItem; value: ModuleInput; page: SitePage; onChange: (n: ModuleInput) => void }) {
  const put = (next: ModuleItem, apis: ApiInput[] = []) =>
    onChange({ ...patchPage(v, page.id, { areas: mapAreas(page, (i) => (i.id === m.id ? next : i)) }), apis: { ...v.apis, ...Object.fromEntries(apis.map((a) => [apiItemKey(a), a])) } });
  const set = (n: Partial<ModuleItem>) => put({ ...m, ...n });
  const opt = (k: string, x: string | boolean) => set({ options: { ...m.options, [k]: x } });
  if (m.block) return <BlockFields block={m.block} onChange={(block) => set({ block })} />;

  const main = apiOf(v, m);
  const text = (k: string, basic = '') => String(m.options[k] ?? basic);
  const pick = (slot: string, api: ApiInput) => {
    const key = apiItemKey(api);
    if (slot !== 'main') return put({ ...m, apis: { ...m.apis, [slot]: key } }, [api]);
    // API 가 바뀌면 딸린 자리와 필드 고르기는 새로 — 수정 폼은 지금 값을 읽을 조회를 찾아 둔다
    const source = m.def === 'form' ? linkedSource(api, apiChoices(v.apis).map((c) => c.api).filter((a) => a.domain === api.domain)) : null;
    const options = Object.fromEntries(Object.entries(m.options).filter(([k]) => !k.startsWith('f_')));
    const next: ModuleItem = { ...m, options, apis: { main: key, ...(source ? { source: apiItemKey(source) } : {}) } };
    const extra: ApiInput[] = source ? [source] : [];
    // 후기 · 내 정보는 같은 도메인에서 함께 쓸 API 를 찾아 둔다 (빼도 된다)
    if (['reviews', 'profile', 'cart', 'signup', 'password'].includes(m.def)) {
      const near = apiChoices(v.apis).map((c) => c.api).filter((x) => x.domain === api.domain && x !== api);
      const site = { ...v, apis: { ...v.apis, [key]: api } };
      for (const s of API_SLOTS[m.def]!.slice(1)) {
        // 인증 · 중복 확인은 받는 값만으로는 가리기 어려워 함수 이름도 본다
        const name = { send: /send|request/i, check: /verif|check|confirm/i, unique: /check|dup|exist|avail/i }[s.key];
        const hit = near.find((x) => (!name || name.test(x.fnName)) && !apiReason(site, next, s.key, x));
        if (hit) (next.apis[s.key] = apiItemKey(hit)), extra.push(hit);
      }
    }
    put(isScreen(m.def) ? withScreen(next, api) : next, [api, ...extra]);
  };
  const clear = (slot: string) => set({ apis: Object.fromEntries(Object.entries(m.apis).filter(([k]) => k !== slot)) });

  const list = m.def === 'list' || m.def === 'chips' || m.def === 'cards';
  const others = pageItems(page).filter((x) => x.id !== m.id && apiOf(v, x) && itemKeys(apiOf(v, x)!).length === 1 && (x.def === 'detail' || x.def === 'form' || x.def === 'reviews'));
  /** 갈 곳 하나로 — page:아이디 · item:아이디 */
  const after = m.after.go === 'none' ? 'none' : `${m.after.go}:${m.after.to}`;
  const name = (p: SitePage) => `${p.title.trim() || '제목 없음'} (${p.url})`;
  const targets = v.pages.filter((p) => (list ? !!paramOf(p.url) : true));
  const setAfter = (x: string) => {
    const [go, to = ''] = x.split(':');
    set({ after: { go: go as AfterAction['go'], to } });
  };
  const a = main && SPOTS[m.def] ? analyzeScreen(main) : null;
  const stacked = !!main && loadApiStack().some((x) => apiItemKey(x) === apiItemKey(main));
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {m.def !== 'popup' && m.def !== 'hero' && (
        <Field label="제목 (선택)">
          <Input value={m.title} onChange={(e) => set({ title: e.target.value })} placeholder="비우면 제목 없이" aria-label="모듈 제목" />
        </Field>
      )}
      {(API_SLOTS[m.def] ?? [])
        // 목록의 일괄 처리는 아래 목록 기능에서 켠다
        .filter((s) => s.key === 'main' || (main && s.key !== 'bulk' && (s.key !== 'source' || itemKeys(main).length === 1)))
        .map((s) => (
          <ApiPick key={s.key} label={s.label} hint={s.hint} value={m.apis[s.key] ?? ''} site={v.apis} reason={(api) => apiReason(v, m, s.key, api)} onPick={(api) => pick(s.key, api)} onClear={s.need ? undefined : () => clear(s.key)} />
        ))}
      {main && isScreen(m.def) && stacked && (
        <div className="flex flex-wrap items-center gap-2">
          <ToolLink href={menuHref(COMPONENT_ID)} onClick={() => save(STORAGE_KEY.component.pick, apiItemKey(main))}>
            <IconLabel icon="arrow" size="sm">3단계에서 고치기</IconLabel>
          </ToolLink>
          {savedScreen(main) && (
            <ToolButton mode="tertiary" onClick={() => put(withScreen(m, main))}>
              3단계 설정 다시 가져오기
            </ToolButton>
          )}
        </div>
      )}
      {CONTENT_MODULES.includes(m.def) && !main && <ContentEditor def={m.def} list={m.content} pages={v.pages} onChange={(content) => set({ content })} />}
      {a &&
        SPOTS[m.def]!.map(([spot, label]) => {
          const auto = fieldFor(a, { options: {} }, spot);
          return (
            <Field key={spot} label={`${label} 필드`}>
              <SelectBox
                name={`${label} 필드`}
                value={text(`f_${spot}`)}
                options={[{ value: '', label: `자동 (${m.def === 'cards' && spot === 'text' ? '쓰지 않음' : (auto?.key ?? '없음')})` }, ...plainFields(a).map((f) => ({ value: f.key, label: f.key })), ...(spot === 'title' ? [] : [{ value: '-', label: '쓰지 않음' }])]}
                onChange={(x) => opt(`f_${spot}`, x)}
              />
            </Field>
          );
        })}
      {(m.def === 'cards' || (main && (m.def === 'hero' || m.def === 'popup'))) && (
        <Field label="보일 개수">
          <NumberInput value={Number(text('count')) || (m.def === 'cards' ? 4 : m.def === 'hero' ? 5 : 1)} onChange={(n) => opt('count', String(n))} aria-label="보일 개수" />
        </Field>
      )}
      {m.def === 'cards' && <Choice label="한 줄에 (PC)" value={text('cols', '4')} options={[['2', '2개'], ['3', '3개'], ['4', '4개']]} onChange={(x) => opt('cols', x)} />}
      {m.def === 'hero' && (
        <>
          <Check label="자동으로 넘기기" checked={m.options.auto !== false} onChange={(x) => opt('auto', x)} />
          {m.options.auto !== false && (
            <Field label="넘기는 간격 (초)" hint="2 ~ 30초. 멈춤 버튼이 함께 나옵니다.">
              <NumberInput value={Number(text('seconds')) || 5} onChange={(n) => opt('seconds', String(n))} aria-label="넘기는 간격" />
            </Field>
          )}
          <Choice label="높이" value={text('ratio', 'mid')} options={[['low', '낮게'], ['mid', '보통'], ['high', '높게']]} onChange={(x) => opt('ratio', x)} />
          <Choice label="넘기는 모양" value={text('effect', 'slide')} options={[['slide', '옆으로'], ['fade', '겹쳐서']]} onChange={(x) => opt('effect', x)} />
          <Choice label="위치 표시" value={text('pager', 'dots')} options={[['dots', '점'], ['number', '숫자'], ['none', '없음']]} onChange={(x) => opt('pager', x)} />
          <Choice label="글 자리" value={text('align', 'left')} options={[['left', '왼쪽'], ['center', '가운데']]} onChange={(x) => opt('align', x)} />
          <Check label="이전 · 다음 버튼" checked={m.options.arrow !== false} onChange={(x) => opt('arrow', x)} />
          <Check label="화면 양 끝까지 넓히기" checked={m.options.full === true} onChange={(x) => opt('full', x)} />
        </>
      )}
      {m.def === 'popup' && <p className="text-2xs text-gray-500">페이지에 들어오면 창으로 뜹니다. 화면에서 자리를 차지하지 않으니 맨 아래 줄에 두세요.</p>}
      {m.def === 'tabs' && <TabItems item={m} value={v} page={page} onTabs={(tabs) => set({ tabs })} onChange={onChange} />}
      {m.def === 'chips' && main && (
        <>
          <ChipSteps item={m} value={v} onChange={(steps, apis) => put({ ...m, steps }, apis)} />
          <Choice label="결과를 부르는 때" value={text('run', 'auto')} options={[['auto', '고르면 바로'], ['button', '결과 보기를 누르면']]} onChange={(x) => opt('run', x)} />
          <Check label="고른 조건을 주소에 담기" checked={m.options.url === true} onChange={(x) => opt('url', x)} />
          <Choice label="결과 모양" value={text('shape', 'table')} options={[['table', '표'], ['cards', '카드']]} onChange={(x) => opt('shape', x)} />
        </>
      )}
      {(m.def === 'phone' || m.def === 'signup' || m.def === 'password') && <AccountSettings item={m} value={v} opt={opt} />}
      {m.def === 'steps' && main && <FormSteps item={m} api={main} onChange={(formSteps) => set({ tuned: { ...m.tuned, formSteps } })} />}
      {m.def === 'summary' && main && (
        <>
          <Check label="숫자 카드" checked={m.options.cards !== false} onChange={(x) => opt('cards', x)} />
          {chartsOf(main, m, true).map((g) => (
            <Choice key={g.key} label={`${g.title} 그래프`} value={g.look} options={[['bars', '가로 막대'], ['columns', '세로 막대'], ['share', '비율'], ['-', '없음']]} onChange={(x) => opt(`chart_${g.key}`, x)} />
          ))}
        </>
      )}
      {m.def === 'list' && main && (
        <>
          <Choice label="모양" value={text('shape', 'table')} options={[['table', '표'], ['cards', '카드']]} onChange={(x) => opt('shape', x)} />
          <ListControls
            value={{ ...baseScreen(main, m, Object.values(v.apis)), bulk: apiOf(v, m, 'bulk') }}
            api={main}
            stack={apiChoices(v.apis).map((c) => c.api)}
            onChange={(next) => {
              const { bulk: _, ...apis } = m.apis;
              put({ ...m, tuned: tunedOf(next), apis: next.bulk ? { ...apis, bulk: apiItemKey(next.bulk) } : apis }, next.bulk ? [next.bulk] : []);
            }}
          />
        </>
      )}
      {main && (list || ['form', 'steps', 'login', 'signup', 'password', 'phone'].includes(m.def)) && (
        <Field label={list ? '항목을 누르면' : m.def === 'login' ? '로그인한 뒤' : '저장한 뒤'} hint={list && !targets.length ? '/products/[productId] 처럼 주소 값이 있는 페이지를 만들면 고를 수 있습니다.' : undefined}>
          <SelectBox
            name={list ? '항목을 누르면' : '끝난 뒤 갈 곳'}
            value={after}
            options={[{ value: 'none', label: list ? '아무 일도 하지 않기' : '그대로 있기' }, ...targets.map((p) => ({ value: `page:${p.id}`, label: `${name(p)} 로 이동` })), ...(m.def === 'list' ? others.map((x) => ({ value: `item:${x.id}`, label: `같은 페이지의 "${itemName(x)}" 에 보이기` })) : [])]}
            onChange={setAfter}
          />
        </Field>
      )}
      {m.def === 'detail' && text('goPage') && (
        <Field label="이동 버튼 글자">
          <Input value={text('goLabel')} onChange={(e) => opt('goLabel', e.target.value)} placeholder="신청하기" aria-label="이동 버튼 글자" />
        </Field>
      )}
      {(PAGE_LINKS[m.def] ?? []).map(([k, label]) => (
        <Field key={k} label={label}>
          <SelectBox name={label} value={text(k)} options={[{ value: '', label: '없음' }, ...v.pages.filter((p) => p.id !== page.id && (!paramOf(p.url) || !!paramOf(page.url) || k === 'editPage' || k === 'goPage')).map((p) => ({ value: p.id, label: name(p) }))]} onChange={(x) => opt(k, x)} />
        </Field>
      ))}
    </div>
  );
}
