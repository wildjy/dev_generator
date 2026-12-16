/**
 * 상태 · 폼 미리 보기 — 같은 레벨의 1단계 코드 + 상태 · 폼 코드를 브라우저에서 모듈로 불러와 화면 컴포넌트를 꺼낸다.
 * 요청은 API 테스트의 목 서버(응답 예시)로 가고, 서버 검증 오류 시나리오는 입력칸 오류 응답을 돌려준다.
 */
import * as HookformZod from '@hookform/resolvers/zod';
import * as RTK from '@reduxjs/toolkit';
import * as ReactQuery from '@tanstack/react-query';
import { QueryClient } from '@tanstack/react-query';
import ky from 'ky';
import * as React from 'react';
import type { ComponentType } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import * as RHF from 'react-hook-form';
import * as ReactRedux from 'react-redux';
import * as Zod from 'zod';
import * as Zustand from 'zustand';
import { type ApiSettings, buildSpec, defaultApiSettings } from '@/entities/api';
import { generateApi } from '@/features/api-codegen';
import { createEnv, makeLoader, moduleOf } from '@/features/api-test';
import type { FormInput, FormSettings } from '@/features/form-codegen';
import { STORAGE_KEY } from '@/shared/config/storage';
import { load } from '@/shared/lib/io';
import type { Level, OutputFile, Variants } from '@/shared/lib/generator';
import { createNavigation, type PreviewNavigation } from './navigation';

export type PreviewScenario = 'ok' | 'slow' | 'validation' | '500' | 'network';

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
  View: ComponentType<Record<string, string>>;
  /** 화면에 넘길 props — 조회 API 의 enabled 조건 인자(1단계 enabledBy)에 'test' (비우면 요청하지 않으므로) */
  props: Record<string, string>;
  name: string;
  client: QueryClient;
  /** Redux store (createSlice · Redux Toolkit + React Query 방식) */
  store?: RTK.EnhancedStore;
  nav: PreviewNavigation;
  exchanges: ReturnType<typeof createEnv>['exchanges'];
  /** 서버 검증 오류 시나리오가 오류를 붙이는 입력칸 */
  serverField?: string;
}

const esm = (m: object) => ({ __esModule: true, ...m });

export function buildFormPreview(o: FormPreviewOptions): FormPreviewRuntime {
  const api = o.input.api;
  if (!api) throw new Error('가져온 API 가 없습니다.');
  // 1단계 코드는 "API 연동" 의 프로젝트 설정(apiClient · prefix · 경로)으로 — 쌓은 그대로
  // 2단계 폼 코드는 아직 평면 구조 경로(../queries/…)로 가져온다 — 구조를 따르게 바꿀 때까지 1단계도 평면으로
  const apiSettings: ApiSettings = { ...load(STORAGE_KEY.apiQuery.settings, defaultApiSettings()), structure: 'flat' };
  const spec = buildSpec(api, apiSettings, o.level);
  const apiFiles = generateApi(api, apiSettings, o.level).files;
  const nav = createNavigation();
  const s = o.settings;
  const serverField = o.input.fields.find((f) => f.name.trim())?.name.trim();

  const env = createEnv({
    settings: apiSettings,
    all: [{ input: api, spec }],
    mode: 'mock',
    scenario: o.scenario === 'validation' ? 'ok' : o.scenario,
    baseUrl: '',
    headers: {},
    onChange: o.onChange,
    override:
      o.scenario === 'validation'
        ? () =>
            new Response(JSON.stringify({ [s.serverErrorsKey]: [{ [s.serverFieldKey]: serverField, [s.serverMessageKey]: '이미 등록된 값입니다. (서버 검증 — 미리 보기 예시)' }] }), {
              status: 400,
              statusText: 'Bad Request',
              headers: { 'content-type': 'application/json; charset=utf-8' },
            })
        : undefined,
  });

  const loader = makeLoader(
    [...apiFiles, ...o.files],
    apiSettings,
    {
      ky: esm({ default: ky, ...ky }),
      '@tanstack/react-query': esm(ReactQuery),
      react: esm({ default: React, ...React }),
      'react/jsx-runtime': jsxRuntime,
      zod: esm(Zod),
      'react-hook-form': esm(RHF),
      '@hookform/resolvers/zod': esm(HookformZod),
      '@reduxjs/toolkit': esm(RTK),
      'react-redux': esm(ReactRedux),
      zustand: esm(Zustand),
      'next/navigation': nav.module,
      [moduleOf(apiSettings.apiClientImport)]: env.clientModule,
    },
    { fetch: env.tracedFetch as typeof fetch, console, alert: (m?: unknown) => o.onAlert(String(m)) },
  );

  const viewFile = o.files.find((f) => f.path.startsWith('ui/') && f.path.endsWith('View.tsx'));
  if (!viewFile) throw new Error('생성 코드에서 화면(ui/…View.tsx)을 찾지 못했습니다.');
  const name = viewFile.path.split('/').pop()!.replace(/\.tsx$/, '');
  const View = loader.load(viewFile.path)[name] as ComponentType<Record<string, string>> | undefined;
  if (typeof View !== 'function') throw new Error(`${viewFile.path} 에 ${name} 이(가) 없습니다.`);

  // Redux 방식은 store 를 만들어 Provider 로 감싼다 (createSlice 는 생성된 app/store.ts 의 makeStore)
  let store: RTK.EnhancedStore | undefined;
  const st = o.level >= 2 ? o.variants.store : undefined;
  if (st === 'slice') {
    const makeStore = loader.load('app/store.ts').makeStore as () => RTK.EnhancedStore;
    store = makeStore();
  } else if (st === 'rtkQuery') {
    const sliceFile = o.files.find((f) => f.path.endsWith('.slice.ts'));
    const mod = sliceFile ? loader.load(sliceFile.path) : {};
    const slice = Object.values(mod).find((v): v is RTK.Slice => !!v && typeof v === 'object' && 'reducerPath' in v && 'reducer' in v);
    if (!slice) throw new Error('화면 상태 슬라이스를 찾지 못했습니다.');
    store = RTK.configureStore({ reducer: { [slice.reducerPath]: slice.reducer } });
  }

  const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false }, mutations: { retry: false } } });
  const props: Record<string, string> = o.input.kind === 'search' && spec.enabledBy ? { [spec.enabledBy]: 'test' } : {};
  return { View, props, name, client, store, nav, exchanges: env.exchanges, serverField };
}
