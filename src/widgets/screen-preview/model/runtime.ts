/**
 * 화면 미리 보기 실행 준비 (공통) — 같은 레벨의 1단계 코드 + 2 · 3단계 생성 코드를 브라우저에서 모듈로 불러온다.
 * 요청은 API 테스트의 목 서버(응답 예시)로 간다. 상태 · 폼 미리 보기와 UI 컴포넌트 미리 보기가 같이 쓴다.
 */
import { createPhoneMock, type PhoneCodePlan, type TestSms } from './phoneMock';
import * as HookformZod from '@hookform/resolvers/zod';
import * as RTK from '@reduxjs/toolkit';
import * as keyFactory from '@lukemorales/query-key-factory';
import * as ReactQuery from '@tanstack/react-query';
import { QueryClient } from '@tanstack/react-query';
import ky from 'ky';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import * as RHF from 'react-hook-form';
import * as ReactRedux from 'react-redux';
import * as SwiperReact from 'swiper/react';
import * as Zod from 'zod';
import * as Zustand from 'zustand';
import { type ApiInput, type ApiSettings, buildSpec, loadApiSettings } from '@/entities/api';
import { generateApi, generateApiStack } from '@/features/api-codegen';
import { createEnv, createRowEdits, mergeRowEdits, type RowEditPlan, describeRules, filterRules, type GrowPlan, type ListMock, makeLoader, moduleOf, sharedUiExternals } from '@/features/api-test';
import type { Level, OutputFile } from '@/shared/lib/generator';
import { dynamicModule } from './nextDynamic';
import { createNavigation, type NavigationOptions, type PreviewNavigation } from './navigation';

/** 목 서버 시나리오 — 미리 보기 공통 (서버 검증 오류는 상태 · 폼 입력 폼만) */
export type PreviewScenario = 'ok' | 'slow' | 'validation' | 'bulkFail' | '500' | 'network' | `status${number}`;

export interface RuntimeOptions {
  /** 1단계 API (목 서버 경로 · 1단계 코드) — 첫째가 화면의 API */
  apis: ApiInput[];
  level: Level;
  /** 2 · 3단계 생성 코드 */
  files: OutputFile[];
  scenario: PreviewScenario;
  /** 요청을 가로채 다른 응답 (서버 검증 오류 등) */
  override?: (req: Request) => Response | null;
  /** 휴대폰 인증 — 목 서버가 번호를 만들고 맞는지 가린다 */
  phoneCodes?: PhoneCodePlan[];
  /** 목 서버 요청 검사 오류 본문의 키 (상태 · 폼 설정의 서버 오류 키) */
  errorKeys?: { errors: string; field: string; message: string };
  /** 2단계 화면 상태 방식 — createSlice · Redux Toolkit + React Query 면 Redux store 를 만든다 (L2+) */
  store?: string;
  /** 목 서버의 목록 흉내 — 정렬 · 페이지 나누기, more 면 이어지는 페이지 (UI 컴포넌트 목록 화면) */
  list?: { pageStart: number; pageSize?: number; more: boolean; grow?: GrowPlan };
  /** 목록이 여러 개인 사이트 — API(apis 의 순서)마다 */
  lists?: (Omit<ListMock, 'only'> & { api: number })[];
  /** 일괄 처리 · 삭제 버튼 — 성공한 삭제 · 변경을 목록에 반영 */
  rowEdits?: (Omit<RowEditPlan, 'spec'> & { api: ApiInput })[];
  /** 화면이 임시로 채운 조건 (사용자가 넣은 값이 아님) — 목 서버가 거르지 않는다 */
  autoValues?: string[];
  /** 주소 — 페이지 조립은 여러 페이지를 오간다 */
  navigation?: NavigationOptions;
  /** sharedUI 부품 경로 (생성 코드의 import) */
  sharedUiPath?: string;
  onChange: () => void;
  onAlert: (m: string) => void;
}

export interface Runtime {
  /** 목 서버가 가장 최근에 보낸 인증 문자 */
  sms: () => TestSms | null;
  /** 생성 파일을 모듈로 불러온다 */
  load: (path: string) => Record<string, unknown>;
  client: QueryClient;
  /** Redux store (createSlice · Redux Toolkit + React Query 방식) */
  reduxStore?: RTK.EnhancedStore;
  nav: PreviewNavigation;
  exchanges: ReturnType<typeof createEnv>['exchanges'];
  apiSettings: ApiSettings;
  /** 목 서버가 조회 조건을 어떤 필드로 거르는지 (화면 안내) */
  filters: ReturnType<typeof describeRules>;
}

const esm = (m: object) => ({ __esModule: true, ...m });

export function buildRuntime(o: RuntimeOptions): Runtime {
  // 1단계 코드는 "API 연동" 의 프로젝트 설정(apiClient · prefix · 폴더 구조)으로 — 쌓은 그대로.
  // 2 · 3단계 코드(o.files)도 같은 폴더 구조로 만들어져 있다 (생성기가 같은 설정을 읽음)
  const apiSettings: ApiSettings = loadApiSettings();
  const apiFiles = !o.apis.length ? [] : o.apis.length === 1 ? generateApi(o.apis[0], apiSettings, o.level).files : generateApiStack(o.apis, apiSettings, o.level).files;
  const nav = createNavigation(o.navigation);
  const auto = new Set(o.autoValues ?? []);
  const filters = describeRules(!o.apis.length ? [] : filterRules(o.apis[0], buildSpec(o.apis[0], apiSettings, o.level)).filter((r) => !auto.has(r.name)));
  const specOf = (api: ApiInput) => buildSpec(api, apiSettings, o.level);
  const phone = createPhoneMock((o.phoneCodes ?? []).map((p) => ({ ...p, sendSpec: specOf(p.send), checkSpec: specOf(p.check) })));
  const edits = [...(o.rowEdits ?? []).map((x) => createRowEdits({ ...x, spec: specOf(x.api) })), ...(o.phoneCodes?.length ? [{ record: phone.record, apply: (_: unknown, body: string) => body }] : [])];
  const env = createEnv({
    settings: apiSettings,
    all: o.apis.map((input) => ({ input, spec: buildSpec(input, apiSettings, o.level) })),
    mode: 'mock',
    scenario: o.scenario === 'validation' || o.scenario === 'bulkFail' || o.scenario.startsWith('status') ? 'ok' : (o.scenario as 'slow' | '500' | 'network'),
    baseUrl: '',
    headers: {},
    onChange: o.onChange,
    // 서버 오류 · 연결 실패를 볼 때는 그 응답이 먼저다
    override: (req, body) => o.override?.(req) ?? (o.scenario === 'ok' || o.scenario === 'slow' ? phone.check(req.method, new URL(req.url), body) : null),
    serverMessage: o.scenario.startsWith('status'),
    errorKeys: o.errorKeys,
    // 목록 흉내는 화면의 API(첫째)에만 — 함께 부르는 상세의 하위 목록을 늘리거나 자르지 않게
    listMock: o.lists ? o.lists.map(({ api, ...x }) => ({ ...x, only: o.apis[api] })) : o.list && { ...o.list, only: o.apis[0] },
    pagedMock: o.list?.more,
    rowEdits: edits.length ? mergeRowEdits(edits) : undefined,
    searchMock: { ignore: [...auto] },
  });
  const loader = makeLoader(
    [...apiFiles, ...o.files],
    apiSettings,
    {
      ky: esm({ default: ky, ...ky }),
      '@tanstack/react-query': esm(ReactQuery),
      '@lukemorales/query-key-factory': esm(keyFactory),
      react: esm({ default: React, ...React }),
      'react/jsx-runtime': jsxRuntime,
      zod: esm(Zod),
      'react-hook-form': esm(RHF),
      '@hookform/resolvers/zod': esm(HookformZod),
      '@reduxjs/toolkit': esm(RTK),
      'react-redux': esm(ReactRedux),
      zustand: esm(Zustand),
      'next/navigation': nav.module,
      'next/link': nav.linkModule,
      'next/dynamic': dynamicModule,
      'swiper/react': esm(SwiperReact),
      ...sharedUiExternals(o.sharedUiPath),
      [moduleOf(apiSettings.apiClientImport)]: env.clientModule,
    },
    { fetch: env.tracedFetch as typeof fetch, console, alert: (m?: unknown) => o.onAlert(String(m)) },
  );

  // Redux 방식은 store 를 만들어 Provider 로 감싼다 (createSlice 는 생성된 app/store.ts 의 makeStore — 구조마다 경로가 다름)
  let reduxStore: RTK.EnhancedStore | undefined;
  const st = o.level >= 2 ? o.store : undefined;
  if (st === 'slice') {
    const appStore = o.files.find((f) => /(^|\/)app\/store\.ts$/.test(f.path));
    if (!appStore) throw new Error('생성 코드에서 app/store.ts 를 찾지 못했습니다.');
    const makeStore = loader.load(appStore.path).makeStore as () => RTK.EnhancedStore;
    reduxStore = makeStore();
  } else if (st === 'rtkQuery') {
    const sliceFile = o.files.find((f) => f.path.endsWith('.slice.ts'));
    const mod = sliceFile ? loader.load(sliceFile.path) : {};
    const slice = Object.values(mod).find((v): v is RTK.Slice => !!v && typeof v === 'object' && 'reducerPath' in v && 'reducer' in v);
    if (!slice) throw new Error('화면 상태 슬라이스를 찾지 못했습니다.');
    reduxStore = RTK.configureStore({ reducer: { [slice.reducerPath]: slice.reducer } });
  }

  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 50, refetchOnWindowFocus: false }, mutations: { retry: false } } });
  return { load: (p) => loader.load(p) as Record<string, unknown>, client, reduxStore, nav, sms: phone.last, exchanges: env.exchanges, apiSettings, filters };
}
