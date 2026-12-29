/**
 * 모듈 조립 미리 보기의 창 사이 통신 — 바깥(출력 패널) ↔ 안쪽(iframe 에 연 이 앱).
 * iframe 안이라 스크롤 · 화면 너비(md:) · 고정 위치가 진짜로 동작한다.
 */
import type { ApiInput } from '@/entities/api';
import type { PageGuide } from '@/features/module-codegen';
import type { Level, OutputFile } from '@/shared/lib/generator';
import type { PreviewScenario, RuntimeOptions } from './runtime';

export const PREVIEW_HASH = '#/__module-preview';

/** 바깥 → 안쪽 : 그릴 것 */
export interface FramePayload {
  apis: ApiInput[];
  level: Level;
  files: OutputFile[];
  sharedUiPath: string;
  layout: string;
  pages: { url: string; path: string; guide: PageGuide }[];
  start: string;
  scenario: PreviewScenario;
  lists: NonNullable<RuntimeOptions['lists']>;
  rowEdits: NonNullable<RuntimeOptions['rowEdits']>;
}
export interface FrameExchange {
  method: string;
  url: string;
  ms: number;
  status?: number;
  statusText?: string;
  failed?: string;
  reqBody: string | null;
}
export type ToFrame = { type: 'module-preview:render'; payload: FramePayload } | { type: 'module-preview:go'; href: string } | { type: 'module-preview:back' } | { type: 'module-preview:guide'; on: boolean };
export type FromFrame = { type: 'module-preview:ready' } | { type: 'module-preview:state'; url: string; canBack: boolean; exchanges: FrameExchange[]; error?: string };

/**
 * 믿을 수 있는 창인지 — 받은 코드를 실행하므로 이 앱이 연 창에서 온 것만 받는다.
 * 파일로 연 앱(file://)은 출처가 'null' 이다 — 웹 페이지는 file:// 을 iframe 에 넣을 수 없다
 */
export const isTrusted = (e: MessageEvent, from: Window | null | undefined) => !!from && e.source === from && e.origin === (window.location.protocol === 'file:' ? 'null' : window.location.origin);
export const TARGET = () => (window.location.protocol === 'file:' ? '*' : window.location.origin);
