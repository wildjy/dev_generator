import { buildSpec } from '../../model/spec';
import { defaultApiSettings } from '../../model/defaults';
import type { FormInput } from '../../model/form.types';

/** 입력 검증 — 오류 메시지 (비면 통과) */
export function validateForm(input: FormInput): string[] {
  const errs: string[] = [];
  const api = input.api;
  if (!api) return ['① 가져올 API 를 고르고 "가져오기" 를 누르세요.'];
  if (input.kind === 'form' && api.purpose !== 'mutation') errs.push('입력 폼은 변경용(useMutation) API 로 만듭니다. 이 API 는 조회용이라 "검색 조건" 을 고르세요.');
  if (input.kind === 'search' && api.purpose !== 'query') errs.push('검색 조건 폼은 조회용(useQuery) API 로 만듭니다. 이 API 는 변경용이라 "입력 폼" 을 고르세요.');
  if (!/^[A-Za-z][A-Za-z0-9]*$/.test(input.name.trim())) errs.push('② 이름은 영문 · 숫자로 (예: CreateProduct).');
  const fields = input.fields.filter((f) => f.name.trim());
  // 검색 조건은 입력칸 없이도 된다 — 조건 없는 조회는 목록 화면(고르기)만 만든다
  if (!fields.length && input.kind === 'form') errs.push('③ 입력칸이 하나 이상 있어야 합니다.');
  const spec = buildSpec(api, defaultApiSettings(), 2);
  // 쿼리 파라미터와 본문 필드 이름이 같으면 입력칸 이름(= 요청 키)도 겹친다 — 쿼리 이름은 서버로 가는 키라 바꿀 수 없다 (경로와 겹치면 경로 쪽을 currentXxx 로 바꿔 만든다)
  if (spec.bodyClash) errs.push(`쿼리 파라미터와 본문 필드의 이름이 같아(${spec.bodyClash.join(', ')}) 폼으로 만들 수 없습니다 — 한 입력칸 이름이 두 값을 가리키게 됩니다.`);
  const seen = new Set<string>();
  for (const f of fields) {
    const k = f.name.trim();
    if (seen.has(k) && !spec.bodyClash?.includes(k)) errs.push(`③ 입력칸 이름 "${k}" 이(가) 두 번 있습니다.`);
    seen.add(k);
    if (k.split('.').length > 2) errs.push(`③ "${k}" — 중첩은 한 단계(부모.자식)까지입니다.`);
    if (!k.split('.').every((p) => /^[A-Za-z_$][\w$]*$/.test(p))) errs.push(`③ "${k}" — 이름은 영문 · 숫자 · _ 로 (점은 중첩).`);
  }
  if (spec.bodyMode === 'exampleWhole' && !spec.bodyClash) errs.push('요청 본문이 배열인 API 는 폼으로 만들 수 없습니다.');
  if (input.kind === 'form' && !spec.posArgs.length && spec.bodyMode === 'none' && !spec.bodyRows.length) errs.push('보낼 값(파라미터 · 본문)이 없는 API 는 입력 폼이 필요 없습니다.');
  return errs;
}
