import { useStructure } from '@/shared/lib/project';
import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_TEST_SERVER, STORAGE_KEY } from '@/shared/config/storage';
import { loadRaw, save } from '@/shared/lib/io';
import type { Level } from '@/shared/lib/generator';
import { apiItemKey, generateApiStack } from '@/features/api-codegen';
import { type ApiInput, type ApiSettings, buildSpec, loadApiInput, loadApiSettings, loadApiStack, patchApiSettings, prefixMissing, saveApiInput, saveApiStack } from '@/entities/api';
import { checkType, type PreviewOptions, type RunResult, runTest, type Scenario, SCENARIOS, type UsageFlavor } from '@/features/api-test';
import type { Texts } from './types';
import { exampleHints, initialTexts, toValues } from '../lib/values';
import { asArrayFix, fromBody } from '../lib/fixResponse';

/**
 * API 테스트 화면의 상태와 동작.
 * - 쌓인 API · 설정 읽기, 선택 · 레벨 · 모드 · 서버 주소 · 헤더 저장
 * - 쌓인 API 순서 바꾸기 (moveApi) · 빼기 (removeApi) — "API 연동" 의 쌓기 목록에 그대로 저장
 * - 요청 값 저장 · 저장 해제 (saveTexts · unsaveTexts) — 저장한 값은 새로 고쳐도 그 값으로 채운다
 * - 요청 값 → 실행(run) · 시나리오 전체 실행(runAll) · 결과 기록
 * - 실제 서버 응답을 응답 예시로 반영 (applyRealResponse) — 타입 · 훅 · 실사용 화면을 실제 응답 모양으로 다시 만든다
 *   조회를 실제 서버로 실행했는데 응답이 타입과 다르면(누락 · 타입 다름 · 타입에 없는 필드) 실행할 때 자동으로 고치고 다시 실행한다 —
 *   객체 → 객체 배열이면 Swagger 구조를 배열로, 그 밖은 받은 응답으로 (같은 이름 필드의 Swagger 설명 유지)
 */
/** 토큰 없이 인증 방식 이름만 있는 헤더 값 — 보내지 않는다 */
const EMPTY_AUTH = /^(bearer|basic|token|digest)$/i;

/** 저장하지 않은 요청 값 — 다른 단계에 다녀와도 그대로 (탭이 열려 있는 동안만, 브라우저에 저장하지 않는다) */
let keptTexts: Record<string, Texts> = {};

export function useApiTester() {
  const [savedSettings, setSettings] = useState<ApiSettings>(loadApiSettings);
  // 폴더 구조는 프레임 공통 값 — 헤더에서 바꾸면 이 화면의 생성 코드 · 실사용 화면도 바로 따라간다
  const [structure] = useStructure();
  const settings = useMemo(() => ({ ...savedSettings, structure }), [savedSettings, structure]);
  /** 남아 있는 prefix 비우기 — "API 연동" 의 프로젝트 설정에도 저장 */
  const clearPrefix = () => {
    setSettings(patchApiSettings({ stripPrefix: '' }));
  };
  const [stack, setStack] = useState<ApiInput[]>(loadApiStack);
  const [fallback, setFallback] = useState<ApiInput>(loadApiInput);
  const inputs = useMemo(() => (stack.length ? stack : [fallback]), [stack, fallback]);
  /** i 번째 API 입력을 바꿔 저장 — 쌓인 API 가 있으면 api-query:stack, 없으면 api-query:input. 바뀐 입력 목록을 돌려준다 */
  const replaceInput = (i: number, next: ApiInput): ApiInput[] => {
    if (stack.length) {
      const list = stack.map((it, j) => (j === i ? next : it));
      setStack(list);
      saveApiStack(list);
      return list;
    }
    setFallback(next);
    saveApiInput(next);
    return [next];
  };
  /** 쌓인 API 를 from 자리에서 to 자리로 (위 · 아래 버튼, 끌어 놓기) */
  const moveApi = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= stack.length || to >= stack.length) return;
    const next = [...stack];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    setStack(next);
    saveApiStack(next);
  };
  /** i 번째 쌓인 API 를 목록에서 빼기 — "API 연동" 의 칩 ✕ 와 같다. 다 빼면 "API 연동" 의 현재 입력을 쓴다 */
  const removeApi = (i: number) => {
    if (i < 0 || i >= stack.length) return;
    const next = stack.filter((_, j) => j !== i);
    setStack(next);
    saveApiStack(next);
  };

  const [level, setLevel] = useState<Level>(() => loadRaw(STORAGE_KEY.tester.level, loadRaw<Level>(STORAGE_KEY.apiQuery.level, 3)));
  const [selKey, setSelKey] = useState(() => loadRaw(STORAGE_KEY.tester.selected, apiItemKey(inputs[0])));
  const [mode, setMode] = useState<'mock' | 'real'>(() => loadRaw(STORAGE_KEY.tester.mode, 'mock'));
  const [scenario, setScenario] = useState<Scenario>('ok');
  const [baseUrl, setBaseUrl] = useState(() => loadRaw(STORAGE_KEY.tester.baseUrl, DEFAULT_TEST_SERVER));
  const [headersText, setHeadersText] = useState(() => loadRaw(STORAGE_KEY.tester.headers, 'Authorization: Bearer '));
  const [textsByApi, setTextsByApi] = useState<Record<string, Texts>>(() => keptTexts);
  useEffect(() => void (keptTexts = textsByApi), [textsByApi]);
  /** "저장" 한 요청 값 (API 키별) */
  const [savedTexts, setSavedTexts] = useState<Record<string, Texts>>(() => loadRaw(STORAGE_KEY.tester.values, {}));
  const [history, setHistory] = useState<RunResult[]>([]);
  const [shown, setShown] = useState(0);
  const [matrix, setMatrix] = useState<RunResult[] | null>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [showCode, setShowCode] = useState(false);
  /** 결과 영역 탭: 실행 결과 / 실사용 화면 */
  const [resultTab, setResultTab] = useState<'result' | 'usage'>('result');
  const [usageFlavor, setUsageFlavor] = useState<UsageFlavor>(() => loadRaw(STORAGE_KEY.tester.usageFlavor, 'tailwind'));
  const [usageDelay, setUsageDelay] = useState<number>(() => loadRaw(STORAGE_KEY.tester.usageDelay, 0));
  /** 마지막 "테스트 실행" 의 입력 — 실사용 화면은 이 값으로 그린다 */
  const [lastRun, setLastRun] = useState<(Omit<PreviewOptions, 'flavor' | 'delayMs' | 'onChange'> & { at: number }) | null>(null);

  useEffect(() => save(STORAGE_KEY.tester.level, level), [level]);
  useEffect(() => save(STORAGE_KEY.tester.selected, selKey), [selKey]);
  useEffect(() => save(STORAGE_KEY.tester.mode, mode), [mode]);
  useEffect(() => save(STORAGE_KEY.tester.baseUrl, baseUrl), [baseUrl]);
  useEffect(() => save(STORAGE_KEY.tester.headers, headersText), [headersText]);
  useEffect(() => save(STORAGE_KEY.tester.usageFlavor, usageFlavor), [usageFlavor]);
  useEffect(() => save(STORAGE_KEY.tester.usageDelay, usageDelay), [usageDelay]);

  const all = useMemo(() => inputs.map((input) => ({ input, spec: buildSpec(input, settings, level) })), [inputs, settings, level]);
  const stackRes = useMemo(() => generateApiStack(inputs, settings, level), [inputs, settings, level]);
  const files = stackRes.files;
  const idx = Math.max(0, all.findIndex((x) => apiItemKey(x.input) === selKey));
  const cur = all[idx];
  const curKey = apiItemKey(cur.input);
  // 입력 중 값 → 저장한 값(지금 입력칸에 있는 것만 덮어씀) → 기본값
  const texts = { ...initialTexts(cur.input, cur.spec), ...(textsByApi[curKey] ?? savedTexts[curKey]) };
  const saved = savedTexts[curKey];
  /** 저장 상태: none 저장 안 함 · saved 저장한 값 그대로 · changed 저장 후 바뀜 */
  const saveState: 'none' | 'saved' | 'changed' = !saved ? 'none' : JSON.stringify(saved) === JSON.stringify(texts) ? 'saved' : 'changed';
  const persistSaved = (next: Record<string, Texts>) => {
    setSavedTexts(next);
    save(STORAGE_KEY.tester.values, next);
  };
  const saveTexts = () => persistSaved({ ...savedTexts, [curKey]: texts });
  /** 저장 해제 — 저장값만 지우고 지금 입력칸은 그대로 (새로 고치면 기본값으로) */
  const unsaveTexts = () => {
    const next = { ...savedTexts };
    delete next[curKey];
    persistSaved(next);
    setTextsByApi({ ...textsByApi, [curKey]: texts });
  };
  const setText = (k: string, v: string) => setTextsByApi({ ...textsByApi, [apiItemKey(cur.input)]: { ...texts, [k]: v } });

  const headers = useMemo(() => {
    const h: Record<string, string> = {};
    for (const line of headersText.split('\n')) {
      const m = line.match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
      // 값이 없거나 인증 방식 이름만 있으면(기본값 "Authorization: Bearer " 처럼 토큰을 아직 안 넣음) 보내지 않는다
      if (m && m[2] && !EMPTY_AUTH.test(m[2])) h[m[1]] = m[2];
    }
    return h;
  }, [headersText]);

  const prepare = () => {
    const { values, errors } = toValues(cur.spec, texts);
    setFormErrors(errors);
    if (mode === 'real' && !/^https?:\/\//.test(baseUrl)) errors.push('서버 주소는 http:// 또는 https:// 로 시작해야 합니다.');
    setFormErrors(errors);
    return errors.length ? null : values;
  };

  /** 실행을 시작할 때마다 1 씩 — 좁은 화면에서 결과 쪽으로 넘기는 신호 (SplitPanes showRightKey) */
  const [runSeq, setRunSeq] = useState(0);
  const run = async () => {
    const values = prepare();
    if (!values) return;
    setRunSeq((n) => n + 1);
    setRunning('run');
    setMatrix(null);
    let r = await runTest({ files, settings, level, spec: cur.spec, input: cur.input, all, values, mode, scenario, baseUrl, headers });
    let ran = { files, specs: stackRes.specs, spec: cur.spec, all };
    // 실제 서버 · 조회: 응답이 타입과 다르면 응답 예시를 고쳐 다시 만들고 한 번 더 실행
    // 타입에 없는 필드도 고친다 — 그대로 두면 실사용 화면에 그 값이 나오지 않는다
    const bad = r.typeRows?.filter((x) => x.status !== 'ok') ?? [];
    if (mode === 'real' && r.ok && !cur.spec.isMutation && bad.length) {
      const fix = fixFor(cur.input, r);
      if (fix) {
        replaceInput(idx, fix.input);
        ran = fix.gen;
        r = await runTest({ ...ran, settings, level, input: fix.input, values, mode, scenario, baseUrl, headers });
        r.autoFixed =
          fix.how === 'array'
            ? `응답 타입이 객체(${cur.spec.respExpr})로 되어 있었는데 실제 서버는 목록(배열)을 보냈습니다. 응답 예시를 배열로 바꿔(Swagger 필드 설명은 그대로) 다시 만들고 다시 실행했습니다 — "API 연동" 의 쌓기 목록에도 저장됨.`
            : `실제 서버 응답이 응답 타입(${cur.spec.respExpr} · 응답 예시 / Swagger 문서)과 달랐습니다 (${bad.slice(0, 3).map((x) => x.path).join(', ')}${bad.length > 3 ? ` 외 ${bad.length - 3}건` : ''}). 받은 응답으로 응답 예시를 바꿔(이름이 같은 필드는 Swagger 설명 유지) 다시 만들고 다시 실행했습니다 — "API 연동" 의 쌓기 목록에도 저장됨.`;
      }
    }
    // 실제 서버 HTTP 오류 — 보낸 값이 문서 예시와 다르면 원인 맨 앞에 알린다
    if (mode === 'real' && !r.ok && r.error?.category === 'http') {
      const hints = exampleHints(cur.input, cur.spec, texts);
      if (hints.length) r = { ...r, error: { ...r.error, causes: [...hints, ...r.error.causes] } };
    }
    setLastRun({ at: r.at, ...ran, settings, level, values, mode, scenario, baseUrl, headers });
    setHistory((h) => [r, ...h].slice(0, 20));
    setShown(0);
    setRunning(null);
  };

  const runAll = async () => {
    const values = prepare();
    if (!values) return;
    setRunSeq((n) => n + 1);
    setRunning('all');
    const out: RunResult[] = [];
    for (const sc of SCENARIOS) {
      setMatrix([...out]);
      out.push(await runTest({ files, settings, level, spec: cur.spec, input: cur.input, all, values, mode: 'mock', scenario: sc.id, baseUrl, headers }));
    }
    setMatrix(out);
    setLastRun({ at: Date.now(), files, specs: stackRes.specs, settings, level, spec: cur.spec, all, values, mode: 'mock', scenario, baseUrl, headers });
    setHistory((h) => [...out.slice().reverse(), ...h].slice(0, 30));
    setShown(-1);
    setRunning(null);
  };

  /**
   * 실제 서버가 보낸 응답 본문(공통 래퍼 포함 그대로)을 그 API 의 응답 예시로 — "API 연동" 의 쌓기 목록(없으면 입력값)에 저장.
   * 응답이 Swagger 문서와 다를 때(객체라던 응답이 실제로는 배열 등) 타입과 실사용 화면을 실제 모양에 맞춘다.
   * 반환: 반영했으면 true
   */
  const applyRealResponse = (r: RunResult): boolean => {
    const i = all.findIndex((x) => `${x.spec.method} ${x.spec.fnName}` === r.api);
    const fix = i < 0 ? null : fixFor(all[i].input, r);
    if (!fix) return false;
    replaceInput(i, fix.input);
    return true;
  };
  /**
   * 실제 응답에 맞춘 입력과 그 입력으로 다시 만든 코드 — 객체 → 객체 배열이고 배열로 감싸면 맞으면 'array'(Swagger 구조 유지),
   * 아니면 받은 본문으로 'body'. 못 고치면 null
   */
  const fixFor = (input: ApiInput, r: RunResult) => {
    const i = inputs.indexOf(input);
    const gen = (next: ApiInput) => {
      const list = inputs.map((x, j) => (j === i ? next : x));
      const nAll = list.map((x) => ({ input: x, spec: buildSpec(x, settings, level) }));
      const nRes = generateApiStack(list, settings, level);
      return { files: nRes.files, specs: nRes.specs, spec: nAll[i].spec, all: nAll };
    };
    const fits = (g: ReturnType<typeof gen>) => !g.spec.respModel || checkType(g.spec.respModel.root, r.data).every((x) => x.status === 'ok');
    const arr = asArrayFix(input, r.data);
    if (arr) {
      const g = gen(arr);
      if (fits(g)) return { input: arr, gen: g, how: 'array' as const };
    }
    const body = [...r.exchanges].reverse().find((ex) => ex.status !== undefined && ex.status >= 200 && ex.status < 300 && ex.resBody)?.resBody;
    const fromRes = body ? fromBody(input, body) : null;
    return fromRes ? { input: fromRes, gen: gen(fromRes), how: 'body' as const } : null;
  };

  const current = shown >= 0 ? history[shown] : undefined;
  const apiFile = files.find((f) => f.path === 'api/index.ts' || /\.api\.ts$/.test(f.path));

  const prefixNotInUrl = prefixMissing(cur.spec.rawPath, settings.stripPrefix);

  return { runSeq, applyRealResponse, saveState, saveTexts, unsaveTexts, moveApi, removeApi, resultTab, setResultTab, usageFlavor, setUsageFlavor, usageDelay, setUsageDelay, lastRun, prefixNotInUrl, clearPrefix, settings, stack, level, setLevel, setSelKey, mode, setMode, scenario, setScenario, baseUrl, setBaseUrl, headersText, setHeadersText, textsByApi, setTextsByApi, history, setHistory, shown, setShown, matrix, setMatrix, running, formErrors, showCode, setShowCode, all, files, cur, texts, setText, run, runAll, current, apiFile };
}

