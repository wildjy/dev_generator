import { useEffect, useRef, useState } from 'react';
import { loadApiStack } from '@/entities/api';
import { STORAGE_KEY } from '@/shared/config/storage';
import { onSaved } from '@/shared/lib/io';
import { SlidePane } from '@/shared/ui';
import { type History, pushHistory, redo, startHistory, undo } from '../lib/grid';
import { freshApis, pruneApis } from '../model/edit';
import type { ModuleInput, ModuleSettings } from '../model/types';
import { FrameSection, MenuSection } from './FrameSection';
import { LayoutSection } from './LayoutSection';
import { PageSection } from './PageSection';

/** 이 시간(ms) 안에 이어진 변경은 한 번으로 — 글자를 하나씩 되돌리지 않게 */
const MERGE_MS = 700;

/** 모듈 조립 입력 화면 — 1 페이지 · 메뉴와 공통 틀, 2 레이아웃 (창에 가득) */
export function ModuleForm({ value: v, onChange, step = 0 }: { value: ModuleInput; onChange: (n: ModuleInput) => void; settings: ModuleSettings; step?: number }) {
  const [picked, setPicked] = useState('');
  const history = useRef<History<ModuleInput>>(startHistory(v));
  const last = useRef(0);
  // 예시 · 프리셋을 불러오거나 초기화하면 되돌리기를 새로 시작한다
  if (history.current.now !== v) history.current = startHistory(v);
  const apply = (h: History<ModuleInput>) => {
    history.current = h;
    last.current = 0;
    onChange(h.now);
  };
  /** step: 격자에서 놓은 것 — 늘 한 번으로 센다 */
  const change = (raw: ModuleInput, step = false) => {
    const next = pruneApis(raw);
    const now = Date.now();
    history.current = !step && now - last.current < MERGE_MS ? { ...history.current, now: next, future: [] } : pushHistory(history.current, next);
    last.current = step ? 0 : now;
    onChange(next);
  };
  // 1단계에서 고쳐 다시 쌓은 API 를 따라간다
  const latest = useRef({ v, change });
  latest.current = { v, change };
  useEffect(() => {
    const refresh = () => {
      const { v: cur, change: put } = latest.current;
      const next = freshApis(cur, loadApiStack());
      if (next !== cur) put(next);
    };
    refresh();
    return onSaved(STORAGE_KEY.apiQuery.stack, refresh);
  }, []);
  const h = history.current;
  // 예시 · 프리셋을 불러오면 페이지 id 가 바뀐다 — 없으면 첫 페이지
  const page = v.pages.find((p) => p.id === picked) ?? v.pages[0];
  return (
    <>
      <SlidePane index={0} at={step}>
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 xl:grid-cols-2 [&>*]:min-w-0">
            <PageSection value={v} onChange={change} current={page?.id ?? ''} onCurrent={setPicked} />
            {/* 넓은 화면은 옆의 페이지 카드가 높이를 정한다 (contain: size) — 메뉴가 길어도 카드는 그대로이고 안에서 스크롤 */}
            <div className="xl:[contain:size]">
              <MenuSection value={v} onChange={change} />
            </div>
          </div>
          <FrameSection value={v} onChange={change} />
        </div>
      </SlidePane>
      <SlidePane index={1} at={step} addClass="lg:h-full lg:min-h-0">
        {page && <LayoutSection key={page.id} value={v} page={page} onPage={setPicked} onChange={change} onUndo={h.past.length ? () => apply(undo(h)) : null} onRedo={h.future.length ? () => apply(redo(h)) : null} />}
      </SlidePane>
    </>
  );
}
