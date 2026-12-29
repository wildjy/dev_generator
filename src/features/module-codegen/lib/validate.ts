/** 입력 검사 — 비면 통과. 어느 페이지 · 모듈인지 앞에 적는다 */
import { blockErrors, blockInfo } from '@/entities/api';
import { moduleInfo } from '../model/modules';
import type { MenuNode, ModuleInput, ModuleItem, SitePage } from '../model/types';
import { apiOf, idSource, itemKeys, pageItems, resultField, rowLink } from './bind';
import { paramOf, urlShape } from './ctx';
import { allItems } from './env';
import { boundsOf, fits, PAGE_BOUNDS } from './grid';
import { API_SLOTS, apiReason, CONTENT_MODULES } from './pick';
import { linkTarget } from './screens';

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
  for (const [name, list] of [['모바일 하단 메뉴', f.bottom.mobile], ['PC 하단 메뉴', f.bottom.pc]] as const) {
    if (list.length > 5) out.push(`${name}: 다섯 개까지 넣을 수 있습니다.`);
    list.forEach((l) => (l.label.trim() ? link(`${name} "${l.label}"`, l.page) : out.push(`${name}: 이름을 적어 주세요.`)));
    if (new Set(list.map((l) => l.label.trim())).size < list.length) out.push(`${name}: 이름이 서로 달라야 합니다.`);
  }
  if (f.strip.on && !f.strip.text.trim()) out.push('띠 공지: 글을 적어 주세요.');
  if (f.strip.on && f.strip.page) link('띠 공지', f.strip.page);

  for (const p of v.pages) {
    const at = (what: string) => `${p.title.trim() || p.url} › ${what}`;
    p.areas.forEach((a, i) => {
      if (!fits(a.at, p.areas.filter((x) => x !== a).map((x) => x.at), PAGE_BOUNDS)) out.push(`${at(a.name || `영역 ${i + 1}`)}: 다른 영역과 겹치거나 격자를 벗어났습니다.`);
      a.items.forEach((m) => {
        if (!fits(m.at, a.items.filter((x) => x !== m).map((x) => x.at), boundsOf(a))) out.push(`${at(a.name)}: 모듈이 겹치거나 영역을 벗어났습니다.`);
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
  detail: [['listPage', '목록으로 버튼'], ['editPage', '수정 버튼']],
  form: [['listPage', '취소 버튼']],
  cards: [['morePage', '더 보기 버튼']],
};

export function itemErrors(m: ModuleItem, v: ModuleInput, p: SitePage): string[] {
  if (m.def === 'block') return m.block ? blockErrors(m.block) : ['내용이 없습니다 — 지우고 다시 놓으세요.'];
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
  if (out.length) return out;

  // 어느 항목인지 받을 곳
  const key = main && !CONTENT_MODULES.includes(m.def) && m.def !== 'cards' ? itemKeys(main)[0] : undefined;
  const from = idSource(p, m);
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
    else if (m.def === 'list' || m.def === 'cards') {
      if (!param) out.push(`"${to.title}" 주소에 항목 값([이름])이 없습니다 — 누른 항목을 열 수 없습니다.`);
    } else if (param && !key && !paramOf(p.url) && !resultField(main!, param)) out.push(`저장 응답에 ${param} 이(가) 없어 "${to.title}" (으)로 갈 수 없습니다 — 목록 페이지로 바꾸세요.`);
  }
  const target = main && (m.def === 'list' || m.def === 'cards') ? linkTarget(v, p, m) : null;
  if (target && !rowLink(main!, target.api, target.param)) out.push(`목록의 행에 넘길 ID(${target.param})가 없습니다.`);
  for (const [k, label] of PAGE_LINKS[m.def] ?? []) {
    const id = String(m.options[k] ?? '');
    const to = id ? page(id) : undefined;
    if (id && !to) out.push(`${label}: 갈 페이지를 다시 고르세요.`);
    else if (to && paramOf(to.url) && !paramOf(p.url) && !(k === 'editPage' && from)) out.push(`${label}: "${to.title}" 은(는) 주소 값이 필요한 페이지입니다.`);
  }
  return out;
}
