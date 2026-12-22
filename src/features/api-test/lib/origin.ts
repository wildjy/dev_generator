/**
 * 오류가 난 곳 — 코드 · 보낸 값 · 서버 · 연결 중 어디인지와 그 근거.
 * 던져진 오류 종류가 아니라 실제로 오간 요청 · 응답으로 정하고, 보낸 요청은 API 정보(Swagger · 1단계 입력)와 비교해 함께 알려 준다.
 */
import type { ApiInput, Spec } from '@/entities/api';
import type { ErrorInfo, ErrorSource, Exchange } from '../model/types';
import { checkPathParams, checkRequest, type RequestIssue } from './check';

const MESSAGE_KEYS = ['message', 'msg', 'detail', 'error_description', 'error', 'title', 'reason'];
const BODY_LIMIT = 300;

/** 서버가 보낸 오류 본문에서 사람이 읽을 문구 — JSON 의 message 등, 짧은 글자는 그대로, HTML 은 없음 */
export function serverMessageOf(body: string | undefined): string | undefined {
  const text = body?.trim();
  if (!text || text.startsWith('<')) return undefined;
  const pick = (v: unknown, depth = 0): string | undefined => {
    if (typeof v === 'string') return v.trim() || undefined;
    if (Array.isArray(v)) return v.map((x) => pick(x, depth + 1)).filter(Boolean).slice(0, 3).join(' / ') || undefined;
    if (!v || typeof v !== 'object' || depth > 2) return undefined;
    for (const k of MESSAGE_KEYS) {
      const m = pick((v as Record<string, unknown>)[k], depth + 1);
      if (m) return m;
    }
    return undefined;
  };
  let found: string | undefined;
  try {
    found = pick(JSON.parse(text));
  } catch {
    found = text;
  }
  return found && found.length > BODY_LIMIT ? `${found.slice(0, BODY_LIMIT)}…` : found;
}

/** 보낸 요청(경로 · 쿼리 · 본문)에서 API 정보와 다른 칸 */
function requestIssues(input: ApiInput, spec: Spec, ex: Exchange): RequestIssue[] {
  const url = new URL(ex.url);
  return [...checkPathParams(spec, url), ...checkRequest(input, spec, url, ex.reqBody)];
}

const byStatus = (status: number): Pick<ErrorSource, 'origin' | 'reason' | 'check'> => {
  if (status >= 500)
    return [502, 503, 504].includes(status)
      ? { origin: 'server', reason: `서버 앞단(게이트웨이 · 프록시)이 답했습니다 (${status}). 뒤쪽 서버가 꺼졌거나 바쁜 경우가 많습니다.`, check: '잠시 뒤 다시 실행하고, 계속되면 서버 담당자에게 알리세요.' }
      : { origin: 'server', reason: `서버가 요청을 받은 뒤 처리하다 실패했습니다 (${status}).`, check: '서버 로그가 필요합니다. 아래 요청 · 응답을 서버 담당자에게 전달하세요.' };
  if (status === 401) return { origin: 'request', reason: '서버가 로그인 정보가 없거나 만료됐다고 답했습니다 (401).', check: '인증 헤더 · 쿠키를 넣고 다시 실행하세요.' };
  if (status === 403) return { origin: 'request', reason: '서버가 권한이 없다고 답했습니다 (403).', check: '이 계정에 권한이 있는지 확인하세요.' };
  if (status === 404) return { origin: 'request', reason: '서버가 주소 또는 데이터를 찾지 못했다고 답했습니다 (404).', check: '경로 파라미터 값의 데이터가 있는지, 서버 주소 · prefix 설정이 맞는지 확인하세요.' };
  if (status === 405) return { origin: 'request', reason: '서버가 이 주소에서 이 메서드를 받지 않는다고 답했습니다 (405).', check: '1단계의 메서드 · 주소를 확인하세요.' };
  if (status === 408 || status === 429)
    return { origin: 'server', reason: status === 429 ? '서버가 요청이 너무 많다고 막았습니다 (429).' : '서버가 요청을 기다리다 끊었습니다 (408).', check: '잠시 뒤 다시 실행하세요.' };
  if (status < 400) return { origin: 'request', reason: `서버가 다른 주소로 옮기라고 답했습니다 (${status}). 로그인 페이지로 보내는 경우가 많습니다.`, check: '로그인 상태와 응답 헤더의 location 을 확인하세요.' };
  return { origin: 'request', reason: `서버가 보낸 값을 받아들이지 않았습니다 (${status}).`, check: '서버 메시지와 보낸 값을 확인하세요.' };
};

/** 오류 + 마지막 요청 · 응답 → 난 곳 */
export function traceOrigin(error: Pick<ErrorInfo, 'name' | 'message' | 'category'>, ex: Exchange | undefined, input: ApiInput, spec: Spec): ErrorSource {
  // 요청이 나가지 않음
  if (!ex)
    return /invalid url|failed to (parse|construct)|header/i.test(error.message)
      ? { origin: 'request', reason: '서버 주소나 헤더 값이 올바르지 않아 요청을 만들지 못했습니다.', check: '서버 주소 · 헤더 입력을 확인하세요.' }
      : { origin: 'code', reason: '요청이 서버로 나가기 전에 코드에서 멈췄습니다. 서버와 관계없습니다.', check: '아래 오류 메시지와 생성 코드를 확인하세요.' };
  // 응답을 받지 못함
  // 게이트가 직접 알려 준 이유(토큰 만료 → 새로고침 등)는 그대로 보여 준다
  const gate = ex.status === undefined ? error.message.match(/^게이트: (.+)/s)?.[1] : undefined;
  if (gate) return { origin: 'connection', reason: `게이트가 서버의 답을 받지 못했습니다 — ${gate}`, check: '위 이유를 확인하세요. 서버가 보낸 오류가 아닙니다.' };
  if (ex.status === undefined)
    return error.category === 'timeout' || error.category === 'runner'
      ? { origin: 'connection', reason: '요청은 보냈지만 제한 시간 안에 서버의 답이 오지 않았습니다.', check: '서버가 느리거나 멈췄는지 확인하세요.' }
      : { origin: 'connection', reason: '서버의 답을 받지 못했습니다. 서버가 보낸 오류가 아닙니다.', check: '서버 주소 · 네트워크 · 게이트 실행 여부(직접 연결이면 CORS)를 확인하세요.' };

  const issues = requestIssues(input, spec, ex);
  if (ex.status < 200 || ex.status >= 300) {
    const base = byStatus(ex.status);
    // 서버 오류여도 보낸 값이 문서와 다르면 그것부터 — 서버가 값 검사 없이 500 을 내는 경우
    const check = ex.status >= 500 && issues.length ? '보낸 값이 문서와 다른 칸이 있습니다. 먼저 고쳐 다시 실행하고, 그래도 같으면 서버 담당자에게 전달하세요.' : base.check;
    return { ...base, check, issues, serverMessage: serverMessageOf(ex.resBody) };
  }
  // 2xx 인데 실패 — 응답 형식이 다르거나, 받은 뒤 코드가 멈춤
  if (error.category === 'parse')
    return { origin: 'server', reason: ex.resBody?.trim() ? `서버가 성공(${ex.status})으로 답했지만 본문이 JSON 이 아닙니다.` : `서버가 성공(${ex.status})으로 답했지만 본문이 비어 있습니다.`, check: ex.resBody?.trim() ? '아래 응답 본문을 확인하세요. HTML 이면 로그인 페이지일 수 있습니다.' : '원래 본문이 없는 API 면 1단계의 응답을 "응답 없음 — void" 로 바꾸고, 아니면 서버 담당자에게 알리세요.', issues };
  if (error.category === 'timeout' || error.category === 'runner') return { origin: 'connection', reason: '응답이 제한 시간 안에 끝나지 않았습니다.', check: '서버 응답 속도를 확인하세요.' };
  return { origin: 'code', reason: `서버는 정상(${ex.status})으로 답했고, 받은 값을 처리하는 코드에서 멈췄습니다.`, check: '1단계의 응답 예시 · 공통 래퍼 설정이 아래 실제 응답과 같은지 확인하세요.', issues };
}
