import { useEffect, useReducer, useState } from 'react';
import { STORAGE_KEY } from '@/shared/config/storage';
import { onSaved } from '@/shared/lib/io';

/** sessionStorage 의 미리 보기 임시 저장(L5 작성 중 값 · 마지막 검색 조건) 지우기 — 새로 만들 때 예전 값이 저장값을 덮지 않게 */
export const clearDrafts = () => {
  for (const k of Object.keys(sessionStorage)) if (/^(draft|last-search):/.test(k)) sessionStorage.removeItem(k);
};

/**
 * API 테스트 저장값으로 입력칸 채우기 — 상태 · 폼 · UI 컴포넌트 · 페이지 조립 미리 보기가 같이 쓴다.
 * fill = 켜고 끄기, seq = API 테스트에서 저장값이 바뀔 때마다 늘어남 (다시 읽기용 useMemo 의존값)
 */
export function useSavedFill() {
  const [fill, setFill] = useState(true);
  const [seq, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => onSaved(STORAGE_KEY.tester.values, bump), []);
  return { fill, setFill, seq };
}
