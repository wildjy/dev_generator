/**
 * 상태 · 폼 미리 보기 — 같은 레벨의 1단계 코드 + 상태 · 폼 코드를 브라우저에서 모듈로 불러와 화면 컴포넌트를 꺼낸다.
 * 요청은 API 테스트의 목 서버(응답 예시)로 가고, 서버 검증 오류 시나리오는 입력칸 오류 응답을 돌려준다.
 */
import type * as RTK from '@reduxjs/toolkit';
import type { QueryClient } from '@tanstack/react-query';
import type { ComponentType } from 'react';
import { buildSpec, enabledSample, isDirectForm, isPropField, loadApiSettings, propSamples } from '@/entities/api';
import type { FormInput, FormSettings } from '@/features/form-codegen';
import type { Level, OutputFile, Variants } from '@/shared/lib/generator';
import type { PreviewNavigation } from './navigation';
import { buildRuntime, type PreviewScenario, type Runtime } from './runtime';

export type { PreviewScenario };

export const PREVIEW_SCENARIOS: { value: PreviewScenario; label: string; kinds: FormInput['kind'][] }[] = [
  { value: 'ok', label: '정상', kinds: ['form', 'search'] },
  { value: 'slow', label: '느린 응답 (1.5초)', kinds: ['form', 'search'] },
  { value: 'validation', label: '서버 검증 오류 (400)', kinds: ['form'] },
  { value: '500', label: '500', kinds: ['form', 'search'] },
  { value: 'network', label: '네트워크 오류', kinds: ['form', 'search'] },
];

export interface FormPreviewOptions {
  input: FormInput;
  settings: FormSettings;
  level: Level;
  variants: Variants;
  files: OutputFile[];
  scenario: PreviewScenario;
  onChange: () => void;
  onAlert: (m: string) => void;
}

export interface FormPreviewRuntime {
  View: ComponentType<Record<string, unknown>>;
  /** 화면에 넘길 props — 입력 폼의 경로 값, 조회 API 의 enabled 조건 인자(1단계 enabledBy)에 'test' (비우면 요청하지 않으므로) */
  props: Record<string, unknown>;
  name: string;
  client: QueryClient;
  /** Redux store (createSlice · Redux Toolkit + React Query 방식) */
  store?: RTK.EnhancedStore;
  nav: PreviewNavigation;
  exchanges: Runtime['exchanges'];
  filters: Runtime['filters'];
  /** 서버 검증 오류 시나리오가 오류를 붙이는 입력칸 */
  serverField?: string;
}

/** 서버 검증 오류 응답 (400) — 첫 입력칸에 오류 하나 (상태 · 폼 · UI 컴포넌트 입력 화면 미리 보기) */
export function validationOverride(s: FormSettings, field: string | undefined) {
  // 저장 요청만 — 수정 화면이 지금 값을 읽는 조회는 그대로 둔다
  return (req: Request) =>
    req.method === 'GET' ? null : new Response(JSON.stringify({ [s.serverErrorsKey]: [{ [s.serverFieldKey]: field, [s.serverMessageKey]: '이미 등록된 값입니다. (서버 검증 — 미리 보기 예시)' }] }), {
      status: 400,
      statusText: 'Bad Request',
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
}

export function buildFormPreview(o: FormPreviewOptions): FormPreviewRuntime {
  const api = o.input.api;
  if (!api) throw new Error('가져온 API 가 없습니다.');
  const serverField = o.input.fields.find((f) => f.name.trim() && !isPropField(o.input, f))?.name.trim();
  // enabled 조건은 임시 값('test')이라 검색 조건으로 거르지 않는다
  const spec = buildSpec(api, loadApiSettings(), o.level);
  const gate = o.input.kind === 'search' ? spec.enabledBy : undefined;
  const rt = buildRuntime({
    apis: [api],
    autoValues: gate ? [gate] : [],
    level: o.level,
    files: o.files,
    scenario: o.scenario,
    override: o.scenario === 'validation' ? validationOverride(o.settings, serverField) : undefined,
    sharedUiPath: o.settings.sharedUiPath,
    errorKeys: { errors: o.settings.serverErrorsKey, field: o.settings.serverFieldKey, message: o.settings.serverMessageKey },
    store: isDirectForm(o.input) ? undefined : o.variants.store,
    onChange: o.onChange,
    onAlert: o.onAlert,
  });
  const viewFile = o.files.find((f) => f.path.endsWith('View.tsx'));
  if (!viewFile) throw new Error('생성 코드에서 화면(…View.tsx)을 찾지 못했습니다.');
  const name = viewFile.path.split('/').pop()!.replace(/\.tsx$/, '');
  const View = rt.load(viewFile.path)[name] as ComponentType<Record<string, unknown>> | undefined;
  if (typeof View !== 'function') throw new Error(`${viewFile.path} 에 ${name} 이(가) 없습니다.`);
  const props: Record<string, unknown> = { ...propSamples(o.input), ...(gate ? { [gate]: enabledSample(spec) } : {}) };
  return { View, props, name, client: rt.client, store: rt.reduxStore, nav: rt.nav, exchanges: rt.exchanges, filters: rt.filters, serverField };
}
