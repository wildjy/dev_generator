/**
 * 기간 · 날짜 파라미터 이름 읽기 — createdFrom · modifiedAfter · endDate · stDt.
 * 2단계 입력칸(날짜 칸 · 라벨 · 보내는 시각)과 목 서버의 거르기가 같은 규칙을 쓴다.
 */
import type { FormField } from '../model/form.types';
import type { ParamRow } from '../model/types';

export const START_WORDS = new Set(['from', 'start', 'begin', 'since', 'after', 'min', 'gte', 'gt']);
export const END_WORDS = new Set(['to', 'end', 'until', 'before', 'max', 'lte', 'lt']);
/** 줄임말은 날짜 낱말과 함께일 때만 (stDt · bgnDe · edDt) */
const SHORT_START = new Set(['st', 'str', 'strt', 'bgn', 'fr', 'frm']);
const SHORT_END = new Set(['ed', 'en']);
export const DATE_WORDS = new Set(['date', 'at', 'day', 'dt', 'de', 'time', 'datetime', 'ymd']);

export const nameWords = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** 뜻이 같은 낱말 — modifiedAfter 는 updatedAt 을 본다 */
const SAME: { words: string[]; label: string }[] = [
  { words: ['updated', 'modified', 'changed', 'edited', 'update', 'mod', 'upd'], label: '수정일' },
  { words: ['created', 'registered', 'written', 'create', 'reg', 'crt'], label: '등록일' },
  { words: ['ordered', 'order'], label: '주문일' },
  { words: ['paid', 'payment'], label: '결제일' },
  { words: ['published', 'released', 'release'], label: '공개일' },
];
/** 그 낱말과 뜻이 같은 것 모두 (자기가 맨 앞) */
export const sameWords = (w: string): string[] => [w, ...(SAME.find((x) => x.words.includes(w))?.words.filter((x) => x !== w) ?? [])];

/** 날짜 낱말의 한국어 (modified → 수정일), 모르면 undefined */
export const sameLabel = (w: string): string | undefined => SAME.find((x) => x.words.includes(w))?.label;

/** 이름의 기간 — 시작 · 끝, 날짜 낱말을 뺀 나머지 */
export function periodOf(name: string): { edge: 'start' | 'end'; word: string; base: string[]; dated: boolean } | null {
  const ws = nameWords(name);
  const dated = ws.some((w) => DATE_WORDS.has(w));
  const start = ws.find((w) => START_WORDS.has(w) || (dated && SHORT_START.has(w)));
  const end = ws.find((w) => END_WORDS.has(w) || (dated && SHORT_END.has(w)));
  const word = start ?? end;
  if (!word) return null;
  return { edge: start ? 'start' : 'end', word, dated, base: ws.filter((w) => w !== word && !DATE_WORDS.has(w) && w !== 'range' && w !== 'period' && w !== 'search') };
}

/**
 * 조회 조건의 기간 칸 — 문서가 날짜라고 밝힌 것만 (format · ISO 8601 · YYYY-MM-DD).
 * 이름만으로는 정하지 않는다: 20261201 처럼 다른 표기를 받는 서버에 틀린 값을 보내게 된다.
 */
export function dayParam(p: Pick<ParamRow, 'name' | 'type' | 'desc' | 'enum' | 'rules'>): { sendAs?: FormField['sendAs']; label: string } | null {
  const period = p.type === 'string' && !p.enum?.length ? periodOf(p.name) : null;
  if (!period) return null;
  const desc = p.desc ?? '';
  const iso = /ISO[ -]?8601|RFC[ -]?3339/i.test(desc);
  const clock = /T?HH:mm/i.test(desc);
  const timed = p.rules?.format === 'date-time' || clock || (iso && /\btime\b|date-?time|timestamp|시각|시간|일시/i.test(desc));
  if (!timed && !iso && p.rules?.format !== 'date' && !/YYYY-MM-DD/i.test(desc)) return null;
  // 'YYYY-MM-DD HH:mm' 처럼 T 가 없는 표기는 바꿔 보낼 수 없다 — 글자 칸으로 둔다
  if (clock && !/T'?HH:mm/i.test(desc)) return null;
  const what = SAME.find((x) => period.base.some((b) => x.words.includes(b)))?.label ?? (period.base.length ? period.base.join(' ') : '기간');
  // 표기에 시간대(Z · XXX)가 없으면 시간대 없이
  const local = clock && !/HH:mm(:ss)?(\.S+)?'?(Z|X)/i.test(desc);
  return { label: `${what} ${period.edge === 'start' ? '시작' : '끝'}`, sendAs: timed ? (local ? `${period.edge}Local` : period.edge) : undefined };
}

/** 개발용 응답 지연 파라미터 — 검색 조건이 아니다 (선택 값이고 숫자일 때만. 배송 지연 같은 업무 값은 설명으로 거른다) */
export function isDelayParam(p: Pick<ParamRow, 'name' | 'type' | 'desc' | 'required'>): boolean {
  if (p.required || p.type !== 'number' || !/^(_?delay|delay_?ms|response_?delay|latency|simulate_?delay|sleep)$/i.test(p.name)) return false;
  return !p.desc?.trim() || /artificial|simulat|respon|latency|millisecond|\bms\b|응답|밀리초|테스트|시험/i.test(p.desc);
}
