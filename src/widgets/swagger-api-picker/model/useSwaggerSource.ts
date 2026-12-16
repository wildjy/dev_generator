import { useEffect, useMemo, useReducer, useState } from 'react';
import { type ApiInput, defaultApiInput } from '@/entities/api';
import { type OpenApiDoc, type Operation, readOpenApi, toApiInput, uniqueFnNames } from '@/features/swagger-import';
import { stackNeeds } from '@/features/api-codegen';
import { STORAGE_KEY, type SwaggerSource } from '@/shared/config/storage';
import { loadRaw, onSaved } from '@/shared/lib/io';

/** 출처의 받아 둔 문서 — 주소별 저장, 없으면 예전 방식(연결 정보별 하나) */
function loadSourceDoc(src: SwaggerSource): OpenApiDoc | null {
  const raw = (src.specUrl && loadRaw<unknown>(STORAGE_KEY.swagger.doc(src.profileId, src.specUrl), null)) || loadRaw<unknown>(STORAGE_KEY.swagger.doc(src.profileId), null);
  try {
    return raw ? readOpenApi(raw) : null;
  } catch {
    return null;
  }
}

/** API 하나를 Swagger 연결과 같은 방식으로 입력값으로 */
const convert = (doc: OpenApiDoc, op: Operation, src: SwaggerSource) =>
  toApiInput(doc, op, { ...defaultApiInput(), ...loadRaw<Partial<ApiInput>>(STORAGE_KEY.swagger.base, {}) }, { unwrapKey: src.unwrapKey });

/** 문서의 API 마다 변환했을 때의 함수명 (문서별 한 번만 계산) */
const fnNameCache = new WeakMap<OpenApiDoc, Map<string, string>>();
function opFnNames(doc: OpenApiDoc, src: SwaggerSource): Map<string, string> {
  let m = fnNameCache.get(doc);
  if (!m) {
    m = new Map();
    for (const op of doc.ops) {
      try {
        m.set(op.key, convert(doc, op, src).input.fnName);
      } catch {
        /* 변환 못 하는 API 는 건너뜀 */
      }
    }
    fnNameCache.set(doc, m);
  }
  return m;
}

/**
 * 함수명으로 Swagger 문서(마지막으로 연결한 문서)의 API 찾기 — 쌓인 API 가 필요로 하는 API "불러오기".
 * 어떤 문서든 같은 방식: 문서의 API 를 Swagger 연결과 똑같이 변환한 함수명이 같으면 그 API.
 */
export function findSwaggerApi(name: string): ApiInput | null {
  const source = loadRaw<SwaggerSource | null>(STORAGE_KEY.swagger.source, null);
  const doc = source ? loadSourceDoc(source) : null;
  if (!source || !doc) return null;
  const names = opFnNames(doc, source);
  const op = doc.ops.find((o) => names.get(o.key) === name);
  return op ? convert(doc, op, source).input : null;
}

/**
 * Swagger 연결 화면에서 마지막으로 "API 연동" 에 쌓은 문서를 읽어 API 목록과 고르기 동작을 만든다.
 * 고른 API 가 이미 쌓여 있으면 쌓인 값(고친 함수명 등)을, 아니면 Swagger 연결과 같은 방식으로 변환한 값을 입력창에 넣는다.
 */
export function useSwaggerSource(value: ApiInput, onChange: (next: ApiInput) => void) {
  const [source] = useState(() => loadRaw<SwaggerSource | null>(STORAGE_KEY.swagger.source, null));
  const doc = useMemo(() => (source ? loadSourceDoc(source) : null), [source]);
  const [q, setQ] = useState('');
  const [notes, setNotes] = useState<{ key: string; items: string[] } | null>(null);

  // 쌓기 목록은 작업 공간이 저장소에 저장한다 — 그릴 때마다 읽고, 저장되면 다시 그린다 (✓ · ⚠ 표시가 출력 직후 바로 맞게)
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  useEffect(() => onSaved(STORAGE_KEY.apiQuery.stack, redraw), []);
  const stack = loadRaw<ApiInput[]>(STORAGE_KEY.apiQuery.stack, []);
  const stackedFrom = new Set(stack.map((s) => s.schema?.from).filter(Boolean));
  /** 쌓인 API 가 필요로 하는 API — 드롭다운에 ⚠ 표시 · 맨 위로 (API key → 필수 여부) */
  const needs = stackNeeds(stack);
  const needOf = new Map<string, boolean>();
  if (doc && source && needs.length) {
    const names = opFnNames(doc, source);
    for (const o of doc.ops) {
      const n = needs.find((x) => x.name === names.get(o.key));
      if (n) needOf.set(o.key, n.required);
    }
  }

  const filtered = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (doc?.ops ?? []).filter((o) => words.every((w) => `${o.method} ${o.path} ${o.summary} ${o.operationId} ${o.tag}`.toLowerCase().includes(w)));
  }, [doc, q]);

  const currentKey = value.schema?.from && doc?.ops.some((o) => o.key === value.schema?.from) ? value.schema.from : '';

  const select = (key: string) => {
    const op: Operation | undefined = doc?.ops.find((o) => o.key === key);
    if (!doc || !source || !op) return;
    const stacked = stack.find((s) => s.schema?.from === op.key);
    if (stacked) {
      setNotes(null);
      onChange(JSON.parse(JSON.stringify(stacked)));
      return;
    }
    const conv = convert(doc, op, source);
    uniqueFnNames([conv.input], stack.map((s) => s.fnName));
    setNotes(conv.notes.length ? { key: op.key, items: conv.notes } : null);
    onChange(conv.input);
  };

  return { needOf, source, doc, q, setQ, filtered, stackedFrom, currentKey, select, notes: notes && notes.key === currentKey ? notes.items : [] };
}
