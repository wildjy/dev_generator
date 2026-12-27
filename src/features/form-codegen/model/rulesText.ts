/** 값 규칙 ↔ 한 줄 글자 (입력칸 표에서 고치기 쉽게) — 예: "min=0 max=100 int maxLength=50 pattern=^[A-Z]+$ format=email" */
import type { ValueRules } from '@/entities/api';

const NUM_KEYS = ['min', 'max', 'minLength', 'maxLength', 'minItems', 'maxItems', 'maxMb'] as const;

export function rulesToText(r: ValueRules): string {
  const out: string[] = [];
  for (const k of NUM_KEYS) if (r[k] !== undefined) out.push(`${k}=${r[k]}`);
  if (r.exclusiveMin) out.push('exclusiveMin');
  if (r.exclusiveMax) out.push('exclusiveMax');
  if (r.integer) out.push('int');
  if (r.format) out.push(`format=${r.format}`);
  if (r.accept) out.push(`accept=${r.accept}`);
  if (r.pattern) out.push(`pattern=${r.pattern}`);
  return out.join(' ');
}

/** 모르는 낱말은 버린다. pattern 은 줄 끝까지(공백 포함) */
export function textToRules(text: string): ValueRules {
  const r: ValueRules = {};
  let rest = text.trim();
  const p = rest.match(/(?:^|\s)pattern=(.*)$/);
  if (p) {
    r.pattern = p[1].trim() || undefined;
    rest = rest.slice(0, p.index).trim();
  }
  for (const tok of rest.split(/\s+/).filter(Boolean)) {
    const [k, v] = tok.split('=');
    if ((NUM_KEYS as readonly string[]).includes(k) && v !== undefined && v !== '' && Number.isFinite(Number(v))) r[k as (typeof NUM_KEYS)[number]] = Number(v);
    else if (k === 'int' || k === 'integer') r.integer = true;
    else if (k === 'exclusiveMin') r.exclusiveMin = true;
    else if (k === 'exclusiveMax') r.exclusiveMax = true;
    else if (k === 'format' && v) r.format = v;
    else if (k === 'accept' && v) r.accept = v;
  }
  return r;
}
