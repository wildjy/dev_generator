/**
 * 생성 코드를 돌릴 요청 환경 — 요청을 기록하는 fetch · ky 인스턴스 · apiClient 모듈.
 * 실행 테스트(runTest)와 실사용 화면 미리보기(usagePreview)가 함께 쓴다.
 */
import ky, { type HTTPError } from 'ky';
import { byteSize, isFileMedia, isTextualMedia } from '@/shared/lib/media';
import type { ApiInput, ApiSettings, Spec } from '@/entities/api';
import { gateFetch, hasGate } from '@/shared/api/gate';
import { readBody } from '../lib/body';
import { checkRequest, filterBody } from '../lib/check';
import { delay, findRoute, mockBody, mockRespond, type MockRoute, routeRegExp } from '../lib/mock';
import { filterRules, searchBody } from '../lib/filterRows';
import { growBody, type GrowPlan } from '../lib/growRows';
import type { RowEdits } from '../lib/editRows';
import { askedSize, DEFAULT_SIZE, listBody } from '../lib/listMock';
import { pagedBody } from '../lib/paged';
import { MOCK_ORIGIN, timeoutsFor } from './constants';
import type { Exchange, Scenario } from './types';

export interface ListMock {
  pageStart: number;
  /** 요청 · 응답에 크기가 없을 때 한 페이지 개수 */
  pageSize?: number;
  /** 이 API 에만 (없으면 모두) */
  only?: ApiInput;
  /** 응답 예시의 행을 이 개수로 (미리 보기의 "데이터 개수") — 없으면 예시 그대로 */
  grow?: GrowPlan;
  /** 이 API 는 이어지는 페이지(더 보기)로 — 없으면 pagedMock 을 따른다 */
  paged?: boolean;
}

export interface EnvOptions {
  settings: ApiSettings;
  all: { input: ApiInput; spec: Spec }[];
  mode: 'mock' | 'real';
  scenario: Scenario;
  baseUrl: string;
  headers: Record<string, string>;
  /** 시나리오를 이 API 의 요청에만 적용 (다른 API 는 정상 응답). 없으면 모든 요청에 */
  scenarioOnly?: Spec;
  /** 목 서버 응답 전 지연 (ms) — 로딩 · 처리 중 화면을 보려고 */
  delayMs?: number;
  /** 무한 스크롤 API 는 목 서버가 페이지를 흉내 낸다 (lib/paged — 페이지마다 다른 id, 마지막 페이지에서 끝) */
  pagedMock?: boolean;
  /** 목록 API 는 목 서버가 정렬 · 페이지 나누기를 흉내 낸다 (lib/listMock — 응답 예시의 행 안에서). pageStart = 첫 페이지 번호 */
  listMock?: ListMock | ListMock[];
  /** 성공한 일괄 처리를 목록 응답에 반영한다 (lib/editRows) */
  rowEdits?: RowEdits;
  /** 조회 조건으로 실제 서버처럼 거른다 — 기간 · 검색어 · 범위 (lib/filterRows). ignore = 화면이 임시로 채운 조건. 없으면 같은 값만 본다 */
  searchMock?: { ignore: string[] };
  /** 목 서버 요청 검사 오류 본문의 키 (상태 · 폼 설정의 서버 오류 키와 맞추면 L4 부터 그 입력칸 아래에 보인다). 기본 errors · field · message */
  errorKeys?: { errors: string; field: string; message: string };
  /** 요청 기록이 바뀔 때마다 (화면 실시간 표시) */
  onChange?: () => void;
  /** 목 서버 응답을 바꿔치기 (null 이면 평소 응답) — 예: 상태 · 폼 미리 보기의 서버 검증 오류 */
  override?: (req: Request, body: string | null) => Response | null;
  /** 서버 메시지(본문 message)를 error.message 에 넣는 apiClient 로 — 3 · 4단계 미리 보기의 오류 번호별 안내 */
  serverMessage?: boolean;
  steps?: string[];
}

export function createEnv(o: EnvOptions) {
  const exchanges: Exchange[] = [];
  const steps = o.steps ?? [];
  const origin = o.mode === 'mock' ? MOCK_ORIGIN : o.baseUrl.replace(/\/+$/, '');
  const keys = o.errorKeys ?? { errors: 'errors', field: 'field', message: 'message' };
  const routes: (MockRoute & { spec: Spec })[] = o.all.map(({ input, spec }) => ({
    spec,
    method: spec.method,
    re: routeRegExp(spec, o.settings.stripPrefix),
    params: (spec.rawPath.match(/\{[^}]+\}/g) ?? []).length,
    file: spec.respKind === 'blob',
    // 조회는 검색 조건으로 응답 목록을 거른 뒤 (맞는 항목이 없으면 빈 목록) 페이지를 흉내 낸다
    body: (sc: Scenario, url: URL, reqBody: string | null) => {
      const lm = [o.listMock ?? []].flat().find((x) => !x.only || x.only === input);
      const paged = !!lm && (lm.paged ?? !!o.pagedMock);
      const grow = sc === 'shape' ? undefined : lm?.grow;
      const edit = (b: string) => (o.rowEdits && sc !== 'shape' ? o.rowEdits.apply(spec, b) : b);
      // 이어지는 페이지(더 보기)는 행 ID 를 새로 만들므로 만든 뒤에, 나머지는 거르고 자르기 전에 반영한다
      const first = mockBody(input, spec, sc);
      const grown = grow ? growBody(spec, first, grow) : first;
      const raw = paged ? grown : edit(grown);
      const found = sc === 'shape' ? raw : (o.searchMock ? searchBody(spec, raw, url, reqBody, filterRules(input, spec).filter((r) => !o.searchMock!.ignore.includes(r.name))) : filterBody(spec, raw, url));
      const base = lm && sc !== 'shape' ? listBody(spec, found, url, { pageStart: lm.pageStart, slice: !paged, reqBody, counted: !!grow, pageSize: lm.pageSize }) : found;
      return paged ? edit(pagedBody(input, spec, base, url, grow ? askedSize(url) || DEFAULT_SIZE : undefined)) : base;
    },
    check: (url: URL, body: string | null) => {
      const issues = checkRequest(input, spec, url, body);
      if (!issues.length) return null;
      const list = issues.map((x) => `${x.field || '본문'}: ${x.message}`);
      return JSON.stringify({ code: 400, message: `요청 값이 올바르지 않습니다 — ${list.join(' / ')} (목 서버 검사)`, [keys.errors]: issues.map((x) => ({ [keys.field]: x.field, [keys.message]: x.message })) });
    },
  }));
  const scenarioFor = (req: Request): Scenario => {
    if (!o.scenarioOnly) return o.scenario;
    const path = new URL(req.url).pathname;
    const r = findRoute(routes, req.method, path);
    return r?.spec.fnName === o.scenarioOnly.fnName && r.spec.domain === o.scenarioOnly.domain ? o.scenario : 'ok';
  };

  // 요청을 기록하는 fetch (ky · L1 fetch 모두 이것을 쓴다)
  const tracedFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let target: RequestInfo | URL = input;
    if (typeof input === 'string' && input.startsWith('/')) target = origin + input;
    const req = new Request(target, init);
    if (o.mode === 'real') for (const [k, v] of Object.entries(o.headers)) if (!req.headers.has(k)) req.headers.set(k, v);
    const ex: Exchange = {
      method: req.method,
      url: req.url,
      reqHeaders: [...req.headers.entries()],
      reqBody: await readBody(req),
      ms: 0,
    };
    exchanges.push(ex);
    o.onChange?.();
    // 보낼 쿼리가 없어 ky 가 붙인 끝의 ? 는 빼고 보여 준다
    steps.push(`요청 → ${req.method} ${req.url.replace(/\?$/, '')}`);
    const t0 = performance.now();
    try {
      let res: Response;
      if (o.mode === 'mock') {
        if (o.delayMs) await delay(o.delayMs, req.signal);
        res = o.override?.(req, ex.reqBody ?? null) ?? (await mockRespond(req, scenarioFor(req), routes));
      } else res = hasGate() ? await gateFetch(req) : await fetch(req);
      if (o.mode === 'mock' && res.ok) o.rowEdits?.record(req.method, new URL(req.url), ex.reqBody ?? null);
      ex.ms = Math.round(performance.now() - t0);
      ex.status = res.status;
      ex.statusText = res.statusText;
      ex.resHeaders = [...res.headers.entries()];
      // 파일 · 이미지(SVG 제외)는 글자로 읽으면 깨진 글자만 보여 크기만 적는다
      const ct = res.headers.get('content-type');
      ex.resBody = isFileMedia(ct) && !isTextualMedia(ct) ? `(파일 · 이미지 — ${ct}, ${byteSize((await res.clone().blob()).size)}. 글자로 보이지 않아 본문은 생략)` : await res.clone().text();
      steps.push(`응답 ← ${res.status} ${res.statusText} (${ex.ms}ms)`);
      return res;
    } catch (e) {
      ex.ms = Math.round(performance.now() - t0);
      ex.failed = `${(e as Error).name}: ${(e as Error).message}`;
      steps.push(`연결 실패 ✕ ${ex.failed}`);
      throw e;
    } finally {
      o.onChange?.();
    }
  };

  // 서버 메시지를 error.message 에 넣는 apiClient 흉내
  const beforeError = o.serverMessage
    ? [
        async (error: HTTPError) => {
          const body = await error.response.clone().json().catch(() => null) as { message?: unknown } | null;
          if (typeof body?.message === 'string') error.message = body.message;
          return error;
        },
      ]
    : [];
  const kyInstance = ky.create({ hooks: { beforeError }, prefixUrl: `${origin}${o.settings.stripPrefix}`, fetch: tracedFetch, timeout: timeoutsFor(o.mode).ky + (o.delayMs ?? 0), retry: 0 });
  const clientFn = Object.assign(
    (...a: unknown[]) => (a.length && (typeof a[0] === 'string' || a[0] instanceof URL || a[0] instanceof Request) ? (kyInstance as (...x: unknown[]) => unknown)(...a) : kyInstance),
    kyInstance,
  );
  /** 프로젝트의 apiClient 모듈 자리 (import 방식이 무엇이든 ky 인스턴스를 돌려준다) */
  const clientModule = new Proxy({} as Record<string, unknown>, { get: (_t, k) => (k === '__esModule' ? true : k === 'then' ? undefined : clientFn) });
  return { exchanges, tracedFetch, kyInstance, clientModule };
}
