import { analyzeScreen, bulkActions, conditionErrors, isPagingParam, pascalCase, sortDirOf, validateForm } from '@/entities/api';
import type { ComponentInput, ControlPlan } from '../model/types';

/** 입력 검증 — 비면 통과 */
export function validateComponent(input: ComponentInput): string[] {
  if (!input.api) return ['① 에서 1단계 API 를 가져오세요.'];
  const errs: string[] = [];
  const a = analyzeScreen(input.api);
  if (a.kind === 'none') errs.push(...a.why);
  if (!pascalCase(input.name)) errs.push(`② 컴포넌트 이름을 적어 주세요 (예: ${a.kind === 'form' ? 'CreateProductForm' : 'ProductList'}).`);
  // 입력 화면 · 검색 조건은 2단계 폼 입력이 바탕 — 2단계가 만들 수 없는 폼이면 화면도 못 만든다
  const needsForm = a.kind === 'form' || (a.kind === 'list' && input.withSearch);
  if (needsForm) {
    if (!input.form) errs.push('① 에서 다시 가져오세요 — 입력칸(2단계 폼 입력)이 없습니다.');
    else errs.push(...validateForm(input.form).map((e) => `2단계 입력칸: ${e.replace(/^[①②③] /, '')}`));
  }
  errs.push(...conditionErrors(input));
  if (a.kind === 'form' || a.kind === 'file') return errs;
  if (a.kind === 'list') {
    const check = (what: string, plan: ControlPlan | null | undefined, hints = a.tabParams) => {
      if (!plan) return;
      const row = hints?.find((h) => h.param.name === plan.param)?.param;
      if (!row) return errs.push(`② ${what} 파라미터 "${plan.param}" 이(가) 지금 API 에 없습니다 — 끄거나 다시 고르세요.`);
      const values = plan.options.map((o) => o.value.trim());
      if (values.length < 2 || values.some((x) => !x)) errs.push(`② ${what} 선택지를 두 개 이상, 값을 빠짐없이 적어 주세요 (${plan.param}).`);
      const labels = plan.options.map((o) => o.label.trim() || o.value.trim());
      const keys = plan.options.map((o) => `${o.value.trim()} ${what === '정렬' && sortDirOf(a, plan.param) ? (o.dir ?? '') : ''}`);
      if (new Set(keys).size < values.length || new Set(labels).size < labels.length) errs.push(`② ${what} 선택지에 같은 값이나 같은 화면 글자가 있습니다 (${plan.param}).`);
      if (what === '탭' && !row.required && labels.includes('전체')) errs.push('② 탭 "전체" 는 맨 앞에 저절로 붙습니다 — 그 줄을 지워 주세요.');
      if (row.type.startsWith('number') && values.some((x) => x && Number.isNaN(Number(x)))) errs.push(`② ${what} 파라미터 ${plan.param} 은(는) 숫자입니다 — 값을 숫자로 적어 주세요.`);
    };
    if (input.bulk && !bulkActions(input.api, [input.bulk]).length) errs.push(`② 일괄 처리 API ${input.bulk.fnName} 이(가) 이 목록과 맞지 않습니다 (행 ID 와 고를 값 하나만 받는 변경 API) — 끄거나 다시 고르세요.`);
    check('탭', input.tabs);
    check('정렬', input.sort, a.sortParams);
    // 검색 화면이 그리지 않는 필수 칸이 비어 있으면 검증에 걸려 검색이 안내 없이 막힌다
    if (input.withSearch && input.form) {
      const picked = [input.tabs?.param, input.sort?.param, sortDirOf(a, input.sort?.param)?.name, a.pageParam?.name, a.sizeParam?.name];
      for (const f of input.form.fields) {
        const n = f.name.trim();
        if (f.required && !f.defaultValue.trim() && (picked.includes(n) || isPagingParam(n))) errs.push(`2단계 입력칸 "${n}" 은(는) 필수인데 검색 화면에 보이지 않습니다 — "2단계에서 다듬기" 로 가서 기본값을 넣어 주세요.`);
      }
    }
  }
  if (a.kind !== 'none' && !input.columns.some((c) => c.show && a.fields.some((f) => f.key === c.key))) errs.push('③ 화면 설계표에서 보일 열을 하나 이상 켜 주세요.');
  const labels = input.columns.filter((c) => c.show).map((c) => c.label.trim() || c.key);
  const dup = labels.find((l, i) => labels.indexOf(l) !== i);
  if (dup) errs.push(`③ 라벨 "${dup}" 이 두 열에 있습니다 — 화면에서 구분되게 바꿔 주세요.`);
  return errs;
}
