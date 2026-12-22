/**
 * 메서드 ↔ 용도(조회 useQuery / 변경 useMutation) 규칙 — 화면 · URL 분석 · Swagger 변환 · 생성이 같이 쓴다.
 *  - GET 은 조회용만, PUT · PATCH · DELETE 는 변경용만
 *  - POST 만 둘 다 (검색 조건을 본문으로 받는 조회 API 가 있음) — 처음 값은 이름 · 설명 · 주소로 제안
 */
import type { ApiInput, HttpMethod, Purpose } from '../model/types';
import { words } from './naming';

/** 이 메서드로 고를 수 있는 용도 */
export const allowedPurposes = (method: HttpMethod): Purpose[] => (method === 'GET' ? ['query'] : method === 'POST' ? ['query', 'mutation'] : ['mutation']);

/** 고를 수 없는 용도면 메서드에 맞는 용도로 (POST 는 그대로) */
export const fitPurpose = (method: HttpMethod, purpose: Purpose): Purpose => {
  const ok = allowedPurposes(method);
  return ok.includes(purpose) ? purpose : ok[0];
};

/** 저장된 입력 바로잡기 — 예전에 "PUT + 조회용" 처럼 저장한 값 */
export const fixPurpose = <T extends Pick<ApiInput, 'method' | 'purpose'>>(input: T): T => {
  const purpose = fitPurpose(input.method, input.purpose);
  return purpose === input.purpose ? input : { ...input, purpose };
};

const READ_VERBS = new Set(['search', 'find', 'query', 'inquiry', 'inquire', 'list', 'get', 'fetch', 'select', 'lookup', 'retrieve', 'filter', 'read', 'return']);
const WRITE_VERBS = new Set(['create', 'save', 'add', 'insert', 'register', 'update', 'upsert', 'modify', 'edit', 'change', 'set', 'reset', 'delete', 'remove', 'upload', 'import', 'send', 'apply', 'cancel', 'submit', 'approve', 'reject', 'sync', 'copy', 'move', 'issue', 'generate', 'post', 'put', 'patch', 'write', 'place', 'login', 'logout']);
/** 이름 끝에 오면 조회 (productSearch · orderList) */
const READ_TAILS = new Set(['search', 'find', 'query', 'inquiry', 'list', 'lookup', 'filter']);
/** list 로 끝나도 목록 조회가 아니라 데이터 이름인 것 (wish-list · check-list) */
const LIST_NOUNS = new Set(['wish', 'black', 'white', 'allow', 'deny', 'block', 'check', 'play', 'waiting']);

const KO_ACTION = /(조회|목록|검색|찾기|리스트)|(?:등록|저장|생성|추가|수정|변경|삭제|제거|취소|신청|승인|반려|발송|전송|발급|업로드|초기화|작성|적용|해제|복사)(?!일|자|된|한|순|번)/g;

/** 이름 하나(함수명 · 경로 조각) → 용도. 알 수 없으면 undefined */
function purposeOfName(name: string): Purpose | undefined {
  const w = words(name).map((x) => x.toLowerCase());
  if (!w.length) return undefined;
  if (WRITE_VERBS.has(w[0])) return 'mutation';
  const last = w[w.length - 1];
  if (last === 'list' && LIST_NOUNS.has(w[w.length - 2])) return undefined;
  return READ_VERBS.has(w[0]) || READ_TAILS.has(last) ? 'query' : undefined;
}

/** 설명 → 용도. 한국어는 마지막 동작 낱말로 판단한다 ("검색어 저장" = 변경, "변경 이력 조회" = 조회). 괄호 안은 보충 설명이라 뺀다 */
function purposeOfText(text: string): Purpose | undefined {
  const t = text.replace(/\([^)]*\)/g, ' ');
  const ko = [...t.matchAll(KO_ACTION)].pop();
  if (ko) return ko[1] ? 'query' : 'mutation';
  const w = words(t).map((x) => x.toLowerCase());
  const is = (set: Set<string>, x = '') => set.has(x) || set.has(x.replace(/s$/, ''));
  if (is(WRITE_VERBS, w[0])) return 'mutation';
  return is(READ_VERBS, w[0]) || w.some((x) => is(READ_TAILS, x)) ? 'query' : undefined;
}

/** 경로의 마지막 고정 조각 — /products/search/{type} → search, /selectOrders.do → selectOrders */
const lastSegment = (path: string) =>
  path
    .split('/')
    .filter((s) => s && !/^\{.*\}$/.test(s) && !s.startsWith(':'))
    .pop()
    ?.replace(/\.\w+$/, '') ?? '';

/** 메서드에 맞는 용도 제안. POST 는 함수명 → 설명 → 주소 순서로 보고, 조회라는 단서가 없으면 변경 */
export function suggestPurpose(method: HttpMethod, from: { path?: string; fnName?: string; description?: string } = {}): Purpose {
  const ok = allowedPurposes(method);
  if (ok.length === 1) return ok[0];
  return purposeOfName(from.fnName ?? '') ?? purposeOfText(from.description ?? '') ?? purposeOfName(lastSegment(from.path ?? '')) ?? 'mutation';
}
