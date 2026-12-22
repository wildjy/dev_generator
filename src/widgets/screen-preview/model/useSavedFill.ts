import { useEffect, useReducer, useState } from 'react';
import { STORAGE_KEY } from '@/shared/config/storage';
import { onSaved } from '@/shared/lib/io';

/**
 * API 테스트 저장값으로 입력칸 채우기 — 상태 · 폼 · UI 컴포넌트 미리 보기가 같이 쓴다.
 * fill = 켜고 끄기, seq = API 테스트에서 저장값이 바뀔 때마다 늘어남 (다시 읽기용 useMemo 의존값)
 */
export function useSavedFill() {
  const [fill, setFill] = useState(true);
  const [seq, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => onSaved(STORAGE_KEY.tester.values, bump), []);
  return { fill, setFill, seq };
}
