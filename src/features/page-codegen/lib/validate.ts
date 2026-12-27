import { blockErrors, blockInfo, blocksOf } from '../model/blocks';
import type { PageInput } from '../model/types';
import { PAGE_SLOTS, SLOTS } from '../model/types';
import { makePages } from './generate';
import { linkState, pairReason, slotReason } from './plan';

const LABEL = { main: '첫 화면', detail: '상세', form: '등록', edit: '수정', remove: '삭제' } as const;

/** 입력 검증 — 비면 통과 */
export function validatePage(v: PageInput): string[] {
  if (!SLOTS.some((s) => v[s]?.api)) return ['① 에서 첫 화면(목록)을 고르세요. 상세 · 등록만 있어도 됩니다.'];
  const errs = SLOTS.flatMap((s) => {
    const why = v[s] ? (slotReason(s, v[s]) ?? pairReason(s, v)) : null;
    return why ? [`① ${LABEL[s]}: ${why}`] : [];
  });
  // 상세가 끊겼으면 수정 · 삭제의 "다른 항목" 보다 먼저 보인다
  const why = linkState(v).why;
  if (why && v.main && v.detail && !slotReason('main', v.main) && !slotReason('detail', v.detail)) errs.unshift(`① 목록 → 상세를 이을 수 없습니다: ${why}`);
  if (!/^\/([\w-]+(\/[\w-]+)*)?$/.test(v.base.trim())) errs.push('② 주소는 / 로 시작하고 영문 · 숫자 · - · _ 만 적어 주세요 (예: /products · /admin/orders).');
  for (const s of PAGE_SLOTS) if (v[s] && !v.titles[s]?.trim()) errs.push(`② ${LABEL[s]} 페이지 제목을 적어 주세요.`);
  for (const s of PAGE_SLOTS) {
    if (!v[s]) continue;
    for (const b of blocksOf(v, s)) errs.push(...blockErrors(b).map((e) => `⑤ ${LABEL[s]} · ${blockInfo(b.kind).label}: ${e}`));
    if (v.tips?.[s] && !v.tips[s].text.trim()) errs.push(`⑤ ${LABEL[s]} · 제목 옆 툴팁: 설명을 적어 주세요.`);
  }
  if (errs.length) return errs;
  const names = makePages(v).map((p) => p.page);
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  if (dup) errs.push(`① 두 화면의 이름이 같아 페이지 이름(${dup})이 겹칩니다 — 3단계에서 컴포넌트 이름을 바꿔 주세요.`);
  return errs;
}
