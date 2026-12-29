/**
 * 조회(useQuery) 옵션 규칙 — 1단계 훅 · L1 화면(2 · 3단계의 useQuery 직접 호출) · 시험 화면이 같이 쓴다.
 * 창 포커스 · 재연결 · 재마운트의 재조회는 모두 staleTime 이 정하므로 refetchOnMount · refetchOnReconnect 는 따로 두지 않는다.
 */
import type { Arg, Spec } from '../model/spec.types';
import type { ApiInput } from '../model/types';

/** 추가 enabled 조건 인자 (1단계 enabledBy) — 훅의 필수 인자 뒤에 붙는다 */
export const enabledArgs = (s: Spec): Arg[] => (s.enabledBy ? [{ name: s.enabledBy, type: s.enabledByType, optional: false }] : []);

/** 추가 enabled 조건의 시험 값 (요청이 나가게) — 글자 'test' · 참/거짓 true */
export const enabledSample = (s: Spec): string | boolean => (s.enabledByType === 'boolean' ? true : 'test');

/** React Query 의 기본 캐시 보관 시간 (gcTime) */
const DEFAULT_GC = 1000 * 60 * 5;

/** ms 식(1000 * 60 * 5 · Infinity) → 숫자. 곱셈이 아닌 식은 undefined */
export function msOf(expr: string): number | undefined {
  const t = expr.trim();
  if (t === 'Infinity') return Infinity;
  if (!/^[\d_.]+(\s*\*\s*[\d_.]+)*$/.test(t)) return undefined;
  const n = t.split('*').reduce((a, x) => a * Number(x.replace(/_/g, '')), 1);
  return Number.isNaN(n) ? undefined : n;
}

/** ms → "5분" 처럼 (딱 떨어지는 가장 큰 단위) */
export function durationText(ms: number): string {
  for (const [unit, label] of [[86400000, '일'], [3600000, '시간'], [60000, '분'], [1000, '초']] as const) if (ms >= unit && ms % unit === 0) return `${ms / unit}${label}`;
  return `${ms}ms`;
}

const STALE_COMMENTS: Record<string, string> = {
  '0': '항상 stale → 매번 최신 데이터 요청',
  '1000 * 60': '1분 동안 fresh',
  '1000 * 60 * 5': '5분 동안 fresh',
  '1000 * 60 * 10': '10분 동안 fresh',
  '1000 * 60 * 60': '1시간 동안 fresh',
  '1000 * 60 * 60 * 12': '12시간 동안 fresh',
  '1000 * 60 * 60 * 24': '24시간 동안 fresh (잘 안 바뀌는 값)',
  Infinity: '한 번 받으면 다시 요청하지 않음',
};

const gcComment = (expr: string) => {
  const ms = msOf(expr);
  if (ms === undefined) return '';
  if (ms === Infinity) return '화면을 떠나도 캐시를 지우지 않음 (새로 고침 전까지)';
  return ms === 0 ? '화면을 떠나면 캐시를 바로 지움' : `화면을 떠난 뒤 ${durationText(ms)} 동안 캐시 보관`;
};

/** 고른 옵션 → `이름: 값` 과 설명 (고르지 않은 것은 빠진다 — QueryClient 전역 기본값을 따른다) */
export function queryOptionList(s: Spec): { code: string; note: string }[] {
  const out: { code: string; note: string }[] = [];
  const interval = msOf(s.refetchInterval);
  if (s.staleTime) out.push({ code: `staleTime: ${s.staleTime}`, note: STALE_COMMENTS[s.staleTime] ?? '' });
  if (s.gcTime) out.push({ code: `gcTime: ${s.gcTime}`, note: gcComment(s.gcTime) });
  if (s.refetchOnWindowFocus !== 'default') out.push({ code: `refetchOnWindowFocus: ${s.refetchOnWindowFocus}`, note: '다른 탭에서 돌아왔을 때 다시 요청할지 여부' });
  if (s.refetchInterval) out.push({ code: `refetchInterval: ${s.refetchInterval}`, note: interval ? `${durationText(interval)}마다 다시 조회 (탭이 가려지면 멈춤)` : '' });
  if (s.retry) out.push({ code: `retry: ${s.retry}`, note: s.retry === 'false' ? '실패해도 다시 요청하지 않음' : `실패하면 ${s.retry}번까지 다시 요청 (기본 3번)` });
  return out;
}

/** 한 줄 useQuery({ … }) 뒤에 이어 붙일 옵션 — `, staleTime: 0, retry: 1` (없으면 '') */
export const inlineQueryOptions = (s: Spec): string => queryOptionList(s).map((o) => `, ${o.code}`).join('');

/**
 * ky 의 자동 재시도 안내 — React Query 와 따로, ky 가 GET · PUT · DELETE 를 스스로 다시 보낸다 (ky 기본 retry: 2). POST · PATCH 는 보내지 않는다.
 * 조회는 retry 를 껐을 때만(그래도 다시 가므로), 변경은 useMutation 이 재시도하지 않아 한 번만 갈 것으로 알기 쉬우므로 늘 알린다.
 */
export function kyRetryNote(v: Pick<ApiInput, 'method' | 'retry' | 'purpose'>): string {
  if (!['GET', 'PUT', 'DELETE'].includes(v.method) || (v.purpose === 'query' && v.retry !== 'false')) return '';
  return `ky ${v.purpose === 'query' ? '도' : '는'} ${v.method} 요청이 실패하면(408 · 429 · 5xx · 네트워크 오류 등) 스스로 2번까지 더 보냅니다 — 한 번만 보내야 하면(횟수 차감 등) 공통 apiClient 에 retry: 0 이 있는지 확인하세요.`;
}

/** 고른 옵션이 뜻대로 되지 않는 경우 — 입력 화면 안내 */
export function queryOptionNotes(v: ApiInput): string[] {
  const out: string[] = [];
  const stale = msOf(v.staleTime);
  const gc = v.gcTime ? msOf(v.gcTime) : DEFAULT_GC;
  if (stale !== undefined && gc !== undefined && stale > gc)
    out.push(
      `화면을 떠나고 ${gc ? `${durationText(gc)}이 지나면` : '나면 바로'} 캐시가 지워져, staleTime 이 남아 있어도 다시 요청합니다${v.gcTime ? '' : ' (gcTime 기본 5분)'} — 다시 요청하면 안 되는 API 면 gcTime 도 staleTime 이상으로 정하세요.`,
    );
  const ky = kyRetryNote(v);
  if (ky) out.push(ky);
  if (v.refetchInterval && v.infinite) out.push('무한 스크롤 훅에서는 주기마다 불러온 페이지를 모두 다시 요청합니다.');
  return out;
}
