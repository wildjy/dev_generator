import { QueryClientProvider } from '@tanstack/react-query';
import { type ComponentType, type ReactNode, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { type FramePayload, type FromFrame, isTrusted, TARGET, type ToFrame } from '../model/frameMessage';
import { matchRoute } from '../model/navigation';
import { buildRuntime, type Runtime } from '../model/runtime';
import { GuideLines } from './GuideLines';
import { Boundary } from './parts';

const send = (m: FromFrame) => window.parent.postMessage(m, TARGET());

function Site({ rt, p, url, guide }: { rt: Runtime; p: FramePayload; url: string; guide: boolean }) {
  const Layout = rt.load(p.layout).default as ComponentType<{ children: ReactNode }>;
  const hit = matchRoute(p.pages.map((x) => x.url), url.split('?')[0]);
  const page = p.pages.find((x) => x.url === hit?.route);
  const View = page && (rt.load(page.path).default as ComponentType);
  return (
    <>
      <Layout>
        <Boundary key={url.split('?')[0]}>{View ? <View /> : <p className="py-16 text-center text-sm text-gray-500">없는 주소입니다 (실제 Next.js 에서는 404).</p>}</Boundary>
      </Layout>
      {guide && <GuideLines guide={page?.guide} />}
    </>
  );
}

/** iframe 안쪽 — 받은 생성 코드를 불러와 공통 틀과 페이지를 그린다 */
export function ModulePreviewFrame() {
  const [payload, setPayload] = useState<FramePayload | null>(null);
  const [guide, setGuide] = useState(false);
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
      else if (e.data.type === 'module-preview:guide') setGuide(e.data.on);
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [rt]);
  useEffect(() => send({ type: 'module-preview:ready' }), []);
  // 페이지를 옮기면 맨 위부터 (Next.js 와 같게). 새 Chrome 의 scrollTo 는 Promise 를 돌려주므로 중괄호로 감싼다
  const path = url.split('?')[0];
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);
  useEffect(() => {
    if (built) send({ type: 'module-preview:state', url, canBack: !!rt?.nav.canBack(), error: built.error, exchanges: (rt?.exchanges ?? []).map(({ method, url: u, ms, status, statusText, failed, reqBody }) => ({ method, url: u, ms, status, statusText, failed, reqBody })) });
  }, [built, rt, url, tick]);

  if (!rt || !payload) return built?.error ? <p className="p-4 text-sm text-red-600">미리 보기를 만들지 못했습니다: {built.error}</p> : null;
  return (
    <Boundary>
      <QueryClientProvider client={rt.client}>
        <Site rt={rt} p={payload} url={url} guide={guide} />
      </QueryClientProvider>
    </Boundary>
  );
}
