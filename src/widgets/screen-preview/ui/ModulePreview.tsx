import { useEffect, useMemo, useRef, useState } from 'react';
import { layoutPath, makeCtx, type ModuleInput, type ModuleSettings, pageGuide } from '@/features/module-codegen';
import type { PreviewProps } from '@/shared/lib/generator';
import { ChipGroup, Notice, ToolButton } from '@/shared/ui';
import { type FramePayload, type FromFrame, isTrusted, PREVIEW_HASH, TARGET, type ToFrame } from '../model/frameMessage';
import { mockPlan } from '../model/moduleMock';
import { routeFileOf } from '../model/moduleRoutes';
import type { PreviewScenario } from '../model/runtime';
import { AddressBar, ExchangeList } from './parts';

const WIDTHS = [
  { value: 'full', label: '패널 너비' },
  { value: '1280', label: 'PC 1280' },
  { value: '768', label: '태블릿 768' },
  { value: '390', label: '모바일 390' },
];
const SCENARIOS: { value: PreviewScenario; label: string }[] = [
  { value: 'ok', label: '정상' },
  { value: 'slow', label: '느림' },
  { value: '500', label: '서버 오류' },
  { value: 'network', label: '연결 실패' },
];
const HEIGHT = 720;

/**
 * 모듈 조립 미리 보기 — 이 앱을 iframe 에 한 번 더 열어 그 안에 생성한 사이트를 그린다.
 * 너비를 바꾸면 반응형 · 스크롤에 숨는 메뉴 · 햄버거 메뉴가 실제와 같이 동작한다
 */
export function ModulePreview({ input, settings, level, variants, result }: PreviewProps<ModuleInput, ModuleSettings>) {
  const [width, setWidth] = useState('full');
  const [scenario, setScenario] = useState<PreviewScenario>('ok');
  /** 영역 · 모듈의 테두리를 덧그린다 — 확인용, 생성 코드에는 없다 */
  const [guide, setGuide] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [ready, setReady] = useState(0);
  const [state, setState] = useState<Extract<FromFrame, { type: 'module-preview:state' }> | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);

  const payload = useMemo<FramePayload>(() => {
    const c = makeCtx(input, settings, level, variants);
    const pages = c.pages.map((p) => ({ url: p.page.url, path: routeFileOf(c, p), guide: pageGuide(p.page) }));
    // 미리 보기는 바깥에서 QueryClient 를 넣는다 (목 서버 오류를 다시 시도하지 않고 바로 보이게)
    const files = result.files.map((f) => (f.label === 'SiteProviders.tsx' ? { ...f, code: 'export function SiteProviders({ children }: { children: any }) {\n  return children;\n}\n' } : f));
    const start = pages.find((p) => !p.url.includes('['))?.url ?? pages[0].url.replace(/\[[^\]]+\]/, '1');
    return { ...mockPlan(input, level), level, files, sharedUiPath: settings.sharedUiPath, layout: layoutPath(c), pages, start, scenario };
  }, [input, settings, level, variants, result, scenario]);

  const post = (m: ToFrame) => frame.current?.contentWindow?.postMessage(m, TARGET());
  useEffect(() => {
    const on = (e: MessageEvent<FromFrame>) => {
      if (!isTrusted(e, frame.current?.contentWindow)) return;
      if (e.data.type === 'module-preview:ready') setReady((n) => n + 1);
      else if (e.data.type === 'module-preview:state') setState(e.data);
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  useEffect(() => {
    if (ready) post({ type: 'module-preview:render', payload });
  }, [ready, payload]);
  useEffect(() => {
    if (ready) post({ type: 'module-preview:guide', on: guide });
  }, [ready, guide]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const real = width === 'full' ? boxWidth : Number(width);
  // 패널보다 넓으면 줄여서 보인다 — 안쪽의 화면 너비는 그대로
  const scale = boxWidth && real > boxWidth ? boxWidth / real : 1;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="w-16 shrink-0 text-2xs text-gray-500">화면 너비</span>
        <ChipGroup options={WIDTHS} value={width} onChange={setWidth} />
        <ToolButton mode="tertiary" addClass="ml-auto" aria-pressed={guide} title="영역 · 모듈 · 공통 틀의 자리를 선으로 보입니다 (생성 코드에는 들어가지 않습니다)" onClick={() => setGuide(!guide)}>
          가이드 라인 {guide ? '끄기' : '켜기'}
        </ToolButton>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="w-16 shrink-0 text-2xs text-gray-500">목 서버</span>
        <ChipGroup options={SCENARIOS} value={scenario} onChange={setScenario} />
        <ToolButton mode="tertiary" addClass="ml-auto" onClick={() => setNonce((n) => n + 1)}>
          처음부터
        </ToolButton>
      </div>
      <AddressBar key={nonce} nav={{ go: (href) => post({ type: 'module-preview:go', href }), back: () => post({ type: 'module-preview:back' }), canBack: () => !!state?.canBack }} url={state?.url ?? ''} />
      {state?.error && <Notice tone="error" items={[`미리 보기를 만들지 못했습니다: ${state.error}`]} />}
      <div ref={box} className="overflow-hidden rounded-xl border-2 border-blue-600 bg-white" style={{ height: HEIGHT }}>
        <iframe key={nonce} ref={frame} title="사이트 미리 보기" src={`${window.location.href.split('#')[0]}${PREVIEW_HASH}`} className="mx-auto block origin-top-left border-0 bg-white" style={{ width: real || '100%', height: HEIGHT / scale, transform: scale < 1 ? `scale(${scale})` : undefined }} />
      </div>
      <p className="text-2xs text-gray-500">※ 요청은 목 서버(응답 예시)로 갑니다. 메뉴를 누르거나 주소를 바꿔 페이지를 오가 보세요.{scale < 1 && ` 패널보다 넓어 ${Math.round(scale * 100)}% 로 줄여 보입니다.`}</p>
      <ExchangeList exchanges={state?.exchanges ?? []} empty="아직 보낸 요청이 없습니다." />
    </div>
  );
}
