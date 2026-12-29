import { analyzeScreen, type ApiInput, apiItemKey, BlockFields, ListControls, loadApiStack, savedScreen } from '@/entities/api';
import { COMPONENT_ID, menuHref, STORAGE_KEY } from '@/shared/config/storage';
import { save } from '@/shared/lib/io';
import { Field, IconLabel, Input, NumberInput, SelectBox, ToolButton, ToolLink } from '@/shared/ui';
import { fieldFor, plainFields } from '../lib/api';
import { apiOf, idSource, itemKeys, pageItems } from '../lib/bind';
import { paramOf } from '../lib/ctx';
import { settle } from '../lib/canvas';
import { apiChoices } from '../lib/choices';
import { API_SLOTS, CONTENT_MODULES, isListModule } from '../lib/pick';
import { pickApi, rankApis } from '../lib/recommend';
import { baseScreen, chartsOf, isScreen } from '../lib/screens';
import { itemName, PAGE_LINKS } from '../lib/validate';
import { mapAreas, patchPage } from '../model/edit';
import { canOutClose, DIALOG_PLACES, isDialog, isFloating, moduleInfo } from '../model/modules';
import { tunedOf, withScreen } from '../model/tuned';
import type { AfterAction, ModuleInput, ModuleItem, SitePage } from '../model/types';
import { AccountSettings } from './AccountSettings';
import { ApiPick } from './ApiPick';
import { ChipSteps } from './ChipSteps';
import { Choice, ContentEditor } from './ContentEditor';
import { CustomParts } from './CustomParts';
import { FormSteps } from './FormSteps';
import { ListFeatures, ValueNote } from './ListFeatures';
import { Check } from './PageSection';
import { TabItems } from './TabItems';

/** API 로 채우는 모듈의 자리 → 응답 필드 */
const SPOTS: Partial<Record<ModuleItem['def'], [string, string][]>> = {
  cards: [['title', '제목'], ['image', '이미지'], ['text', '설명']],
  custom: [['title', '제목'], ['image', '이미지'], ['text', '설명']],
  hero: [['title', '제목'], ['text', '설명'], ['image', '이미지'], ['href', '이동 주소']],
  faq: [['title', '질문'], ['text', '답변'], ['tag', '분류']],
  popup: [['title', '제목'], ['text', '내용'], ['image', '이미지']],
  reviews: [['text', '내용'], ['writer', '작성자'], ['rating', '별점'], ['date', '날짜']],
  cart: [['title', '상품 이름'], ['image', '이미지'], ['price', '한 개 값'], ['qty', '수량']],
};

/** 고른 모듈의 설정 — API 를 고르면 사이트의 apis 도 바뀌므로 입력 전체를 돌려준다 */
export function ItemSettings({ item: m, value: v, page, onChange, onMine }: { item: ModuleItem; value: ModuleInput; page: SitePage; onChange: (n: ModuleInput) => void; /** 내 모듈로 저장했을 때 */ onMine?: () => void }) {
  const put = (next: ModuleItem, apis: ApiInput[] = []) =>
    onChange({ ...patchPage(v, page.id, { areas: mapAreas(page, (i) => (i.id === m.id ? next : i)) }), apis: { ...v.apis, ...Object.fromEntries(apis.map((a) => [apiItemKey(a), a])) } });
  const set = (n: Partial<ModuleItem>) => put({ ...m, ...n });
  const opt = (k: string, x: string | boolean) => set({ options: { ...m.options, [k]: x } });
  if (m.block) return <BlockFields block={m.block} onChange={(block) => set({ block })} />;

  const main = apiOf(v, m);
  const text = (k: string, basic = '') => String(m.options[k] ?? basic);
  const pick = (slot: string, api: ApiInput) => {
    const r = pickApi(v, m, slot, api, apiChoices(v.apis));
    put(r.item, r.apis);
  };
  const clear = (slot: string) => set({ apis: Object.fromEntries(Object.entries(m.apis).filter(([k]) => k !== slot)) });

  const list = isListModule(m.def);
  /** 설명을 스스로 고르지 않는 모양 — 카드가 길어지지 않게 */
  const noText = m.def === 'cards' || (m.def === 'custom' && text('look', 'thumb') === 'thumb');
  const byButton = text('open') === 'button';
  const setOpen = (x: string) => {
    const next = patchPage(v, page.id, { areas: mapAreas(page, (i) => (i.id === m.id ? { ...m, options: { ...m.options, open: x, ...(text('button') ? {} : { button: '열기' }) } } : i)) });
    const areas = settle(next.pages.find((p) => p.id === page.id)!.areas, m.id, moduleInfo(m.def).minW);
    onChange(patchPage(next, page.id, { areas }));
  };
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
  const known = apiChoices(v.apis).map((c) => c.api);
  const paths = main ? itemKeys(main) : [];
  const screen = main && list ? { ...baseScreen(main, m, Object.values(v.apis)), bulk: apiOf(v, m, 'bulk') } : null;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {!isDialog(m) && m.def !== 'hero' && (
        <Field label="제목 (선택)">
          <Input value={m.title} onChange={(e) => set({ title: e.target.value })} placeholder="비우면 제목 없이" aria-label="모듈 제목" />
        </Field>
      )}
      {(API_SLOTS[m.def] ?? [])
        // 목록의 일괄 처리는 아래 목록 기능에서 켠다
        .filter((s) => s.key === 'main' || (main && s.key !== 'bulk' && (s.key !== 'source' || itemKeys(main).length === 1)))
        .map((s) => (
          <ApiPick key={s.key} label={s.label} hint={s.hint} value={m.apis[s.key] ?? ''} rank={() => rankApis(v, page, m, s.key, apiChoices(v.apis))} by={JSON.stringify([m.def, s.key, m.apis, page.url, Object.keys(v.apis)])} onPick={(api) => pick(s.key, api)} onClear={s.need ? undefined : () => clear(s.key)} />
        ))}
      {main && paths.length > 0 && (
        <div data-path-values className="flex flex-col gap-1 rounded-lg border border-grayBlue-100 p-3">
          <span className="text-sm">이 API 가 받아야 하는 값</span>
          {paths.map((k) => (
            <ValueNote key={k.key} name={k.key} api={main} apis={known} />
          ))}
          <span className="break-keep text-2xs text-gray-500">
            {idSource(page, m)?.from === 'picked' ? '같은 페이지의 목록에서 고른 항목의 값이 자동으로 들어갑니다.' : paramOf(page.url) ? `주소의 [${paramOf(page.url)}] 자리에서 자동으로 받습니다. 이 페이지로 오는 목록이 값을 넘기므로 사용자가 직접 적지 않습니다.` : `주소가 /products/[${paths[0].key}] 처럼 값을 받는 페이지에 놓으면 자동으로 들어갑니다.`}
          </span>
        </div>
      )}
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
      {m.def === 'custom' && <CustomParts item={m} api={main ?? undefined} apis={v.apis} opt={opt} onMine={onMine} />}
      {a &&
        SPOTS[m.def]!.filter(([spot]) => !(m.def === 'custom' && spot === 'image' && text('look') === 'text')).map(([spot, label]) => {
          const auto = fieldFor(a, { options: {} }, spot);
          return (
            <Field key={spot} label={`${label} 필드`}>
              <SelectBox
                name={`${label} 필드`}
                value={text(`f_${spot}`)}
                options={[{ value: '', label: `자동 (${noText && spot === 'text' ? '쓰지 않음' : (auto?.key ?? '없음')})` }, ...plainFields(a).map((f) => ({ value: f.key, label: f.key })), ...(spot === 'title' ? [] : [{ value: '-', label: '쓰지 않음' }])]}
                onChange={(x) => opt(`f_${spot}`, x)}
              />
            </Field>
          );
        })}
      {(m.def === 'cards' || m.def === 'custom' || (main && (m.def === 'hero' || m.def === 'popup'))) && (
        <Field label={m.def === 'custom' ? '한 페이지 개수' : '보일 개수'}>
          <NumberInput value={Number(text('count')) || (m.def === 'custom' ? 10 : m.def === 'cards' ? 4 : m.def === 'hero' ? 5 : 1)} onChange={(n) => opt('count', String(n))} aria-label="보일 개수" />
        </Field>
      )}
      {(m.def === 'cards' || (m.def === 'custom' && text('look', 'thumb') === 'thumb')) && <Choice label="한 줄에 (PC)" value={text('cols', '4')} options={[['2', '2개'], ['3', '3개'], ['4', '4개']]} onChange={(x) => opt('cols', x)} />}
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
      {m.def === 'faq' && (
        <>
          <Check label="분류 탭" checked={m.options.tabs !== false} onChange={(x) => opt('tabs', x)} />
          <Check label="질문 찾기" checked={m.options.find === true} onChange={(x) => opt('find', x)} />
        </>
      )}
      {m.def === 'reviews' && main && <Check label="이어 보기 (더 보기 · 페이지 번호)" checked={m.options.more !== false} onChange={(x) => opt('more', x)} />}
      {(m.def === 'alert' || m.def === 'confirm') && (
        <>
          <Choice label="여는 때" value={text('open', 'enter')} options={[['enter', '들어오면'], ['button', '버튼을 누르면']]} onChange={setOpen} />
          {byButton && (
            <Field label="여는 버튼 글자">
              <Input value={text('button')} onChange={(e) => opt('button', e.target.value)} placeholder="열기" aria-label="여는 버튼 글자" />
            </Field>
          )}
          <Field label="확인 버튼 글자">
            <Input value={text('ok')} onChange={(e) => opt('ok', e.target.value)} placeholder="확인" aria-label="확인 버튼 글자" />
          </Field>
          {m.def === 'confirm' && (
            <Field label="취소 버튼 글자">
              <Input value={text('cancel')} onChange={(e) => opt('cancel', e.target.value)} placeholder="취소" aria-label="취소 버튼 글자" />
            </Field>
          )}
        </>
      )}
      {isDialog(m) && (
        <>
          <Choice label="뜨는 위치" value={text('place', m.def === 'popup' ? 'auto' : 'center')} options={[...(m.def === 'popup' ? [['auto', '자동 (PC 가운데 · 모바일 아래)'] as [string, string]] : []), ...Object.entries(DIALOG_PLACES).map(([k, x]): [string, string] => [k, x.label])]} onChange={(x) => opt('place', x)} />
          {canOutClose(page, m) ? (
            <Check label={m.def === 'confirm' ? '창 밖을 누르면 닫기 (취소와 같음)' : '창 밖을 누르면 닫기'} checked={m.options.outClose === true} onChange={(x) => opt('outClose', x)} />
          ) : (
            <p className="text-2xs text-gray-500">들어오면 뜨는 창이 이 페이지에 둘 이상이라 "창 밖을 누르면 닫기" 를 쓸 수 없습니다 — 한 번 눌러 모두 닫힙니다. 공지는 공지 팝업 하나에 내용을 여러 개 넣으면 차례로 뜹니다.</p>
          )}
        </>
      )}
      {isFloating(m) && (
        <>
          <Check label="오늘 하루 보지 않기 버튼" checked={m.def === 'popup' ? m.options.today !== false : m.options.today === true} onChange={(x) => opt('today', x)} />
          <p className="text-2xs text-gray-500">페이지에 들어오면 창으로 뜹니다. 자리를 차지하지 않으니 다른 모듈과 겹쳐 놓아도 됩니다.</p>
        </>
      )}
      {isDialog(m) && !isFloating(m) && <p className="text-2xs text-gray-500">여는 버튼을 다른 모듈 위에 겹쳐 놓아도 됩니다. 넓은 화면에서는 그 자리에 버튼이 얹히고, 모바일에서는 차례대로 쌓입니다.</p>}
      {m.def === 'tabs' && <TabItems item={m} value={v} page={page} onTabs={(tabs, apis) => put({ ...m, tabs }, apis)} onChange={onChange} />}
      {m.def === 'chips' && main && (
        <>
          <ChipSteps item={m} value={v} onChange={(steps, apis) => put({ ...m, steps }, apis)} />
          <Choice label="결과를 부르는 때" value={text('run', 'auto')} options={[['auto', '고르면 바로'], ['button', '결과 보기를 누르면']]} onChange={(x) => opt('run', x)} />
          <Check label="고른 조건을 주소에 담기" checked={m.options.url === true} onChange={(x) => opt('url', x)} />
          <ListFeatures api={main} apis={known} value={screen!} only={['sort', 'pages']} onChange={(next) => set({ tuned: tunedOf(next) })} />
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
          <ListFeatures api={main} apis={known} value={screen!} byPath={paths[0]?.key} onChange={(next) => set({ tuned: tunedOf(next) })} />
          <Choice label="모양" value={text('shape', 'table')} options={[['table', '표'], ['cards', '카드']]} onChange={(x) => opt('shape', x)} />
          <ListControls
            value={screen!}
            api={main}
            stack={known}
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
