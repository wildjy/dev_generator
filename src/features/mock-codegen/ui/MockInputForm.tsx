import { useEffect, useRef, useState } from 'react';
import { type ApiInput, apiItemKey, camelCase, loadApiStack } from '@/entities/api';
import { STORAGE_KEY } from '@/shared/config/storage';
import { loadRaw, onSaved, remove } from '@/shared/lib/io';
import { stripOrigin } from '@/shared/lib/url';
import { MethodPill, Notice, Section, Toggle, ToolButton } from '@/shared/ui';
import { addDomainOf, domainOf, freshenApis } from '../model/defaults';
import type { MockInput, MockSettings } from '../model/types';

const has = (list: ApiInput[], a: ApiInput) => list.some((x) => apiItemKey(x) === apiItemKey(a));

/** 목 데이터 · 테스트 입력 — ① 시험할 API 고르기 */
export function MockInputForm({ value: v, onChange }: { value: MockInput; onChange: (next: MockInput) => void; settings: MockSettings }) {
  const [stack, setStack] = useState<ApiInput[]>(loadApiStack);
  const latest = useRef({ v, onChange });
  latest.current = { v, onChange };

  useEffect(() => {
    /** 쌓인 API 를 다시 읽고, 다른 단계에서 들고 온 API 가 있으면 그 도메인을 고른다 */
    const refresh = () => {
      const list = loadApiStack();
      setStack(list);
      const key = loadRaw<string>(STORAGE_KEY.mockTest.pick, '');
      if (key) remove(STORAGE_KEY.mockTest.pick);
      const { v: cur, onChange: change } = latest.current;
      const fresh = freshenApis(cur, list);
      const next = key ? addDomainOf(fresh, key, list) : fresh;
      if (next !== cur) change(next);
    };
    refresh();
    const offs = [STORAGE_KEY.mockTest.pick, STORAGE_KEY.apiQuery.stack].map((k) => onSaved(k, refresh));
    return () => offs.forEach((off) => off());
  }, []);

  // 고른 API 는 실제로 쓰는 값으로 (이름이 같은 예시를 불러오면 쌓인 것과 주소가 다를 수 있다). 예시는 쌓인 목록에 없어도 보인다
  const all = [...stack.map((a) => v.apis.find((x) => apiItemKey(x) === apiItemKey(a)) ?? a), ...v.apis.filter((a) => !has(stack, a))];
  const domains = [...new Set(all.map(domainOf))];
  const put = (list: ApiInput[], on: boolean) => onChange({ apis: on ? [...v.apis, ...list.filter((a) => !has(v.apis, a))] : v.apis.filter((a) => !has(list, a)) });

  return (
    <Section step={1} title="시험할 API" desc="고른 API 의 목 응답과 테스트를 만듭니다. 값은 1단계의 응답 예시 · 요청 값 예시를 씁니다.">
      {!all.length ? (
        <Notice items={['쌓인 API 가 없습니다. 1단계에서 API 를 출력해 쌓거나 위 "예시" 를 불러오세요.']} />
      ) : (
        <div className="flex flex-col gap-5">
          {domains.map((d) => {
            const list = all.filter((a) => domainOf(a) === d);
            const on = list.filter((a) => has(v.apis, a)).length;
            return (
              <div key={d} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semi">
                    {d} <span className="text-2xs text-gray-500">{`${on} / ${list.length}개`}</span>
                  </span>
                  <ToolButton onClick={() => put(list, on < list.length)}>{on < list.length ? '모두 고르기' : '모두 빼기'}</ToolButton>
                </div>
                {list.map((a) => (
                  <label key={apiItemKey(a)} className="flex cursor-pointer items-center gap-2 rounded-lg border border-grayBlue-200 px-3 py-2">
                    <Toggle size="sm" checked={has(v.apis, a)} onChange={(e) => put([a], e.target.checked)} aria-label={`${camelCase(a.fnName)} 고르기`} />
                    <MethodPill method={a.method} />
                    <span className="flex min-w-0 flex-col">
                      <code className="break-all font-mono text-xs font-semi">{camelCase(a.fnName)}</code>
                      <span className="break-all text-2xs text-gray-500">{[stripOrigin(a.url.replace(/^[A-Z]+\s+/, '')).split('?')[0], a.description.trim(), !has(stack, a) && '예시'].filter(Boolean).join(' · ')}</span>
                    </span>
                  </label>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}
