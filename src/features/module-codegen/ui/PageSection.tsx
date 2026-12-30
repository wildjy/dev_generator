import { useLayoutEffect, useRef, useState } from 'react';
import { cva } from 'class-variance-authority';
import { ChipChecks, Field, Input, RowActions, Section, StatusBadge, Toggle, ToolButton } from '@/shared/ui';
import { bottomOn } from '../lib/frame';
import { urlError } from '../lib/validate';
import { newPage } from '../model/defaults';
import { paramOf } from '../lib/ctx';
import { addPage, BOTTOM_MAX, freeUrl, inBottom, inMenu, moved, movePage, patchPage, removePage, renamePage, setInBottom, setInMenu } from '../model/edit';
import type { FramePart, ModuleInput } from '../model/types';
import { BundleAdd } from './BundleAdd';

export const PART_LABEL: Record<FramePart, string> = { lnb: '옆 메뉴', bottom: '하단 메뉴', crumb: '이동 경로', footer: '푸터', float: '플로팅 버튼' };

/** 켜고 끄기 한 줄 */
export function Check({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`flex min-h-9 items-center gap-2 text-sm ${disabled ? 'text-gray-500' : ''}`}>
      <Toggle size="sm" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      {label}
    </label>
  );
}

const pageVariants = cva('flex min-h-11 w-full min-w-0 flex-col justify-center rounded-lg border px-3 py-1.5 text-left', {
  variants: { active: { true: 'border-blue-800 bg-blue-50 ring-1 ring-blue-800', false: 'border-grayBlue-200 bg-white hover:border-blue-800' } },
});

/** ① 페이지 — 고르기 · 더하기 · 주소와 제목 */
export function PageSection({ value: v, onChange, current, onCurrent }: { value: ModuleInput; onChange: (n: ModuleInput) => void; current: string; onCurrent: (id: string) => void }) {
  const [bundle, setBundle] = useState(false);
  // 고른 페이지가 목록에 보이게 — 추가하면 맨 끝이라 스크롤 밖에 있다. 목록만 옮긴다 (scrollIntoView 는 페이지까지 움직임)
  const box = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const at = box.current?.querySelector('[aria-pressed=true]')?.getBoundingClientRect();
    const b = box.current?.getBoundingClientRect();
    if (!at || !b) return;
    if (at.top < b.top) box.current!.scrollTop += at.top - b.top - 4;
    else if (at.bottom > b.bottom) box.current!.scrollTop += at.bottom - b.bottom + 4;
  }, [current]);
  const i = v.pages.findIndex((p) => p.id === current);
  const p = v.pages[i];
  const add = () => {
    const next = newPage(freeUrl(v.pages), `새 페이지 ${v.pages.length + 1}`);
    onChange(addPage(v, next));
    onCurrent(next.id);
  };
  const error = p && urlError(p.url);
  const useBottom = bottomOn(v.frame);
  const down = !!p && inBottom(v, p.id);
  const full = !!p && useBottom && !down && !paramOf(p.url) && setInBottom(v, p.id, true) === v;
  return (
    <Section step={1} title="페이지" desc="페이지를 추가하면 사이트 메뉴에도, 하단 메뉴를 쓰면 하단 메뉴에도(다섯 개까지) 함께 들어갑니다." aside={<div className="flex gap-2"><ToolButton mode="tertiary" onClick={() => setBundle(!bundle)}>게시판 묶음</ToolButton><ToolButton onClick={add}>페이지 추가</ToolButton></div>}>
      {bundle && (
        <BundleAdd
          value={v}
          onClose={() => setBundle(false)}
          onAdd={(n, first) => {
            onChange(n);
            onCurrent(first);
            setBundle(false);
          }}
        />
      )}
      <div className="grid gap-4 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
        <ul ref={box} aria-label="페이지 목록" className="scrollbar-thin -m-1 flex max-h-56 flex-col gap-1.5 overflow-y-auto p-1 md:max-h-[22rem]">
          {v.pages.map((x) => (
            <li key={x.id}>
              <button type="button" data-page={x.id} aria-pressed={x.id === current} onClick={() => onCurrent(x.id)} className={pageVariants({ active: x.id === current })}>
                <span className="flex w-full items-center gap-1.5">
                  <b className="min-w-0 flex-1 truncate text-sm text-gray-900">{x.title.trim() || '제목 없음'}</b>
                  {!paramOf(x.url) && !inMenu(v.frame.menu, x.id) && (
                    <StatusBadge tone="gray" size="sm">
                      메뉴에 없음
                    </StatusBadge>
                  )}
                </span>
                <span className={`w-full truncate font-mono text-2xs ${urlError(x.url) ? 'text-red-600' : 'text-gray-500'}`}>{x.url || '주소 없음'}</span>
              </button>
            </li>
          ))}
        </ul>
        {p && (
          <div className="flex min-w-0 flex-col gap-3 md:border-l md:border-grayBlue-100 md:pl-4">
            <div className="flex items-center justify-between gap-2">
              <b className="min-w-0 truncate text-sm">{p.title.trim() || '제목 없음'} 설정</b>
              <RowActions
                name={p.title}
                first={i === 0}
                last={i === v.pages.length - 1}
                onMove={(d) => onChange({ ...v, pages: moved(v.pages, i, d) })}
                onRemove={
                  v.pages.length > 1
                    ? () => {
                        onChange(removePage(v, p.id));
                        onCurrent(v.pages[i === 0 ? 1 : i - 1].id);
                      }
                    : undefined
                }
                removeTitle="페이지 삭제 (메뉴의 링크도 함께)"
              />
            </div>
            <Field label="제목">
              <Input value={p.title} onChange={(e) => onChange(renamePage(v, p.id, e.target.value))} placeholder="예: 공지사항" aria-label="페이지 제목" />
            </Field>
            <Field label="주소" hint={error ? <span className="text-red-600">{error}</span> : '상세처럼 항목마다 다른 페이지는 /products/[productId]'}>
              <Input mono value={p.url} onChange={(e) => onChange(movePage(v, p.id, e.target.value.trim()))} placeholder="/notices" aria-label="페이지 주소" />
            </Field>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
              {!paramOf(p.url) && <Check label="메뉴에 넣기" checked={inMenu(v.frame.menu, p.id)} onChange={(on) => onChange(setInMenu(v, p.id, on))} />}
              {useBottom && !paramOf(p.url) && <Check label="하단 메뉴에 넣기" checked={down} disabled={full} onChange={(on) => onChange(setInBottom(v, p.id, on))} />}
              <Check label="제목을 화면에 보이기" checked={p.showTitle} onChange={(showTitle) => onChange(patchPage(v, p.id, { showTitle }))} />
              <Check label="로그인이 필요한 페이지" checked={p.needLogin} onChange={(needLogin) => onChange(patchPage(v, p.id, { needLogin }))} />
            </div>
            {full && <p className="text-2xs text-gray-500">하단 메뉴 {BOTTOM_MAX}개가 모두 찼습니다. 다른 페이지를 빼거나, 공통 틀의 하단 메뉴에서 갈 페이지를 이 페이지로 바꾸세요.</p>}
            {paramOf(p.url) && <p className="text-2xs text-gray-500">항목마다 다른 페이지라 메뉴에는 넣지 않습니다. 목록에서 항목을 누르면 열리게 이으세요.</p>}
            <Field label="이 페이지에서 끄기">
              <ChipChecks label="이 페이지에서 끌 공통 틀" options={Object.entries(PART_LABEL).map(([value, label]) => ({ value, label }))} values={p.hide} onChange={(hide) => onChange(patchPage(v, p.id, { hide: hide as FramePart[] }))} />
            </Field>
          </div>
        )}
      </div>
    </Section>
  );
}
