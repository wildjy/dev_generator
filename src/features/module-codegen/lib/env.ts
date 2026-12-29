/** 페이지 파일 하나를 만드는 동안 모이는 것 — 모듈마다 JSX 를 돌려주고 필요한 import · 상태 · 상수는 여기에 더한다 */
import { type BlockUses, newBlockUses } from '@/entities/api';
import type { OutputFile } from '@/shared/lib/generator';
import type { ModuleItem } from '../model/types';
import { type Ctx, kebab, type PageInfo, Uses } from './ctx';

export interface PageEnv {
  c: Ctx;
  p: PageInfo;
  /** 이 코드가 놓일 파일 */
  path: string;
  u: Uses;
  /** 내용 상수 (L3+ 는 .content.ts 로 나눈다) */
  consts: BlockUses;
  /** 컴포넌트 맨 앞의 줄 (상태 · 훅) */
  state: string[];
  /** 주소의 값을 쓴다 — 숫자로 받는 곳이 있으면 num */
  param: { used: boolean };
  /** 같은 페이지의 상세가 보일 값 — 상세 모듈 id → 상태 이름 */
  picked: Map<string, { name: string; num: boolean }>;
  /** 함께 만드는 화면 조각 파일 */
  files: Map<string, OutputFile>;
  router: boolean;
  /** 내용 상수 파일 (L3+) 과 그 파일의 import — null 이면 페이지 파일 안에 둔다 */
  content: string | null;
  cu: Uses;
}

export const newEnv = (c: Ctx, p: PageInfo, path: string, files: Map<string, OutputFile>, content: string | null): PageEnv => {
  const u = new Uses();
  return { c, p, path, u, consts: newBlockUses(u.shared), state: [], param: { used: false }, picked: new Map(), files, router: false, content, cu: new Uses() };
};

/** 이동 — push 식. 갈 페이지에 주소 값이 있으면 value */
export const useRouter = (e: PageEnv) => {
  if (e.router) return;
  e.router = true;
  e.u.add('next/navigation', 'useRouter');
};

/** 모듈의 화면 안 이름 — home-hero · home-hero-2 (만들 때마다 바뀌는 내부 id 는 코드에 쓰지 않는다) */
export const domId = (e: PageEnv, m: ModuleItem): string => {
  const same = allItems(e.p.page.areas.flatMap((a) => a.items)).filter((i) => i.def === m.def);
  const n = same.indexOf(m) + 1;
  return `${kebab(e.p.key)}-${m.def}${n > 1 ? `-${n}` : ''}`;
};

/** 페이지 안의 모듈 전부 — 내용 탭 안까지 */
export const allItems = (items: ModuleItem[]): ModuleItem[] => items.flatMap((i) => [i, ...(i.tabs ?? []).flatMap((t) => t.items)]);
