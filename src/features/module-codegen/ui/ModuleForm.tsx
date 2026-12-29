import { useState } from 'react';
import type { ModuleInput, ModuleSettings } from '../model/types';
import { FrameSection } from './FrameSection';
import { PageSection } from './PageSection';

/** 모듈 조립 입력 화면 — ① 페이지 · ② 레이아웃과 모듈 · ③ 메뉴와 공통 틀 */
export function ModuleForm({ value: v, onChange }: { value: ModuleInput; onChange: (n: ModuleInput) => void; settings: ModuleSettings }) {
  const [picked, setPicked] = useState('');
  // 예시 · 프리셋을 불러오면 페이지 id 가 바뀐다 — 없으면 첫 페이지
  const page = v.pages.find((p) => p.id === picked) ?? v.pages[0];
  return (
    <>
      <PageSection value={v} onChange={onChange} current={page?.id ?? ''} onCurrent={setPicked} />
      <FrameSection value={v} onChange={onChange} />
    </>
  );
}
