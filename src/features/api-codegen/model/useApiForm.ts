import { useEffect, useMemo, useRef, useState } from 'react';
import { type ApiInput, buildSpec, type ParamRow, parseExample, parseUrl, prefixMissing, toRelativePath } from '@/entities/api';
import { analyzeApiUrl, type AnalyzeReport } from './analyze';
import { STALE_PRESETS } from './constants';
import { hintOf } from './hints';
import type { ApiFormProps } from './types';

/**
 * API 입력 폼의 상태와 동작 — 값 바꾸기 · URL 분석 · 파라미터 행 편집 · JSON 정렬 · 화면용 계산값.
 * 섹션 컴포넌트(ui/sections)는 이 훅이 돌려준 모델(ApiFormModel)만 받아 그린다.
 */
export function useApiForm({ value: v, onChange: emit, settings, onSettingsChange }: ApiFormProps) {
  /** 이 폼이 마지막으로 내보낸 값 — 예시 · 프리셋 · 쌓인 API 를 불러온 것과 구분한다 */
  const emitted = useRef(v);
  const onChange = (next: ApiInput) => {
    emitted.current = next;
    emit(next);
  };
  const set = <K extends keyof ApiInput>(k: K, val: ApiInput[K]) => onChange({ ...v, [k]: val });
  const isMutation = v.purpose === 'mutation';
  const parsed = useMemo(() => parseUrl(v.url), [v.url]);
  const rel = toRelativePath(parsed.path, settings.stripPrefix);

  /** URL 분석 결과 — 분석한 주소 그대로일 때만 보여 준다 */
  const [analysis, setAnalysis] = useState<{ url: string; report: AnalyzeReport } | null>(null);

  /** URL 에서 메서드 · 파라미터 · 함수명 · 도메인을 채운다 (기존 행은 유지, 규칙은 analyze.ts) */
  // 마지막으로 분석한 주소 — 주소 칸을 고친 뒤 분석해도 "자동으로 만든 이름"인지 판단하려고 기억한다
  const lastAnalyzed = useRef(v.url);
  // 밖에서 불러온 입력이면 그 주소가 기준 (고른 용도를 이전 API 것으로 보지 않게)
  useEffect(() => {
    if (emitted.current === v) return;
    emitted.current = v;
    lastAnalyzed.current = v.url;
  }, [v]);
  const analyzeUrl = (raw = v.url) => {
    const { next, report } = analyzeApiUrl(v, raw, settings.stripPrefix, [lastAnalyzed.current, v.url]);
    lastAnalyzed.current = next.url;
    onChange(next);
    setAnalysis({ url: next.url, report });
  };

  const setParam = (id: string, patch: Partial<ParamRow>) =>
    set('params', v.params.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const moveParam = (id: string, dir: -1 | 1) => {
    const i = v.params.findIndex((p) => p.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= v.params.length) return;
    const next = [...v.params];
    [next[i], next[j]] = [next[j], next[i]];
    set('params', next);
  };

  const formatJson = (k: 'responseExample' | 'bodyExample') => {
    const r = parseExample(v[k]);
    if (r.ok) set(k, JSON.stringify(r.value, null, 2));
  };

  const h = hintOf(v);
  const staleIsPreset = STALE_PRESETS.some((s) => s.value === v.staleTime && s.value !== '__custom');
  const unknownPathParams = parsed.pathParams.filter((n) => !v.params.some((p) => p.name === n));

  /** 설정한 prefix 가 이 주소에 없음 → 요청 주소가 prefix + 주소가 된다 */
  const prefixNotInUrl = !!v.url.trim() && prefixMissing(parsed.path, settings.stripPrefix);
  const clearPrefix = onSettingsChange ? () => onSettingsChange({ ...settings, stripPrefix: '' }) : undefined;

  /** 무한 스크롤: 자동으로 고른 다음 페이지 판단식 · 경고 (입력 칸 placeholder · 안내용) */
  const infiniteAuto = useMemo(() => {
    if (!v.infinite) return undefined;
    const s = buildSpec({ ...v, infiniteNext: '' }, settings, 4);
    return { next: s.infinite?.next ?? '', how: s.infinite?.how ?? '', warnings: s.warnings.filter((w) => w.startsWith('무한 스크롤')) };
  }, [v, settings]);

  return { infiniteAuto, prefixNotInUrl, clearPrefix, v, settings, onChange, set, isMutation, parsed, rel, analysis, setAnalysis, analyzeUrl, setParam, moveParam, formatJson, h, staleIsPreset, unknownPathParams };
}

export type ApiFormModel = ReturnType<typeof useApiForm>;
