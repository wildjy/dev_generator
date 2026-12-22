/**
 * 실사용 화면 미리보기 — 생성 코드 + 실사용 화면 코드를 진짜 React Query 로 렌더할 준비.
 * runTest 는 훅 옵션만 가로채 실행하지만, 여기서는 컴포넌트를 그대로 그려 로딩 · 오류 · 더 보기 · 저장 흐름을 눈으로 본다.
 *   - 목 서버 시나리오는 이 API 요청에만 적용, 함께 그리는 조회 화면(무효화 · 캐시 갱신 대상)은 정상 응답
 *   - 지연(delayMs)을 주면 로딩 · 처리 중 · 낙관적 업데이트 · 되돌림을 천천히 볼 수 있다
 */
import * as ReactQuery from '@tanstack/react-query';
import { QueryClient } from '@tanstack/react-query';
import ky from 'ky';
import * as React from 'react';
import type { ComponentType } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import type { ApiInput, ApiSettings, Spec } from '@/entities/api';
import type { OutputFile } from '@/shared/lib/generator';
import * as SharedBadge from '@/shared/ui/sharedUI/Badge';
import * as SharedButton from '@/shared/ui/sharedUI/Button';
import * as SharedTextInput from '@/shared/ui/sharedUI/Input/TextInput';
import * as SharedLoading from '@/shared/ui/sharedUI/Loading';
import * as SharedNoData from '@/shared/ui/sharedUI/NoData';
import * as SharedPagination from '@/shared/ui/sharedUI/Pagination/Pagination';
import { defaultValue, entryName, mutationVars, paramsObj, queryHookArgs } from '../lib/args';
import { makeLoader, moduleOf } from '../lib/loader';
import { SHARED_UI_PARTS, type UsageFlavor, usageViews } from '../lib/usage';
import { PAGES } from '../lib/paged';
import { createEnv } from './env';
import type { Exchange, Scenario } from './types';

const SHARED_MODULES: Record<string, unknown> = {
  Badge: SharedBadge,
  Button: SharedButton,
  'Input/TextInput': SharedTextInput,
  Loading: SharedLoading,
  NoData: SharedNoData,
  'Pagination/Pagination': SharedPagination,
};

export interface PreviewOptions {
  files: OutputFile[];
  /** 쌓기 결과의 명세 (타입 이름 충돌로 바뀐 이름 포함) — inputs 와 같은 순서 */
  specs: Spec[];
  settings: ApiSettings;
  level: number;
  spec: Spec;
  all: { input: ApiInput; spec: Spec }[];
  values: Record<string, unknown>;
  mode: 'mock' | 'real';
  scenario: Scenario;
  baseUrl: string;
  headers: Record<string, string>;
  flavor: UsageFlavor;
  delayMs: number;
  /** 요청 기록 · 알림이 바뀔 때 */
  onChange: () => void;
}

export interface PreviewView {
  role: 'main' | 'target';
  title: string;
  /** 화면 코드 (L1 은 생성 코드의 예시 컴포넌트 파일) */
  file?: OutputFile;
  name: string;
  /** 이 화면이 쓰는 생성 훅 */
  hook: string;
  /** 화면 위에 붙일 설명 (무한 스크롤의 목 서버 페이지 흉내 등) */
  notes: string[];
  Component: ComponentType<Record<string, unknown>>;
  props: Record<string, unknown>;
}

export interface Preview {
  views: PreviewView[];
  client: QueryClient;
  exchanges: Exchange[];
  /** L1 예시의 alert 등 */
  alerts: string[];
}

const sameApi = (a: Spec, b: Spec) => a.fnName === b.fnName && a.domain === b.domain;

/** 다른 API 를 그릴 때 쓸 값: 이름이 같은 값은 이번 요청 값, 없으면 기본 예시값 */
function valuesFor(t: { input: ApiInput; spec: Spec }, v: Record<string, unknown>) {
  const tv: Record<string, unknown> = {};
  for (const r of [...t.spec.pathParams, ...t.spec.queryParams, ...t.spec.bodyRows]) tv[r.name] = v[r.name] ?? (r.required ? defaultValue(r.type) : undefined);
  if (t.spec.enabledBy) tv[t.spec.enabledBy] = v[t.spec.enabledBy] ?? 'test';
  if (t.spec.bodyMode === 'exampleFields' || t.spec.bodyMode === 'exampleWhole')
    tv.body = (() => {
      try {
        return JSON.parse(t.input.bodyExample);
      } catch {
        return {};
      }
    })();
  return tv;
}

/** 실사용 화면 컴포넌트에 넘길 props (생성 코드의 훅 인자 규칙 그대로) */
function propsFor(s: Spec, level: number, kind: 'query' | 'infinite' | 'mutation', v: Record<string, unknown>): Record<string, unknown> {
  if (level === 1) return s.isMutation ? { variables: mutationVars(s, 1, v) } : (queryHookArgs(s, 1, v)[0] as Record<string, unknown>);
  if (kind === 'mutation') {
    const initial = mutationVars(s, level, v);
    return initial === undefined ? {} : { initial };
  }
  const extra = s.enabledBy ? { [s.enabledBy]: v[s.enabledBy] } : {};
  if (kind === 'infinite') {
    const page = s.infinite!.param.name;
    if (level >= 4) {
      const p = { ...(paramsObj(s, v) as Record<string, unknown>) };
      delete p[page];
      return { ...(s.pathParams.length + s.queryParams.length > 1 ? { params: p } : {}), ...extra };
    }
    const out: Record<string, unknown> = { ...extra };
    for (const r of [...s.pathParams, ...s.queryParams]) if (r.name !== page) out[r.name] = v[r.name];
    return out;
  }
  if (level >= 4) return { ...(s.paramsArgType ? { params: paramsObj(s, v) } : {}), ...extra };
  const out: Record<string, unknown> = { ...extra };
  for (const r of [...s.pathParams, ...s.queryParams, ...s.bodyRows]) out[r.name] = v[r.name];
  if (s.bodyMode === 'exampleFields' || s.bodyMode === 'exampleWhole') out.body = v.body;
  return out;
}

export function buildPreview(o: PreviewOptions): Preview {
  const alerts: string[] = [];
  const env = createEnv({ ...o, scenarioOnly: o.spec, pagedMock: true, onChange: o.onChange });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false }, mutations: { retry: false } },
  });
  const specOf = (s: Spec) => o.specs.find((x) => sameApi(x, s)) ?? s;
  const main = specOf(o.spec);

  // 그릴 화면: 이 API + (변경이면) 무효화 · 캐시 갱신 대상 조회
  const targets: { input: ApiInput; spec: Spec }[] = [];
  if (main.isMutation && o.level >= 3) {
    const names = [...(o.level >= 4 && main.cacheMode && main.cacheTarget ? [main.cacheTarget] : []), ...main.invalidate];
    for (const fn of [...new Set(names)]) {
      const t = o.all.find((x) => !x.spec.isMutation && x.spec.fnName === fn);
      if (t && !targets.includes(t)) targets.push(t);
    }
  }

  const plan = [{ role: 'main' as const, spec: main, values: o.values }, ...targets.map((t) => ({ role: 'target' as const, spec: specOf(t.spec), values: valuesFor(t, o.values) }))];
  const extra: OutputFile[] = [];
  const views = plan.flatMap((p) => {
    if (o.level === 1) {
      const file = o.files.find((f) => f.path.startsWith('ui/') && f.code.includes(`function ${entryName(p.spec, 1)}(`));
      return [{ ...p, kind: (p.spec.isMutation ? 'mutation' : 'query') as 'query' | 'infinite' | 'mutation', name: entryName(p.spec, 1), hook: p.spec.isMutation ? 'useMutation' : 'useQuery', file }];
    }
    const us = usageViews(p.spec, o.flavor, o.files, o.settings);
    if (!us.length) throw new Error(`${p.spec.fnName} 의 실사용 화면 코드를 만들지 못했습니다.`);
    // 변경의 대상 조회는 테스트한 것과 같은 일반 조회 화면 하나만
    return (p.role === 'target' ? us.slice(0, 1) : us).map((u) => {
      extra.push(u.file);
      return { ...p, kind: u.kind, name: u.name, hook: u.hook, file: u.file };
    });
  });

  const root = (o.settings.sharedUiPath?.trim() || '@/shared/ui/sharedUI').replace(/\/+$/, '');
  const sharedExternals = Object.fromEntries(Object.values(SHARED_UI_PARTS).map((p) => [`${root}/${p.from}`, SHARED_MODULES[p.from]]));
  const loader = makeLoader(
    [...o.files, ...extra],
    o.settings,
    {
      ky: { __esModule: true, default: ky, ...ky },
      '@tanstack/react-query': { __esModule: true, ...ReactQuery },
      react: { __esModule: true, default: React, ...React },
      'react/jsx-runtime': jsxRuntime,
      [moduleOf(o.settings.apiClientImport)]: env.clientModule,
      ...sharedExternals,
    },
    {
      fetch: env.tracedFetch as typeof fetch,
      console,
      alert: (m?: unknown) => {
        alerts.push(String(m));
        o.onChange();
      },
    },
  );

  return {
    client,
    exchanges: env.exchanges,
    alerts,
    views: views.map((v) => {
      if (!v.file) throw new Error(`${v.name} 컴포넌트를 생성 코드에서 찾지 못했습니다.`);
      const C = loader.load(v.file.path)[v.name] as ComponentType<Record<string, unknown>> | undefined;
      if (typeof C !== 'function') throw new Error(`${v.file.path} 에 ${v.name} 이(가) 없습니다.`);
      const what = v.kind === 'mutation' ? '변경 화면' : v.kind === 'infinite' ? '무한 스크롤 목록' : '조회 화면';
      return {
        role: v.role,
        title: v.role === 'main' ? `${what} — ${v.name} · ${v.hook}` : `영향받는 조회 — ${v.name} · ${v.hook}`,
        file: v.file,
        name: v.name,
        hook: v.hook,
        notes:
          v.kind === 'infinite'
            ? [
                `"더 보기" 를 누를 때마다 다음 페이지를 요청해 아래에 붙입니다 (스크롤 자동 불러오기가 아니라 버튼). 다음 페이지 판단: ${v.spec.infinite!.how}.`,
                o.mode === 'mock'
                  ? `목 서버가 페이지를 흉내 냅니다 — 응답 예시를 페이지마다 id 를 바꿔 ${PAGES}페이지까지 돌려주고, 마지막 페이지에서 "다음 없음"(커서 null · hasNext false · totalCount = 예시 개수 × ${PAGES})을 보내 끝납니다. 실제 서버라면 서버가 준 값 그대로입니다.`
                  : '실제 서버가 돌려주는 페이지를 그대로 불러옵니다.',
              ]
            : [],
        Component: C,
        props: propsFor(v.spec, o.level, v.kind, v.values),
      };
    }),
  };
}
