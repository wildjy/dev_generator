/** 입력 검사 — 비면 통과. 어느 페이지 · 모듈인지 앞에 적는다 */
import { PLACES, stripsOf } from './frame';
import { analyzeScreen, type ApiInput, blockErrors, blockInfo, buildSpec, defaultApiSettings, screenCall } from '@/entities/api';
import { isDialog, moduleInfo } from '../model/modules';
import type { MenuNode, ModuleInput, ModuleItem, SitePage } from '../model/types';
import { accountErrors, phoneErrors } from './account';
import { plainFields } from './api';
import { apiOf, idSource, itemKeys, pageItems, resultField, rowLink } from './bind';
import { paramOf, urlShape } from './ctx';
import { allItems } from './env';
import { blockers, boundsOf, fits, PAGE_BOUNDS } from './grid';
import { API_SLOTS, apiReason, CONTENT_MODULES, isListModule } from './pick';
import { baseScreen, linkTarget, stepsFor } from './screens';

const URL_RE = /^\/$|^(\/([a-z0-9][a-z0-9-_]*|\[[A-Za-z_]\w*\]))+$/i;

export function urlError(url: string): string | null {
  if (!URL_RE.test(url)) return '주소는 / 로 시작하고 영문 · 숫자 · - 만 씁니다 (예: /products, /products/[productId]).';
  if ((url.match(/\[/g) ?? []).length > 1) return '주소 값([이름])은 하나까지 넣을 수 있습니다.';
  return null;
}

/** 페이지끼리 주소가 겹치거나 같은 자리의 값 이름이 다른지 (Next.js 가 막는다) */
export function pageErrors(pages: SitePage[]): string[] {
  const out: string[] = [];
  const shapes = new Map<string, string>();
  const slots = new Map<string, string>();
  for (const p of pages) {
    const name = p.title.trim() || p.url;
    if (!p.title.trim()) out.push(`${p.url}: 페이지 제목을 적어 주세요.`);
    const bad = urlError(p.url);
    if (bad) {
      out.push(`${name}: ${bad}`);
      continue;
    }
    const shape = urlShape(p.url);
    if (shapes.has(shape)) out.push(`${name}: "${shapes.get(shape)}" 과(와) 주소가 겹칩니다 (${p.url}).`);
    shapes.set(shape, name);
    const param = paramOf(p.url);
    if (!param) continue;
    const head = p.url.slice(0, p.url.indexOf('['));
    if (slots.has(head) && slots.get(head) !== param) out.push(`${name}: ${head} 뒤의 주소 값 이름이 [${slots.get(head)}] 와 [${param}] 로 다릅니다 — 하나로 맞추세요 (Next.js 규칙).`);
    slots.set(head, slots.get(head) ?? param);
  }
  return out;
}

export function validateSite(v: ModuleInput): string[] {
  if (!v.pages.length) return ['페이지를 하나 이상 만드세요.'];
  const out = pageErrors(v.pages);
  const page = (id: string) => v.pages.find((p) => p.id === id);
  const link = (where: string, id: string) => {
    const p = page(id);
    if (!p) out.push(`${where}: 갈 페이지를 고르세요.`);
    else if (paramOf(p.url)) out.push(`${where}: "${p.title}" 은(는) 주소 값이 필요한 페이지라 메뉴에서 바로 갈 수 없습니다.`);
  };
  const { frame: f } = v;
  if (!f.name.trim()) out.push('공통 틀: 사이트 이름을 적어 주세요.');
  const menu = (list: MenuNode[], up = '') => {
    const labels = list.map((m) => m.label.trim());
    list.forEach((m, i) => {
      const where = `메뉴 "${up}${labels[i] || i + 1}"`;
      if (!labels[i]) out.push(`${where}: 이름을 적어 주세요.`);
      else if (labels.indexOf(labels[i]) !== i) out.push(`${where}: 이름이 겹칩니다.`);
      link(where, m.page);
      menu(m.children, `${labels[i]} › `);
    });
  };
  menu(f.menu);
  if (f.header.login) link('헤더의 로그인', f.header.login);
  if (f.footer.on) {
    const names = f.footer.groups.map((g) => g.title.trim());
    f.footer.groups.forEach((g, i) => {
      if (!names[i] || names.indexOf(names[i]) !== i) out.push(`푸터 묶음 ${i + 1}: 서로 다른 제목을 적어 주세요.`);
      g.links.forEach((l) => (l.label.trim() ? link(`푸터 "${l.label}"`, l.page) : out.push(`푸터 "${g.title}": 링크 이름을 적어 주세요.`)));
    });
  }
  if (f.bottom.on && !f.bottom.mobile.length && !f.bottom.pc.length) out.push('하단 메뉴: 바로 가기를 하나 이상 넣거나 끄세요.');
  for (const [name, list] of f.bottom.on === false ? [] : ([['모바일 하단 메뉴', f.bottom.mobile], ['PC 하단 메뉴', f.bottom.pc]] as const)) {
    if (list.length > 5) out.push(`${name}: 다섯 개까지 넣을 수 있습니다.`);
    list.forEach((l) => (l.label.trim() ? link(`${name} "${l.label}"`, l.page) : out.push(`${name}: 이름을 적어 주세요.`)));
    if (new Set(list.map((l) => l.label.trim())).size < list.length) out.push(`${name}: 이름이 서로 달라야 합니다.`);
  }
  if (f.strip.on) {
    const strips = stripsOf(f);
    strips.forEach((s, i) => {
      const name = strips.length > 1 ? `띠 공지 ${i + 1}` : '띠 공지';
      if (!s.text.trim()) out.push(`${name}: 글을 적어 주세요.`);
      else if (strips.findIndex((x) => x.text.trim() === s.text.trim()) !== i) out.push(`${name}: 앞의 띠와 글이 같습니다 (닫은 것을 글로 기억해 함께 사라집니다).`);
      if (s.page) link(name, s.page);
    });
    if (PLACES.some((p) => strips.filter((s) => s.place === p).length > 3)) out.push('띠 공지: 같은 자리에는 세 개까지 넣을 수 있습니다.');
  }
  if (f.float?.on) {
    const { links, expand, title } = f.float;
    if (!links.length) out.push('플로팅 버튼: 버튼을 하나 이상 넣거나 끄세요.');
    if (links.length > 5) out.push('플로팅 버튼: 다섯 개까지 넣을 수 있습니다.');
    if (expand && !title.trim()) out.push('플로팅 버튼: 펼치는 버튼의 이름을 적어 주세요.');
    if (new Set(links.map((l) => l.label.trim())).size < links.length) out.push('플로팅 버튼: 이름이 서로 달라야 합니다.');
    for (const l of links) {
      const href = l.href?.trim();
      if (!l.label.trim()) out.push('플로팅 버튼: 이름을 적어 주세요.');
      else if (!href) link(`플로팅 버튼 "${l.label}"`, l.page);
      else if (!/^(https?:\/\/|tel:|mailto:|\/)\S+$/i.test(href)) out.push(`플로팅 버튼 "${l.label}": 주소는 https:// · tel: · mailto: 로 시작해야 합니다.`);
    }
  }

  for (const p of v.pages) {
    const at = (what: string) => `${p.title.trim() || p.url} › ${what}`;
    p.areas.forEach((a, i) => {
      if (!fits(a.at, p.areas.filter((x) => x !== a).map((x) => x.at), PAGE_BOUNDS)) out.push(`${at(a.name || `영역 ${i + 1}`)}: 다른 영역과 겹치거나 격자를 벗어났습니다.`);
      a.items.forEach((m) => {
        if (!fits(m.at, blockers(a.items, m), boundsOf(a))) out.push(`${at(a.name)}: 모듈이 겹치거나 영역을 벗어났습니다.`);
      });
    });
    for (const m of allItems(p.areas.flatMap((a) => a.items))) out.push(...itemErrors(m, v, p).map((x) => `${at(itemName(m))}: ${x}`));
  }
  return out;
}

export const itemName = (m: ModuleItem) => (m.block ? blockInfo(m.block.kind).label : m.title.trim() || moduleInfo(m.def).label);

/** 버튼으로 갈 페이지 — 모듈 설정 이름 → 화면 글자 */
export const PAGE_LINKS: Partial<Record<ModuleItem['def'], [key: string, label: string][]>> = {
  list: [['newPage', '등록 버튼']],
  detail: [['listPage', '목록으로 버튼'], ['editPage', '수정 버튼'], ['goPage', '이동 버튼 (신청 · 구매)']],
  form: [['listPage', '취소 버튼']],
  steps: [['listPage', '취소 버튼']],
  cards: [['morePage', '더 보기 버튼']],
  login: [['joinPage', '회원가입 버튼'], ['findPage', '비밀번호 찾기 버튼']],
  signup: [['listPage', '취소 버튼']],
  password: [['listPage', '취소 버튼']],
  alert: [['okPage', '확인을 누르면 갈 곳']],
  confirm: [['okPage', '확인을 누르면 갈 곳'], ['cancelPage', '취소를 누르면 갈 곳']],
  cart: [['orderPage', '주문하기 버튼'], ['shopPage', '비었을 때 갈 곳']],
};

/** 탭 안에 넣지 않는 모듈 — 탭 · 창 · 화면 너비를 쓰는 것 */
export const NOT_IN_TABS: ModuleItem['def'][] = ['tabs', 'popup', 'alert', 'confirm', 'hero'];
function tabErrors(m: ModuleItem): string[] {
  const list = m.tabs ?? [];
  const out: string[] = [];
  if (list.length < 2) out.push('탭을 두 개 이상 만드세요.');
  const names = list.map((t) => t.label.trim());
  list.forEach((t, i) => {
    if (!names[i]) out.push(`${i + 1}번째 탭: 이름을 적어 주세요.`);
    else if (names.indexOf(names[i]) !== i) out.push(`탭 "${names[i]}": 이름이 겹칩니다.`);
    if (!t.items.length) out.push(`탭 "${names[i] || i + 1}": 모듈을 하나 이상 넣으세요.`);
    if (t.items.some((x) => NOT_IN_TABS.includes(x.def))) out.push(`탭 "${names[i] || i + 1}": 탭 · 팝업 · 비주얼 슬라이드는 탭 안에 넣을 수 없습니다.`);
  });
  return out;
}

/** 조건으로 보낼 수 있는 결과 API 의 요청 값 */
export const chipParams = (v: ModuleInput, m: ModuleItem, main: ApiInput) => screenCall({ ...baseScreen(main, m, Object.values(v.apis)), withSearch: false, tabs: null }, 3).rows;

function chipErrors(m: ModuleItem, v: ModuleInput, main: ApiInput, p: SitePage): string[] {
  const steps = m.steps ?? [];
  const out: string[] = [];
  if (m.options.url && pageItems(p).some((x) => x !== m && x.def === 'chips' && x.options.url && x.steps?.some((s) => steps.some((t) => t.param === s.param)))) out.push('같은 페이지의 다른 조건 칩과 주소에 담을 이름이 겹칩니다 — 한쪽은 "주소에 담기" 를 꺼 주세요.');
  if (!steps.length) return ['조건을 하나 이상 만드세요.'];
  if (steps.length > 5) out.push('조건은 다섯 개까지 넣을 수 있습니다.');
  const rows = chipParams(v, m, main);
  steps.forEach((s, i) => {
    const name = `조건 ${i + 1}${s.label.trim() ? ` "${s.label.trim()}"` : ''}`;
    const row = rows.find((r) => r.name === s.param);
    if (!s.label.trim()) out.push(`${name}: 이름을 적어 주세요.`);
    if (!row) out.push(`${name}: 결과 API 로 보낼 요청 값을 고르세요.`);
    else if (steps.findIndex((x) => x.param === s.param) !== i) out.push(`${name}: 보낼 요청 값(${s.param})이 다른 조건과 겹칩니다.`);
    else if (row.required && !s.required) out.push(`${name}: 결과 API 에 꼭 필요한 값입니다 — "꼭 골라야 함" 을 켜세요.`);
    for (const p of s.parents) if (steps.findIndex((x) => x.id === p.step) >= i || !steps.some((x) => x.id === p.step)) out.push(`${name}: 앞에 있는 조건에만 이을 수 있습니다.`);
    if (!s.api) {
      const values = s.options.map((o) => o.value.trim());
      if (!values.length || values.some((x) => !x)) out.push(`${name}: 선택지를 적어 주세요 (값은 비울 수 없습니다).`);
      if (new Set(s.options.map((o) => JSON.stringify([o.value.trim(), o.when ?? {}]))).size < values.length) out.push(`${name}: 같은 선택지가 두 번 있습니다.`);
      return;
    }
    const api = v.apis[s.api];
    const why = api ? optionReason(api) : '선택지 API 를 찾지 못했습니다 — 다시 고르세요.';
    if (why) return void out.push(`${name}: ${why}`);
    const fields = plainFields(analyzeScreen(api)).map((f) => f.key);
    if (!fields.includes(s.valueKey)) out.push(`${name}: 선택지의 값으로 쓸 필드를 고르세요.`);
    const need = optionParams(api);
    const given = s.parents.map((p) => p.param);
    if (s.parents.some((p) => !need.some((r) => r.name === p.param))) out.push(`${name}: 앞 조건의 값을 선택지 API 의 어느 요청 값으로 보낼지 고르세요.`);
    if (new Set(given).size < given.length) out.push(`${name}: 앞 조건 둘을 같은 요청 값으로 보냅니다.`);
    const left = need.filter((r) => r.required && !given.includes(r.name));
    if (left.length) out.push(`${name}: 선택지 API 에 꼭 필요한 값(${left.map((r) => r.name).join(' · ')})을 앞 조건에서 이어 주세요.`);
  });
  const left = rows.filter((r) => r.required && !steps.some((s) => s.param === r.name));
  if (left.length) out.push(`결과 API 에 꼭 필요한 값(${left.map((r) => r.name).join(' · ')})을 정하는 조건이 없습니다.`);
  return out;
}
/** 선택지 API 가 받는 요청 값 — 앞 조건의 값을 넣을 자리 */
export const optionParams = (api: ApiInput) => {
  const s = buildSpec(api, defaultApiSettings(), 3);
  const a = analyzeScreen(api);
  return [...s.pathParams, ...s.queryParams, ...s.bodyRows].filter((r) => ![a.pageParam?.name, a.sizeParam?.name].includes(r.name));
};
/** 선택지로 쓸 수 없는 API 인 이유 */
export function optionReason(api: ApiInput): string | null {
  const a = analyzeScreen(api);
  if (a.kind !== 'list' || a.entries) return '목록을 돌려주는 조회 API 가 아닙니다.';
  if (buildSpec(api, defaultApiSettings(), 3).enabledBy) return '조회 조건이 따로 있는 API 는 선택지로 쓸 수 없습니다.';
  return plainFields(a).length ? null : '값 · 글자로 쓸 필드가 없습니다.';
}

export function itemErrors(m: ModuleItem, v: ModuleInput, p: SitePage): string[] {
  if (m.def === 'block') return m.block ? blockErrors(m.block) : ['내용이 없습니다 — 지우고 다시 놓으세요.'];
  if (m.def === 'tabs') return tabErrors(m);
  const out: string[] = [];
  const page = (id: string) => v.pages.find((x) => x.id === id);
  const main = apiOf(v, m);
  for (const s of API_SLOTS[m.def] ?? []) {
    const api = apiOf(v, m, s.key);
    if (!api) {
      if (s.need) out.push(`${s.label}를 고르세요.`);
      else if (m.apis[s.key]) out.push(`${s.label}를 찾지 못했습니다 — 다시 고르세요.`);
      continue;
    }
    const why = apiReason(v, m, s.key, api);
    if (why) out.push(`${s.label}: ${why}`);
  }
  if (CONTENT_MODULES.includes(m.def) && !main) {
    if (!m.content.length) out.push('내용을 하나 이상 넣거나 API 를 고르세요.');
    m.content.forEach((x, i) => {
      if (!x.title.trim()) out.push(`${i + 1}번째 내용: 제목을 적어 주세요.`);
      const to = x.page ? page(x.page) : undefined;
      if (to && paramOf(to.url)) out.push(`${i + 1}번째 내용: "${to.title}" 은(는) 주소 값이 필요한 페이지라 바로 갈 수 없습니다.`);
    });
  }
  if (isDialog(m) && m.options.open === 'button' && !String(m.options.button ?? '').trim()) out.push('창을 여는 버튼의 글자를 적어 주세요.');
  if (m.def === 'chips' && main && !out.length) out.push(...chipErrors(m, v, main, p));
  if (m.def === 'phone' && !out.length) out.push(...phoneErrors(v, m));
  if ((m.def === 'signup' || m.def === 'password') && main && !out.length) out.push(...accountErrors(v, m, baseScreen(main, m, [])));
  if (m.def === 'steps' && main && !out.length && stepsFor(m, baseScreen(main, m, [])).filter((s) => s.keys.length).length < 2) out.push('입력칸을 두 단계 이상으로 나눠 주세요.');
  if (out.length) return out;

  // 어느 항목인지 받을 곳
  const key = main && !CONTENT_MODULES.includes(m.def) && m.def !== 'cards' && m.def !== 'custom' ? itemKeys(main)[0] : undefined;
  const from = idSource(p, m);
  const side = m.def === 'reviews' && apiOf(v, m, 'create') ? itemKeys(apiOf(v, m, 'create')!)[0] : undefined;
  if (side && !key && !from) out.push(`쓰기 API 가 어느 항목인지(${side.key}) 받을 곳이 없습니다 — 주소 값이 있는 페이지에 놓으세요.`);
  if (key && !from) out.push(`어느 항목인지(${key.key}) 받을 곳이 없습니다 — 페이지 주소를 ${p.url === '/' ? '' : p.url.replace(/\/$/, '')}/[${key.key}] 처럼 바꾸거나, 같은 페이지의 목록에서 "누르면 옆에 보이기" 로 이으세요.`);

  // 누르거나 끝난 뒤 갈 곳
  if (m.after.go === 'item') {
    const to = pageItems(p).find((x) => x.id === m.after.to);
    if (!to) out.push('누르면 보일 모듈을 고르세요.');
    else if (!apiOf(v, to) || itemKeys(apiOf(v, to)!).length !== 1) out.push(`"${itemName(to)}" 은(는) 항목 하나를 받는 모듈이 아닙니다.`);
  }
  if (m.after.go === 'page') {
    const to = page(m.after.to);
    const param = to && paramOf(to.url);
    if (!to) out.push('갈 페이지를 고르세요.');
    else if (isListModule(m.def)) {
      if (!param) out.push(`"${to.title}" 주소에 항목 값([이름])이 없습니다 — 누른 항목을 열 수 없습니다.`);
    } else if (param && !key && !paramOf(p.url) && !resultField(main!, param)) out.push(`저장 응답에 ${param} 이(가) 없어 "${to.title}" (으)로 갈 수 없습니다 — 목록 페이지로 바꾸세요.`);
  }
  const target = main && isListModule(m.def) ? linkTarget(v, p, m) : null;
  if (target && !rowLink(main!, target.api, target.param)) out.push(`목록의 행에 넘길 ID(${target.param})가 없습니다.`);
  for (const [k, label] of PAGE_LINKS[m.def] ?? []) {
    const id = String(m.options[k] ?? '');
    const to = id ? page(id) : undefined;
    if (id && !to) out.push(`${label}: 갈 페이지를 다시 고르세요.`);
    else if (to && paramOf(to.url) && !paramOf(p.url) && !((k === 'editPage' || k === 'goPage') && from)) out.push(`${label}: "${to.title}" 은(는) 주소 값이 필요한 페이지입니다.`);
  }
  return out;
}
