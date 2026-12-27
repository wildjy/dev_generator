import { useState } from 'react';
import { type ApiInput, CONTROL_OPTIONS, FLAVORS, type FormInput, isDirectForm, isEditApi, isPropField, linkedSource, STORES } from '@/entities/api';
import { Field, Notice, SelectBox, Toggle, ToolButton } from '@/shared/ui';
import type { ComponentInput } from '../model/types';
import { FormStepLink } from './FormStepLink';

/**
 * 입력 · 검색 화면의 입력칸 — 2단계 상태 · 폼 입력을 그대로 쓴다 (여기서는 고치지 않는다, 중복 편집기를 두지 않음).
 * 2단계 출력 방식(폼 방식 · 화면 상태)은 같은 값으로 맞춰야 2단계 훅을 가져올 수 있다.
 */
export function FormSource({
  value: v,
  stack,
  set,
  saved,
  canSearch,
  listName,
  onReload,
}: {
  value: ComponentInput;
  /** 1단계에 쌓인 API — 수정 화면의 지금 값을 줄 상세 조회를 찾는다 */
  stack: ApiInput[];
  set: <K extends keyof ComponentInput>(k: K, val: ComponentInput[K]) => void;
  /** 입력칸이 2단계에 저장된 입력에서 왔는지 */
  saved: boolean;
  /** 목록 화면 — 검색 조건으로 쓸 입력칸이 있는지 (null = 입력 화면) */
  canSearch: boolean | null;
  listName: string;
  /** 2단계 입력을 다시 읽는다 — 이 API 의 저장 입력이 있었는지 돌려준다 */
  onReload: () => boolean;
}) {
  /** 다시 읽기 결과 안내 (null = 아직 안 누름) */
  const [reloaded, setReloaded] = useState<boolean | null>(null);
  const form: FormInput | null = v.form;
  const isList = canSearch !== null;
  const on = !isList || v.withSearch;
  /** 수정 API — 지금 값을 채울 상세 조회 (고른 것, 없으면 쌓인 것 중 이어지는 것) */
  const source = v.source ?? (v.api ? linkedSource(v.api, stack) : null);
  const fields = (form?.fields ?? []).filter((f) => f.name.trim());
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-grayBlue-100 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {isList ? (
          <label className="flex items-center gap-2 text-sm">
            <Toggle size="sm" checked={v.withSearch && !!canSearch} disabled={!canSearch} onChange={(e) => set('withSearch', e.target.checked)} aria-label="목록 위에 검색 조건" />
            목록 위에 검색 조건 <span className="font-mono text-2xs text-gray-500">{listName}WithSearch</span>
          </label>
        ) : (
          <span className="text-sm font-semi">입력칸 (2단계 상태 · 폼)</span>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton mode="tertiary" onClick={() => setReloaded(onReload())}>
            2단계 입력 다시 읽기
          </ToolButton>
          <FormStepLink api={v.api} label="2단계에서 다듬기" />
        </div>
      </div>
      {reloaded !== null && (
        <span role="status" className={reloaded ? 'text-2xs text-blue-800' : 'text-2xs text-[#8a5a00]'}>
          {reloaded ? '2단계 입력을 다시 읽었습니다.' : '2단계에 이 API 의 입력이 없어 처음 분석대로 채웠습니다 — "2단계에서 다듬기" 로 가서 이 API 를 가져오면 생깁니다.'}
        </span>
      )}
      {isList && !canSearch && <span className="text-2xs text-gray-500">이 조회 API 는 페이지 · 크기 · 탭 · 정렬 말고 받을 조건이 없어 검색 조건을 만들지 않습니다.</span>}
      {on && form && (
        <>
          <Notice
            tone={saved ? 'info' : 'warn'}
            items={[
              saved ? '2단계 상태 · 폼에 저장된 이 API 의 입력(라벨 · 입력칸 종류 · 규칙)을 씁니다.' : '2단계 상태 · 폼에 저장된 이 API 의 입력이 없습니다 (예시이거나 2단계에서 아직 가져오지 않음). 가져올 훅 · 모델은 2단계에서 같은 API 를 가져와 출력하면 생깁니다.',
              '화면은 2단계 폼 훅 · 화면 상태 훅을 가져와 씁니다. 2단계도 같은 레벨 · 아래 출력 방식으로 만드세요.',
            ]}
          />
          <div className="flex flex-wrap gap-1.5">
            {fields.length === 0 && <span className="text-2xs text-gray-500">입력칸 없음</span>}
            {fields.map((f) => (
              <span key={f.id} className="rounded border border-grayBlue-100 bg-grayBlue-50/40 px-2 py-0.5 text-2xs">
                {f.label || f.name}
                {f.required && ' *'} <span className="text-gray-500">· {isPropField(form, f) ? '화면 props' : (CONTROL_OPTIONS.find((o) => o.value === f.control)?.label ?? f.control)}</span>
              </span>
            ))}
          </div>
          {!isList && v.api && isEditApi(v.api) && (
            <div className="flex flex-col gap-1">
              <label className="flex items-center gap-2 text-sm">
                <Toggle size="sm" checked={!!v.source} disabled={!source} onChange={(e) => set('source', e.target.checked ? source : null)} aria-label="지금 값을 채워서 열기" />
                지금 값을 채워서 열기 {source && <span className="break-all font-mono text-2xs text-gray-500">{source.fnName}</span>}
              </label>
              {!source && <span className="text-2xs text-gray-500">같은 주소의 상세 조회(GET) API 를 1단계에 함께 쌓으면 켤 수 있습니다. 지금은 빈 입력으로 시작합니다.</span>}
            </div>
          )}
          {!isList && !v.source && !isDirectForm(form) && (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <Toggle size="sm" checked={!!v.openForm} onChange={(e) => set('openForm', e.target.checked)} aria-label="처음부터 열기" />
              처음부터 열기
              <span className="text-2xs text-gray-500">{v.openForm ? '바로 폼을 보이고, 저장한 뒤 할 일은 onSuccess 로 받습니다 (4단계 등록 페이지).' : '"입력 열기" 버튼을 눌러 엽니다. 4단계 등록 페이지에 놓으려면 켜세요.'}</span>
            </label>
          )}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label="폼 방식 (2단계와 같게)">
              <SelectBox name="component-flavor" value={v.flavor} options={FLAVORS} onChange={(x) => set('flavor', x)} />
            </Field>
            <Field label="화면 상태 (2단계와 같게, L2 부터)">
              <SelectBox name="component-store" value={v.store} options={STORES} onChange={(x) => set('store', x)} />
            </Field>
          </div>
        </>
      )}
    </div>
  );
}
