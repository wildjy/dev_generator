import { useState } from 'react';
import { ChipChecks, ChipGroup, Field, Input, RowActions, Section, Toggle, ToolButton } from '@/shared/ui';
import { urlError } from '../lib/validate';
import { newPage } from '../model/defaults';
import { freeUrl, moved, patchPage, removePage } from '../model/edit';
import type { FramePart, ModuleInput } from '../model/types';
import { BundleAdd } from './BundleAdd';

export const PART_LABEL: Record<FramePart, string> = { lnb: '옆 메뉴', bottom: '하단 메뉴', crumb: '이동 경로', footer: '푸터' };

/** 켜고 끄기 한 줄 */
export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-9 items-center gap-2 text-sm">
      <Toggle size="sm" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      {label}
    </label>
  );
}

/** ① 페이지 — 고르기 · 더하기 · 주소와 제목 */
export function PageSection({ value: v, onChange, current, onCurrent }: { value: ModuleInput; onChange: (n: ModuleInput) => void; current: string; onCurrent: (id: string) => void }) {
  const [bundle, setBundle] = useState(false);
  const i = v.pages.findIndex((p) => p.id === current);
  const p = v.pages[i];
  const add = () => {
    const next = newPage(freeUrl(v.pages), `새 페이지 ${v.pages.length + 1}`);
    onChange({ ...v, pages: [...v.pages, next] });
    onCurrent(next.id);
  };
  const error = p && urlError(p.url);
  return (
    <Section step={1} title="페이지" desc="사이트의 페이지를 만들고 고칠 페이지를 고릅니다." aside={<div className="flex gap-2"><ToolButton mode="tertiary" onClick={() => setBundle(!bundle)}>게시판 묶음</ToolButton><ToolButton onClick={add}>페이지 추가</ToolButton></div>}>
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
      <ChipGroup options={v.pages.map((x) => ({ value: x.id, label: x.title.trim() || x.url }))} value={current} onChange={onCurrent} />
      {p && (
        <>
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-start">
            <Field label="제목">
              <Input value={p.title} onChange={(e) => onChange(patchPage(v, p.id, { title: e.target.value }))} placeholder="예: 공지사항" aria-label="페이지 제목" />
            </Field>
            <Field label="주소" hint={error ? <span className="text-red-600">{error}</span> : '상세처럼 항목마다 다른 페이지는 /products/[productId]'}>
              <Input mono value={p.url} onChange={(e) => onChange(patchPage(v, p.id, { url: e.target.value.trim() }))} placeholder="/notices" aria-label="페이지 주소" />
            </Field>
            <RowActions
              addClass="md:mt-6"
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
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <Check label="제목을 화면에 보이기" checked={p.showTitle} onChange={(showTitle) => onChange(patchPage(v, p.id, { showTitle }))} />
            <Check label="로그인이 필요한 페이지" checked={p.needLogin} onChange={(needLogin) => onChange(patchPage(v, p.id, { needLogin }))} />
          </div>
          <Field label="이 페이지에서 끄기">
            <ChipChecks label="이 페이지에서 끌 공통 틀" options={Object.entries(PART_LABEL).map(([value, label]) => ({ value, label }))} values={p.hide} onChange={(hide) => onChange(patchPage(v, p.id, { hide: hide as FramePart[] }))} />
          </Field>
        </>
      )}
    </Section>
  );
}
