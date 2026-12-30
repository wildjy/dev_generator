import { useEffect, useMemo, useRef, useState } from 'react';
import { layoutPath, makeCtx, type ModuleInput, type ModuleSettings, pageGuide } from '@/features/module-codegen';
import type { PreviewProps } from '@/shared/lib/generator';
import { FULL_VIEW, useFullView } from '@/shared/lib/useFullView';
import { MOBILE_QUERY } from '@/shared/lib/useMediaQuery';
import { ChipGroup, cn, Notice, ToolButton } from '@/shared/ui';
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
const VIEWS = [
  { value: 'full', label: '전체 높이' },
  { value: 'screen', label: '화면 높이 (스크롤)' },
];

/**
 * 모듈 조립 미리 보기 — 이 앱을 iframe 에 한 번 더 열어 그 안에 생성한 사이트를 그린다.
 * 너비를 바꾸면 반응형 · 스크롤에 숨는 메뉴 · 햄버거 메뉴가 실제와 같이 동작한다
 */
export function ModulePreview({ input, settings, level, variants, result }: PreviewProps<ModuleInput, ModuleSettings>) {
  const [width, setWidth] = useState('full');
  const [scenario, setScenario] = useState<PreviewScenario>('ok');
  /** 영역 · 모듈의 테두리를 덧그린다 — 확인용, 생성 코드에는 없다 */
  const [guide, setGuide] = useState(false);
  /** 가이드 라인에 10px 눈금도 */
  const [ruler, setRuler] = useState(false);
  /** 전체 높이로 펼치거나, 화면 하나 높이에서 스크롤 */
  const [view, setView] = useState('full');
  /** 안쪽 페이지의 전체 높이 (px) */
  const [total, setTotal] = useState(0);
  const [nonce, setNonce] = useState(0);
  /** 닫은 테스트 문자 */
  const [read, setRead] = useState(0);
  const [ready, setReady] = useState(0);
  const [state, setState] = useState<Extract<FromFrame, { type: 'module-preview:state' }> | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const [boxHeight, setBoxHeight] = useState(0);
  /** 브라우저 창 전체로 넓혀 보기 — 안쪽 사이트의 상태(주소 · 입력 · 스크롤)는 그대로 */
  const { ref: root, full: wide, setFull: setWide } = useFullView<HTMLDivElement>();
  /** 넓혔을 때 도구 줄을 접어 사이트만 */
  const [bare, setBare] = useState(false);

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
      else if (e.data.type === 'module-preview:size') setTotal(e.data.height);
      else if (e.data.type === 'module-preview:esc') setWide(false);
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [setWide]);
  useEffect(() => {
    if (ready) post({ type: 'module-preview:render', payload });
    setRead(0);
  }, [ready, payload]);
  useEffect(() => {
    if (ready) post({ type: 'module-preview:guide', on: guide, ruler });
  }, [ready, guide, ruler]);
  // 창 전체로 볼 때는 실제 브라우저처럼 스크롤한다
  const full = view === 'full' && !wide;
  useEffect(() => {
    if (ready) post({ type: 'module-preview:fit', screen: full ? HEIGHT : 0 });
  }, [ready, full]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setBoxWidth(el.clientWidth);
      setBoxHeight(el.clientHeight);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const real = width === 'full' ? boxWidth : Number(width);
  // 패널보다 넓으면 줄여서 보인다 — 안쪽의 화면 너비는 그대로
  const scale = boxWidth && real > boxWidth ? boxWidth / real : 1;
  const screen = (wide ? boxHeight : HEIGHT) / scale;
  const tall = full && total ? total : screen;
  const row = 'flex flex-wrap items-center gap-x-4 gap-y-2';
  const name = 'w-16 shrink-0 text-2xs text-gray-500';
  const hideTools = wide && bare;
  const sms = state?.sms;
  return (
    <div ref={root} role={wide ? 'dialog' : undefined} aria-label={wide ? '미리 보기 전체 화면' : undefined} className={cn('flex flex-col', wide ? `${FULL_VIEW} bg-white` : 'gap-3')}>
      <div className={wide ? `flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2 border-b border-grayBlue-200 px-3 ${bare ? 'py-1' : 'py-2'}` : 'contents'}>
        <div className={cn(row, wide && 'order-2 ml-auto')}>
          {!wide && <span className="text-2xs text-gray-500">좁으면 브라우저 창 전체로 넓혀 실제처럼 눌러 보세요.</span>}
          {wide && (
            <ToolButton mode="tertiary" aria-expanded={!bare} onClick={() => setBare(!bare)}>
              도구 {bare ? '펼치기' : '접기'}
            </ToolButton>
          )}
          <ToolButton
            mode="primary"
            addClass="ml-auto"
            title={wide ? 'Esc 로도 닫힙니다' : '미리 보기를 브라우저 창 전체로 넓힙니다'}
            onClick={() => {
              if (!wide) setBare(window.matchMedia(MOBILE_QUERY).matches);
              setWide(!wide);
            }}
          >
            {wide ? '전체 화면 닫기' : '전체 화면'}
          </ToolButton>
        </div>
        {/* 넓혔을 때 — 윗줄은 주소 · 닫기, 아랫줄은 도구 */}
        {wide && !bare && <div className="order-3 w-full" />}
        <div className={cn(row, wide && 'order-4', hideTools && 'hidden')}>
          <span className={cn(name, wide && 'w-auto')}>화면 너비</span>
          <ChipGroup options={wide ? WIDTHS.map((w) => (w.value === 'full' ? { ...w, label: '창 너비' } : w)) : WIDTHS} value={width} onChange={setWidth} />
          <ToolButton mode="tertiary" addClass={wide ? undefined : 'ml-auto'} aria-pressed={guide} title="영역 · 모듈 · 공통 틀의 자리와 실제 크기 · 여백(px)을 보입니다 (생성 코드에는 들어가지 않습니다)" onClick={() => setGuide(!guide)}>
            가이드 라인 {guide ? '끄기' : '켜기'}
          </ToolButton>
          {guide && (
            <ToolButton mode="tertiary" aria-pressed={ruler} title="본문 격자 위에 10px 간격 눈금 (50px 마다 진하게)" onClick={() => setRuler(!ruler)}>
              10px 눈금 {ruler ? '끄기' : '켜기'}
            </ToolButton>
          )}
        </div>
        <div className={cn(row, wide && 'hidden')}>
          <span className={name}>화면 높이</span>
          <ChipGroup options={VIEWS} value={view} onChange={setView} />
          {total > 0 && (
            <span data-total={total} className="text-2xs text-gray-500">
              전체 {total.toLocaleString()}px · 한 화면({HEIGHT}px)의 {(total / HEIGHT).toFixed(1)}배
            </span>
          )}
        </div>
        <div className={cn(row, wide && 'order-4', hideTools && 'hidden')}>
          <span className={cn(name, wide && 'w-auto')}>목 서버</span>
          <ChipGroup options={SCENARIOS} value={scenario} onChange={setScenario} />
          <ToolButton mode="tertiary" addClass={wide ? undefined : 'ml-auto'} onClick={() => setNonce((n) => n + 1)}>
            처음부터
          </ToolButton>
        </div>
        <div className={wide ? cn('order-1 min-w-0 flex-1 basis-60', hideTools && 'hidden') : 'contents'}>
          <AddressBar key={nonce} nav={{ go: (href) => post({ type: 'module-preview:go', href }), back: () => post({ type: 'module-preview:back' }), canBack: () => !!state?.canBack }} url={state?.url ?? ''} />
        </div>
      </div>
      {state?.error && <Notice tone="error" items={[`미리 보기를 만들지 못했습니다: ${state.error}`]} />}
      <div ref={box} className={cn('overflow-hidden', wide ? 'min-h-0 flex-1 bg-grayBlue-100' : 'rounded-xl border-2 border-blue-600 bg-white')} style={wide ? undefined : { height: tall * scale + 4 }}>
        <iframe key={nonce} ref={frame} title="사이트 미리 보기" src={`${window.location.href.split('#')[0]}${PREVIEW_HASH}`} className="mx-auto block origin-top-left border-0 bg-white" style={{ width: real || '100%', height: tall, transform: scale < 1 ? `scale(${scale})` : undefined }} />
      </div>
      {/* 인증 칸까지 내려가 있어도 보이게 화면 아래에 붙인다 */}
      {sms && sms.no !== read && (
        <div role="status" data-sms={sms.code} className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 bg-blue-50 px-3 py-2 text-sm text-gray-900', wide ? 'shrink-0 border-t border-grayBlue-200' : 'sticky bottom-2 z-10 rounded-lg border border-blue-200 shadow-lg')}>
          <span className="min-w-0 flex-1 basis-60 break-keep">
            <b>테스트 문자</b> · {sms.phone} 로 보낸 인증번호 <b className="tabular-nums tracking-wider">{sms.code}</b>
            <span className="block text-2xs text-gray-500">실제 문자는 가지 않습니다. 다른 번호를 적으면 틀렸을 때의 화면을 볼 수 있습니다.</span>
          </span>
          <ToolButton mode="primary" onClick={() => post({ type: 'module-preview:code', code: sms.code })}>
            인증번호 넣기
          </ToolButton>
          <ToolButton mode="tertiary" onClick={() => setRead(sms.no)}>
            문자 닫기
          </ToolButton>
        </div>
      )}
      <p className={cn('text-2xs text-gray-500', wide && 'hidden')}>※ 요청은 목 서버(응답 예시)로 갑니다. 메뉴를 누르거나 주소를 바꿔 페이지를 오가 보세요.{full && ' 스크롤에 숨거나 붙는 메뉴는 "전체 화면" 이나 "화면 높이 (스크롤)" 에서 확인하세요.'}{scale < 1 && ` 패널보다 넓어 ${Math.round(scale * 100)}% 로 줄여 보입니다.`}</p>
      <div className={wide ? 'hidden' : 'contents'}>
        <ExchangeList exchanges={state?.exchanges ?? []} empty="아직 보낸 요청이 없습니다." />
      </div>
    </div>
  );
}
