import { useMemo, useState } from 'react';
import { type ApiInput, defaultApiInput } from '@/entities/api';
import { type OpenApiDoc, type Operation, readOpenApi, toApiInput, uniqueFnNames } from '@/features/swagger-import';
import { STORAGE_KEY, type SwaggerSource } from '@/shared/config/storage';
import { loadRaw } from '@/shared/lib/io';

/** 출처의 받아 둔 문서 — 주소별 저장, 없으면 예전 방식(연결 정보별 하나) */
function loadSourceDoc(src: SwaggerSource): OpenApiDoc | null {
  const raw = (src.specUrl && loadRaw<unknown>(STORAGE_KEY.swagger.doc(src.profileId, src.specUrl), null)) || loadRaw<unknown>(STORAGE_KEY.swagger.doc(src.profileId), null);
  try {
    return raw ? readOpenApi(raw) : null;
  } catch {
    return null;
  }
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

  // 쌓기 목록은 작업 공간이 저장소에 바로 저장하므로 그릴 때마다 읽는다 (값이 바뀌면 다시 그려짐)
  const stack = loadRaw<ApiInput[]>(STORAGE_KEY.apiQuery.stack, []);
  const stackedFrom = new Set(stack.map((s) => s.schema?.from).filter(Boolean));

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
    const base = { ...defaultApiInput(), ...loadRaw<Partial<ApiInput>>(STORAGE_KEY.swagger.base, {}) };
    const conv = toApiInput(doc, op, base, { unwrapKey: source.unwrapKey });
    uniqueFnNames([conv.input], stack.map((s) => s.fnName));
    setNotes(conv.notes.length ? { key: op.key, items: conv.notes } : null);
    onChange(conv.input);
  };

  return { source, doc, q, setQ, filtered, stackedFrom, currentKey, select, notes: notes && notes.key === currentKey ? notes.items : [] };
}
