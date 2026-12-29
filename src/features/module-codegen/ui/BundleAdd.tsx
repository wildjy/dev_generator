import { useState } from 'react';
import { type ApiInput, apiItemKey, baseOf } from '@/entities/api';
import { Field, Input, Notice, ToolButton } from '@/shared/ui';
import { addBundle, bundleOf } from '../model/bundle';
import type { ModuleInput } from '../model/types';
import { apiChoices } from '../lib/choices';
import { rankBy } from '../lib/recommend';
import { ApiPick } from './ApiPick';

/** 게시판 한 묶음 — 목록 API 만 고르면 상세 · 등록 · 수정 페이지까지 만들고 잇는다 */
export function BundleAdd({ value: v, onAdd, onClose }: { value: ModuleInput; onAdd: (n: ModuleInput, first: string) => void; onClose: () => void }) {
  const [api, setApi] = useState<ApiInput | null>(null);
  const [title, setTitle] = useState('');
  const stack = apiChoices(v.apis).map((c) => c.api);
  const b = api && bundleOf(api, stack);
  const made = b && ['목록', b.create && '등록', b.detail && '상세', b.edit && '수정'].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-grayBlue-200 p-3">
      <div className="grid gap-3 md:grid-cols-2">
        <ApiPick
          label="목록 API"
          value={api ? apiItemKey(api) : ''}
          // 아직 페이지가 없는 자원의 목록을 추천한다
          rank={() => rankBy(apiChoices(v.apis), (a) => (bundleOf(a, stack) ? null : '경로 값 없이 부르는 목록 조회 API 가 아닙니다.'), (a) => (v.pages.some((p) => p.url === baseOf(a)) ? 0 : 1))}
          by={Object.keys(v.apis).join()}
          onPick={(a) => {
            setApi(a);
            if (!title.trim()) setTitle(a.description.replace(/\s*(목록|리스트|조회)\s*$/, '').trim());
          }}
        />
        <Field label="이름" hint="메뉴와 페이지 제목에 씁니다.">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 공지사항" aria-label="묶음 이름" />
        </Field>
      </div>
      {b && <Notice items={[`${made} 페이지를 만들고 서로 잇습니다${b.remove ? ' (상세에 삭제 버튼 포함)' : ''}.`, ...(b.detail ? [] : ['같은 도메인의 상세 API 를 1단계에 쌓으면 상세 · 수정도 만들 수 있습니다.'])]} />}
      <div className="flex gap-2">
        <ToolButton
          disabled={!b || !title.trim()}
          onClick={() => {
            const r = addBundle(v, b!, title.trim());
            onAdd(r.value, r.first);
          }}
        >
          만들기
        </ToolButton>
        <ToolButton mode="tertiary" onClick={onClose}>
          취소
        </ToolButton>
      </div>
    </div>
  );
}
