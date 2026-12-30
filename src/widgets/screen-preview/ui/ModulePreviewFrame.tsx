import { QueryClientProvider } from '@tanstack/react-query';
import { type ComponentType, type ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { type FramePayload, type FromFrame, isTrusted, TARGET, type ToFrame } from '../model/frameMessage';
import { matchRoute } from '../model/navigation';
import { buildRuntime, type Runtime } from '../model/runtime';
import { GuideLines } from './GuideLines';
import { Boundary } from './parts';

const send = (m: FromFrame) => window.parent.postMessage(m, TARGET());

/** 테스트 문자의 번호를 보이는 인증번호 칸에 — 손으로 적은 것과 같게 (React 가 알아채도록 값을 직접 넣고 input 을 알린다) */
function fillCode(code: string) {
  const el = [...document.querySelectorAll<HTMLInputElement>('input[aria-label="인증번호"]:enabled')].find((x) => x.checkVisibility());
  if (!el) return;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, code);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus();
}

/** 격자 줄 수만큼 자리를 두고, 전체 높이로 볼 때는 화면 높이를 쓰는 요소(틀 · 창)가 함께 늘어나지 않게 붙잡는다 — 생성 코드에는 없다 */
const sizeCss = (height: number, from: number, screen: number) =>
  [
    'html { scrollbar-gutter: auto; }', // 이 앱의 설정 — 만든 사이트에는 없다
    height ? `@media (min-width: ${from}px) { main h1 + .grid { min-height: ${height}px; align-content: start; } }` : '',
    screen ? `.min-h-dvh { min-height: ${screen}px !important; } .fixed.h-dvh { height: ${screen}px !important; }` : '',
  ].join('\n');

function Site({ rt, p, url, guide, screen }: { rt: Runtime; p: FramePayload; url: string; guide: { on: boolean; ruler: boolean }; screen: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => send({ type: 'module-preview:size', height: Math.ceil(el.getBoundingClientRect().height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const Layout = rt.load(p.layout).default as ComponentType<{ children: ReactNode }>;
  const hit = matchRoute(p.pages.map((x) => x.url), url.split('?')[0]);
  const page = p.pages.find((x) => x.url === hit?.route);
  const View = page && (rt.load(page.path).default as ComponentType);
  return (
    <>
      <style>{sizeCss(page?.guide.height ?? 0, page?.guide.from ?? 768, screen)}</style>
      <div ref={box}>
        <Layout>
          <Boundary key={url.split('?')[0]}>{View ? <View /> : <p className="py-16 text-center text-sm text-gray-500">없는 주소입니다 (실제 Next.js 에서는 404).</p>}</Boundary>
        </Layout>
      </div>
      {guide.on && <GuideLines guide={page?.guide} ruler={guide.ruler} />}
    </>
  );
}

/** iframe 안쪽 — 받은 생성 코드를 불러와 공통 틀과 페이지를 그린다 */
export function ModulePreviewFrame() {
  const [payload, setPayload] = useState<FramePayload | null>(null);
  const [guide, setGuide] = useState({ on: false, ruler: false });
  const [screen, setScreen] = useState(0);
  const [tick, setTick] = useState(0);
  const built = useMemo(() => {
    if (!payload) return null;
    try {
      return { rt: buildRuntime({ ...payload, navigation: { start: payload.start, routes: payload.pages.map((x) => x.url) }, onChange: () => queueMicrotask(() => setTick((n) => n + 1)), onAlert: (m) => window.alert(m) }) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [payload]);
  const rt = built?.rt;
  const url = useSyncExternalStore(rt?.nav.subscribe ?? (() => () => {}), rt?.nav.getUrl ?? (() => ''));

  useEffect(() => {
    const on = (e: MessageEvent<ToFrame>) => {
      if (!isTrusted(e, window.parent)) return;
      if (e.data.type === 'module-preview:render') setPayload(e.data.payload);
      else if (e.data.type === 'module-preview:go') rt?.nav.go(e.data.href);
      else if (e.data.type === 'module-preview:back') rt?.nav.back();
      else if (e.data.type === 'module-preview:guide') setGuide({ on: e.data.on, ruler: e.data.ruler });
      else if (e.data.type === 'module-preview:code') fillCode(e.data.code);
      else if (e.data.type === 'module-preview:fit') setScreen(e.data.screen);
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [rt]);
  useEffect(() => send({ type: 'module-preview:ready' }), []);
  // 초점이 이 안에 있으면 바깥은 Esc 를 모른다. 페이지의 창 · 메뉴가 열려 있으면 그것을 닫는 Esc 다 (닫히기 전에 본다 — capture)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const open = [...document.querySelectorAll('dialog[open], [role=dialog], [role=alertdialog]')].some((x) => x.checkVisibility({ visibilityProperty: true }));
      if (e.key === 'Escape' && !open) send({ type: 'module-preview:esc' });
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, []);
  // 페이지를 옮기면 맨 위부터 (Next.js 와 같게). 새 Chrome 의 scrollTo 는 Promise 를 돌려주므로 중괄호로 감싼다
  const path = url.split('?')[0];
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);
  useEffect(() => {
    if (built) send({ type: 'module-preview:state', url, canBack: !!rt?.nav.canBack(), error: built.error, sms: rt?.sms() ?? null, exchanges: (rt?.exchanges ?? []).map(({ method, url: u, ms, status, statusText, failed, reqBody }) => ({ method, url: u, ms, status, statusText, failed, reqBody })) });
  }, [built, rt, url, tick]);

  if (!rt || !payload) return built?.error ? <p className="p-4 text-sm text-red-600">미리 보기를 만들지 못했습니다: {built.error}</p> : null;
  return (
    <Boundary>
      <QueryClientProvider client={rt.client}>
        <Site rt={rt} p={payload} url={url} guide={guide} screen={screen} />
      </QueryClientProvider>
    </Boundary>
  );
}
