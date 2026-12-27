/** 어떤 화면을 어느 자리에 놓을 수 있는지 · 화면끼리 이어지는지 (입력 화면 · 검증 · 생성이 같이 쓴다) */
import { analyzeScreen, type ComponentInput, isDirectForm, propInfos, screenCall } from '@/entities/api';
import type { PageInput, Slot } from '../model/types';

/** 상세 주소에 넣을 값 — 경로 파라미터 하나 */
export const detailParam = (screen: ComponentInput) => screenCall(screen, 3).spec.pathParams[0];

/** 그 자리에 놓을 수 없는 이유 — 놓을 수 있으면 null */
export function slotReason(slot: Slot, screen: ComponentInput): string | null {
  const api = screen.api;
  if (!api) return '3단계 화면이 없습니다.';
  const kind = analyzeScreen(api).kind;
  if (slot === 'form') {
    if (kind !== 'form') return '변경 API 의 입력 화면이 아닙니다.';
    if (!screen.form) return '입력칸이 없습니다 — 3단계에서 다시 가져오세요.';
    const ids = propInfos(screen.form).map((i) => i.key);
    if (ids.length) return `어느 항목인지(${ids.join(' · ')})가 필요한 화면이라 등록 페이지에 놓을 수 없습니다 (수정 · 삭제 페이지는 아직 만들지 않음).`;
    if (!screen.openForm && !isDirectForm(screen.form)) return '3단계 ② 의 "처음부터 열기" 가 꺼져 있습니다 — 켜고 다시 출력한 뒤 고르세요 (저장한 뒤 이동하려면 onSuccess 가 필요).';
    return null;
  }
  if (kind !== 'detail' && !(slot === 'main' && kind === 'list')) return slot === 'main' ? '목록 · 요약 화면이 아닙니다.' : '상세 화면이 아닙니다.';
  const { spec, rows, search } = screenCall(screen, 3);
  if (spec.enabledBy) return `조회 조건 ${spec.enabledBy} 을(를) 페이지가 알 수 없습니다 — 로그인 상태에서 꺼내는 코드는 프로젝트마다 달라 직접 넘겨야 합니다.`;
  // 상세는 경로 값 하나를 주소에서 받는다. 첫 화면은 주소에서 받을 값이 없다
  const taken = slot === 'detail' ? spec.pathParams[0]?.name : undefined;
  if (slot === 'detail') {
    if (!spec.pathParams.length) return '경로 값이 없는 상세입니다 — 첫 화면에 놓으세요.';
    if (spec.pathParams.length > 1) return `경로 값이 여러 개(${spec.pathParams.map((p) => p.name).join(' · ')})라 주소 하나로 만들 수 없습니다.`;
    if (!['string', 'number'].includes(spec.pathParams[0].type)) return `경로 값 ${taken} 이(가) 글자 · 숫자가 아닙니다.`;
  }
  const must = rows.filter((r) => r.required && r.name !== taken).map((r) => r.name);
  const inPath = spec.pathParams.filter((p) => p.name !== taken).map((p) => p.name);
  // 필수 검색 조건은 검색 화면이 받는다 (검색한 뒤 목록). 경로 값은 검색으로 받지 않는다
  if (inPath.length) return `경로 값 ${inPath.join(' · ')} 이(가) 필요한 화면입니다 — 첫 화면은 주소에서 받을 값이 없습니다.`;
  if (must.length && !search) return `꼭 넣어야 하는 조건(${must.join(' · ')})이 있습니다${kind === 'list' ? ' — 3단계 ② 의 "목록 위에 검색 조건" 을 켜세요' : ''}.`;
  return null;
}

/** 목록의 행을 누르면 고른 상세로 가는지 — 안 되면 이유 */
export function linkState(v: PageInput): { on: boolean; why?: string } {
  if (!v.main?.api || !v.detail?.api) return { on: false };
  const { select, a } = screenCall(v.main, 3);
  if (a.kind !== 'list') return { on: false, why: '첫 화면이 목록이 아니라 누를 행이 없습니다.' };
  if (!select) return { on: false, why: v.main.detail && !v.main.linkDetail ? '3단계 목록의 "행을 누르면 상세로" 가 꺼져 있습니다.' : '목록이 넘기는 값(onSelect)이 없습니다 — 1단계에 상세 API 를 함께 쌓고 3단계에서 목록을 다시 가져오세요.' };
  if (v.main.detail!.fnName !== v.detail.api.fnName) return { on: false, why: `목록의 행은 ${v.main.detail!.fnName} 로 이어지는데 상세는 ${v.detail.api.fnName} 입니다.` };
  return { on: true };
}
