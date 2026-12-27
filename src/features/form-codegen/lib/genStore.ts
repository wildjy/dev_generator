/**
 * 화면 상태 — 검색 조건(applied) · 선택한 행 / 입력 폼 열림 · 저장 횟수.
 * 다섯 방식 모두 같은 모양의 훅 use{이름}Screen() 을 내보내 화면 코드는 같은 방식으로 쓴다.
 */
import type { OutputFile } from '@/shared/lib/generator';
import { appSliceSpec, type Ctx, screenHookOf, typedReduxHooks } from './core';
import { directSpec } from '@/shared/lib/modulePath';

export interface StoreOut {
  files: OutputFile[];
  /** 화면 훅을 가져올 파일 */
  screenPath: string;
  /** 화면을 감쌀 Provider 이름 (context 방식) */
  provider?: string;
}

const file = (path: string, code: string[]): OutputFile => ({ label: path.split('/').pop()!, path, code: code.join('\n') + '\n' });

/** 상태 모양 · 동작 (방식 공통) */
function shape(c: Ctx) {
  const d = c.n.data;
  if (c.list)
    return {
      fields: [`  /** 목록에서 고른 항목의 키 */`, `  selectedKey: string | null;`],
      init: '{ selectedKey: null }',
      actions: [`  select: (key: string | null) => void;`, `  reset: () => void;`],
    };
  return c.kind === 'search'
    ? {
        fields: [`  /** 마지막으로 검색한 조건 (아직 없으면 null) */`, `  applied: ${d} | null;`, `  /** 결과에서 고른 행 */`, `  selectedKey: string | null;`],
        init: '{ applied: null, selectedKey: null }',
        actions: [`  apply: (data: ${d}) => void;`, `  reset: () => void;`, `  select: (key: string | null) => void;`],
      }
    : {
        fields: [`  /** 입력 폼이 열려 있는지 */`, `  isOpen: boolean;`, `  /** 저장에 성공한 횟수 */`, `  savedCount: number;`],
        init: '{ isOpen: false, savedCount: 0 }',
        actions: [`  open: () => void;`, `  close: () => void;`, `  saved: () => void;`],
      };
}

/** from 파일에서 검색 조건 Data 타입 가져오기 */
const typeImport = (c: Ctx, from: string) => `import type { ${c.n.data} } from '${c.imp(from, c.files.model)}';`;
/** 검색 조건 Data 타입을 가져와야 하는지 (목록 모드는 폼 모델이 없다) */
const needsData = (c: Ctx) => c.kind === 'search' && !c.list;

function stateInterface(c: Ctx, name: string, withActions: boolean): string[] {
  const s = shape(c);
  return [`/** 화면 상태${withActions ? ' · 동작' : ''} */`, `export interface ${name} {`, ...s.fields, ...(withActions ? s.actions : []), '}'];
}

/* ───────── Redux Toolkit createSlice ───────── */
function sliceFile(c: Ctx): OutputFile {
  const n = c.n;
  const search = needsData(c);
  const reducers = c.list
    ? [`    select(state: ${n.state}, action: PayloadAction<string | null>) {`, `      state.selectedKey = action.payload;`, `    },`, `    reset() {`, `      return initialState;`, `    },`]
    : search
    ? [
        `    apply(state: ${n.state}, action: PayloadAction<${n.data}>) {`,
        `      state.applied = action.payload;`,
        `      state.selectedKey = null;`,
        `    },`,
        `    reset() {`,
        `      return initialState;`,
        `    },`,
        `    select(state: ${n.state}, action: PayloadAction<string | null>) {`,
        `      state.selectedKey = action.payload;`,
        `    },`,
      ]
    : [`    open(state) {`, `      state.isOpen = true;`, `    },`, `    close(state) {`, `      state.isOpen = false;`, `    },`, `    saved(state) {`, `      state.savedCount += 1;`, `      state.isOpen = false;`, `    },`];
  const st = `state: ${n.state}`;
  const selectors = c.list ? [`    selectSelectedKey: (${st}) => state.selectedKey,`] : search ? [`    selectApplied: (${st}) => state.applied,`, `    selectSelectedKey: (${st}) => state.selectedKey,`] : [`    selectIsOpen: (${st}) => state.isOpen,`, `    selectSavedCount: (${st}) => state.savedCount,`];
  return file(c.files.slice, [
    "import { createSlice, type PayloadAction } from '@reduxjs/toolkit';",
    ...(search ? [typeImport(c, c.files.slice)] : []),
    '',
    ...stateInterface(c, n.state, false),
    '',
    `const initialState: ${n.state} = ${shape(c).init};`,
    '',
    `/** 화면 상태 슬라이스 — store 의 reducer 에 [${n.slice}.reducerPath]: ${n.slice}.reducer 로 등록 */`,
    `export const ${n.slice} = createSlice({`,
    `  name: '${n.camel}',`,
    `  initialState,`,
    `  reducers: {`,
    ...reducers,
    `  },`,
    `  selectors: {`,
    ...selectors,
    `  },`,
    `});`,
    '',
    `export const ${n.camel}Actions = ${n.slice}.actions;`,
    `export default ${n.slice}.reducer;`,
  ]);
}

/** createSlice 방식의 store 구성 (Next.js App Router 는 요청마다 makeStore — StoreProvider 에서 한 번 만들어 Provider 로 감싼다) */
function appStoreFile(c: Ctx): OutputFile {
  const n = c.n;
  return file(c.files.appStore, [
    "import { configureStore } from '@reduxjs/toolkit';",
    "import { useDispatch, useSelector } from 'react-redux';",
    `import { ${n.slice} } from '${appSliceSpec(c)}';`,
    '',
    `/** store 만들기 — 앱의 다른 reducer 와 함께 등록하세요 */`,
    `export const makeStore = () =>`,
    `  configureStore({`,
    `    reducer: { [${n.slice}.reducerPath]: ${n.slice}.reducer },`,
    `  });`,
    '',
    `export type AppStore = ReturnType<typeof makeStore>;`,
    `export type RootState = ReturnType<AppStore['getState']>;`,
    `export type AppDispatch = AppStore['dispatch'];`,
    '',
    `/** 타입이 붙은 훅 — 컴포넌트에서는 이것을 쓴다 */`,
    `export const useAppDispatch = useDispatch.withTypes<AppDispatch>();`,
    `export const useAppSelector = useSelector.withTypes<RootState>();`,
  ]);
}

/** Redux 화면 훅 — slice 방식은 store 의 타입 훅(FSD 는 react-redux 훅 — typedReduxHooks), rtkQuery 방식은 react-redux 훅 + React Query 진행 상태 */
function reduxScreenFile(c: Ctx): OutputFile {
  const n = c.n;
  const search = needsData(c);
  const typed = typedReduxHooks(c);
  const disp = typed ? 'useAppDispatch' : 'useDispatch';
  const sel = typed ? 'useAppSelector' : 'useSelector';
  const a = `${n.camel}Actions`;
  const rq = c.store === 'rtkQuery';
  const body = c.list
    ? [
        `  const selectedKey = ${sel}(${n.slice}.selectors.selectSelectedKey);`,
        ...(rq ? [`  /** 서버 상태(React Query) — 지금 불러오는 조회가 있는지 */`, `  const isFetching = useIsFetching() > 0;`] : []),
        `  return {`,
        `    selectedKey,`,
        ...(rq ? ['    isFetching,'] : []),
        `    select: (key: string | null) => dispatch(${a}.select(key)),`,
        `    reset: () => dispatch(${a}.reset()),`,
        `  };`,
      ]
    : search
    ? [
        `  const applied = ${sel}(${n.slice}.selectors.selectApplied);`,
        `  const selectedKey = ${sel}(${n.slice}.selectors.selectSelectedKey);`,
        ...(rq ? [`  /** 서버 상태(React Query) — 지금 불러오는 조회가 있는지 */`, `  const isFetching = useIsFetching() > 0;`] : []),
        `  return {`,
        `    applied,`,
        `    selectedKey,`,
        ...(rq ? ['    isFetching,'] : []),
        `    apply: (data: ${n.data}) => dispatch(${a}.apply(data)),`,
        `    reset: () => dispatch(${a}.reset()),`,
        `    select: (key: string | null) => dispatch(${a}.select(key)),`,
        `  };`,
      ]
    : [
        `  const isOpen = ${sel}(${n.slice}.selectors.selectIsOpen);`,
        `  const savedCount = ${sel}(${n.slice}.selectors.selectSavedCount);`,
        ...(rq ? [`  /** 서버 상태(React Query) — 저장 요청이 진행 중인지 */`, `  const isSaving = useIsMutating() > 0;`] : []),
        `  return {`,
        `    isOpen,`,
        `    savedCount,`,
        ...(rq ? ['    isSaving,'] : []),
        `    open: () => dispatch(${a}.open()),`,
        `    close: () => dispatch(${a}.close()),`,
        `    saved: () => dispatch(${a}.saved()),`,
        `  };`,
      ];
  return file(c.files.screen, [
    ...(rq ? [`import { ${search || c.list ? 'useIsFetching' : 'useIsMutating'} } from '@tanstack/react-query';`] : []),
    typed ? `import { useAppDispatch, useAppSelector } from '${directSpec(c.files.screen, c.files.appStore)}';` : "import { useDispatch, useSelector } from 'react-redux';",
    `import { ${a}, ${n.slice} } from '${c.imp(c.files.screen, c.files.slice)}';`,
    ...(search ? [typeImport(c, c.files.screen)] : []),
    '',
    `/** 화면 상태 훅 — ${rq ? '화면 상태는 Redux Toolkit, 서버 상태는 React Query' : 'Redux Toolkit createSlice'} */`,
    `export function ${n.screen}() {`,
    `  const dispatch = ${disp}();`,
    ...body,
    `}`,
  ]);
}

/* ───────── zustand create ───────── */
function zustandFile(c: Ctx): OutputFile {
  const n = c.n;
  const search = needsData(c);
  const impl = c.list
    ? [`  selectedKey: null,`, `  select: (key) => set({ selectedKey: key }),`, `  reset: () => set({ selectedKey: null }),`]
    : search
    ? [
        `  applied: null,`,
        `  selectedKey: null,`,
        `  apply: (data) => set({ applied: data, selectedKey: null }),`,
        `  reset: () => set({ applied: null, selectedKey: null }),`,
        `  select: (key) => set({ selectedKey: key }),`,
      ]
    : [`  isOpen: false,`, `  savedCount: 0,`, `  open: () => set({ isOpen: true }),`, `  close: () => set({ isOpen: false }),`, `  saved: () => set((s) => ({ savedCount: s.savedCount + 1, isOpen: false })),`];
  return file(c.files.store, [
    "import { create } from 'zustand';",
    ...(search ? [typeImport(c, c.files.store)] : []),
    '',
    ...stateInterface(c, n.state, true),
    '',
    `/** 화면 상태 store (zustand) — 필요한 값만 고를 때는 ${n.store}((s) => s.${c.list ? 'selectedKey' : search ? 'applied' : 'isOpen'}) */`,
    `export const ${n.store} = create<${n.state}>()((set) => ({`,
    ...impl,
    `}));`,
    '',
    `/** 화면 상태 훅 (다른 방식과 같은 이름) */`,
    `export const ${n.screen} = () => ${n.store}();`,
  ]);
}

/* ───────── createContext + useContext ───────── */
function contextFile(c: Ctx): OutputFile {
  const n = c.n;
  const search = needsData(c);
  const ctxName = `${n.base}Context`;
  const states = c.list
    ? [`  const [selectedKey, setSelectedKey] = useState<string | null>(null);`]
    : search
    ? [`  const [applied, setApplied] = useState<${n.data} | null>(null);`, `  const [selectedKey, setSelectedKey] = useState<string | null>(null);`]
    : [`  const [isOpen, setIsOpen] = useState(false);`, `  const [savedCount, setSavedCount] = useState(0);`];
  const value = c.list
    ? [`      selectedKey,`, `      select: setSelectedKey,`, `      reset: () => setSelectedKey(null),`]
    : search
    ? [
        `      applied,`,
        `      selectedKey,`,
        `      apply: (data) => {`,
        `        setApplied(data);`,
        `        setSelectedKey(null);`,
        `      },`,
        `      reset: () => {`,
        `        setApplied(null);`,
        `        setSelectedKey(null);`,
        `      },`,
        `      select: setSelectedKey,`,
      ]
    : [`      isOpen,`, `      savedCount,`, `      open: () => setIsOpen(true),`, `      close: () => setIsOpen(false),`, `      saved: () => {`, `        setSavedCount((k) => k + 1);`, `        setIsOpen(false);`, `      },`];
  return file(c.files.context, [
    `'use client';`,
    '',
    `import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';`,
    ...(search ? [typeImport(c, c.files.context)] : []),
    '',
    ...stateInterface(c, n.state, true),
    '',
    `const ${ctxName} = createContext<${n.state} | null>(null);`,
    '',
    `/** 화면 상태 Provider — 이 화면을 감싼다 */`,
    `export function ${n.provider}({ children }: { children: ReactNode }) {`,
    ...states,
    `  const value = useMemo<${n.state}>(`,
    `    () => ({`,
    ...value,
    `    }),`,
    `    [${c.list ? 'selectedKey' : search ? 'applied, selectedKey' : 'isOpen, savedCount'}],`,
    `  );`,
    `  return <${ctxName}.Provider value={value}>{children}</${ctxName}.Provider>;`,
    `}`,
    '',
    `/** 화면 상태 훅 — ${n.provider} 안에서만 */`,
    `export function ${n.screen}() {`,
    `  const value = useContext(${ctxName});`,
    `  if (!value) throw new Error('${n.screen} 는 ${n.provider} 안에서 써야 합니다.');`,
    `  return value;`,
    `}`,
  ]);
}

/* ───────── React Query 만 (화면 상태는 URL · useState) ───────── */
function queryScreenFile(c: Ctx): OutputFile {
  const n = c.n;
  const search = needsData(c);
  if (c.list)
    return file(c.files.screen, [
      `import { useIsFetching } from '@tanstack/react-query';`,
      `import { useState } from 'react';`,
      '',
      `/** 화면 상태 훅 — 따로 store 없이 컴포넌트 상태(useState) + 서버 상태는 React Query */`,
      `export function ${n.screen}() {`,
      `  const [selectedKey, setSelectedKey] = useState<string | null>(null);`,
      `  const isFetching = useIsFetching() > 0;`,
      `  return { selectedKey, isFetching, select: setSelectedKey, reset: () => setSelectedKey(null) };`,
      `}`,
    ]);
  if (search && c.level >= 3) {
    const parse =
      c.flavor === 'rhf'
        ? [`    const result = ${n.schema}.safeParse(values);`, `    return result.success ? result.data : null;`]
        : [`    const result = ${n.parse}(values);`, `    return result.ok ? result.data : null;`];
    return file(c.files.screen, [
      `import { useIsFetching } from '@tanstack/react-query';`,
      `import { usePathname, useRouter, useSearchParams } from 'next/navigation';`,
      `import { useMemo, useState } from 'react';`,
      `import { from${n.base}Query, ${c.flavor === 'rhf' ? n.schema : n.parse}, to${n.base}Query, type ${n.data} } from '${c.imp(c.files.screen, c.files.model)}';`,
      '',
      `/**`,
      ` * 화면 상태 훅 — 검색 조건은 URL 쿼리(Next.js)에 두고, 결과는 React Query 가 들고 있다.`,
      ` * 새로 고침 · 뒤로 가기 · 주소 공유에도 같은 조건으로 열린다. (클라이언트 컴포넌트에서, useSearchParams 는 Suspense 경계 안에서)`,
      ` */`,
      `export function ${n.screen}() {`,
      `  const router = useRouter();`,
      // pages 폴더가 함께 있는 프로젝트(FSD)는 Next.js 가 두 훅의 타입에 null 을 더한다
      `  const pathname = usePathname() ?? '';`,
      `  const searchParams = useSearchParams();`,
      `  const [selectedKey, setSelectedKey] = useState<string | null>(null);`,
      `  const isFetching = useIsFetching() > 0;`,
      `  /** URL 의 조건 (검증을 통과한 것만) */`,
      `  const applied = useMemo(() => {`,
      `    const values = searchParams && from${n.base}Query(searchParams);`,
      `    if (!values) return null;`,
      ...parse,
      `  }, [searchParams]);`,
      `  const apply = (data: ${n.data}) => {`,
      `    const query = to${n.base}Query(data);`,
      `    router.replace(query ? \`\${pathname}?\${query}\` : pathname);`,
      `    setSelectedKey(null);`,
      `  };`,
      `  const reset = () => {`,
      `    router.replace(pathname);`,
      `    setSelectedKey(null);`,
      `  };`,
      `  return { applied, selectedKey, isFetching, apply, reset, select: setSelectedKey };`,
      `}`,
    ]);
  }
  const lines = search
    ? [
        `  const [applied, setApplied] = useState<${n.data} | null>(null);`,
        `  const [selectedKey, setSelectedKey] = useState<string | null>(null);`,
        `  const isFetching = useIsFetching() > 0;`,
        `  return {`,
        `    applied,`,
        `    selectedKey,`,
        `    isFetching,`,
        `    apply: (data: ${n.data}) => {`,
        `      setApplied(data);`,
        `      setSelectedKey(null);`,
        `    },`,
        `    reset: () => {`,
        `      setApplied(null);`,
        `      setSelectedKey(null);`,
        `    },`,
        `    select: setSelectedKey,`,
        `  };`,
      ]
    : [
        `  const [isOpen, setIsOpen] = useState(false);`,
        `  const [savedCount, setSavedCount] = useState(0);`,
        `  const isSaving = useIsMutating() > 0;`,
        `  return {`,
        `    isOpen,`,
        `    savedCount,`,
        `    isSaving,`,
        `    open: () => setIsOpen(true),`,
        `    close: () => setIsOpen(false),`,
        `    saved: () => {`,
        `      setSavedCount((k) => k + 1);`,
        `      setIsOpen(false);`,
        `    },`,
        `  };`,
      ];
  return file(c.files.screen, [
    `import { ${search ? 'useIsFetching' : 'useIsMutating'} } from '@tanstack/react-query';`,
    `import { useState } from 'react';`,
    ...(search ? [typeImport(c, c.files.screen)] : []),
    '',
    `/** 화면 상태 훅 — 따로 store 없이 컴포넌트 상태(useState) + 서버 상태는 React Query${search ? ' (L3 부터 검색 조건을 URL 에 둔다)' : ''} */`,
    `export function ${n.screen}() {`,
    ...lines,
    `}`,
  ]);
}

export function storeFiles(c: Ctx): StoreOut {
  const { path: screenPath, provider } = screenHookOf(c);
  const screen = { screenPath, provider };
  switch (c.store) {
    case 'slice':
      return { files: [sliceFile(c), reduxScreenFile(c), appStoreFile(c)], ...screen };
    case 'rtkQuery':
      return { files: [sliceFile(c), reduxScreenFile(c)], ...screen };
    case 'zustand':
      return { files: [zustandFile(c)], ...screen };
    case 'context':
      return { files: [contextFile(c)], ...screen };
    default:
      return { files: [queryScreenFile(c)], ...screen };
  }
}
