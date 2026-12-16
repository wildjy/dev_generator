import { useEffect, useRef, useState, type ReactNode } from 'react';
import { API_QUERY_ID, menuHref, NAVIGATE_BACK_EVENT, NAVIGATE_EVENT, STORAGE_KEY } from '@/shared/config/storage';
import { ApiPatternsPage } from '@/pages/api-patterns';
import { ApiTestPage } from '@/pages/api-test';
import { GeneratorPage } from '@/pages/generator';
import { GuidePage } from '@/pages/guide';
import { PlannedPage } from '@/pages/planned';
import { SwaggerPage } from '@/pages/swagger';
import { MENU_ITEMS, type MenuItem } from '@/shared/config/menu';
import { loadRaw, save } from '@/shared/lib/io';
import { cn } from '@/shared/ui';
import { ButtonLink } from '@/shared/ui/sharedUI/Button';
import { MenuDrawer } from '@/widgets/app-menu';
import { IconGallery } from '@/widgets/icon-gallery';
import { GENERATORS } from './registry';

const IconSvg = ({ d, className }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={cn('w-5 h-5', className)} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const ICON_MENU = 'M4 6h16M4 12h16M4 18h16';
const ICON_SUN = 'M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m11.32 0 1.41 1.41M4.93 4.93l1.41 1.41M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z';
const ICON_BOOK = 'M12 6.5C10.5 5 8 4.5 4 4.5v14c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-14c-4 0-6.5.5-8 2Zm0 0v14';
const ICON_MOON = 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z';

/** 주소의 해시 `#/메뉴id` (menuHref 링크) → 메뉴 id, 없거나 모르는 id 면 null */
const menuFromHash = () => {
  const id = decodeURIComponent(window.location.hash.replace(/^#\/?/, ''));
  return MENU_ITEMS.some((m) => m.id === id && !m.tool) ? id : null;
};
/** 해시를 지운다 — 같은 링크를 다시 눌러도 hashchange 가 나도록, 새로 고침은 저장된 메뉴로 */
const clearHash = () => {
  if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
};

const headerBtn = 'shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2c3447] text-sm text-[#c9d1e3] hover:border-[#4a5570] hover:text-white';
/** 헤더 링크(ButtonLink) — 버튼 변형의 크기 · 밑줄을 걷어 내고 헤더 버튼과 같은 모양 */
const headerReset = 'w-auto h-auto min-w-0 grow-0 sm:h-auto md:w-auto md:h-auto md:min-w-0 no-underline';
const headerLink = cn(headerReset, headerBtn, 'flex-none sm:text-sm md:text-sm leading-none');
const headerLogo = cn(headerReset, 'group flex flex-col items-start justify-start gap-0 p-0 border-0 rounded-none text-left leading-[inherit]');

export default function App() {
  const [active, setActive] = useState(() => menuFromHash() ?? loadRaw(STORAGE_KEY.menu, MENU_ITEMS[0].id));
  const [menuOpen, setMenuOpen] = useState(false);
  const [iconsOpen, setIconsOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => save(STORAGE_KEY.menu, active), [active]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    save(STORAGE_KEY.theme, dark ? 'dark' : 'light');
  }, [dark]);

  const item = MENU_ITEMS.find((m) => m.id === active && !m.tool) ?? MENU_ITEMS[0];
  const gen = item.generatorId ? GENERATORS.find((g) => g.id === item.generatorId) : undefined;

  // 지나온 메뉴 기록 — "뒤로" 가 직전 화면으로 돌아가게 (이 탭이 열려 있는 동안만)
  const activeRef = useRef(active);
  activeRef.current = active;
  const historyRef = useRef<string[]>([]);
  const goTo = (id: string) => {
    if (id === activeRef.current) return;
    historyRef.current = [...historyRef.current, activeRef.current].slice(-20);
    setActive(id);
  };
  const goBack = () => {
    const prev = historyRef.current.pop() ?? API_QUERY_ID;
    setActive(prev);
  };
  const navRef = useRef({ goTo, goBack });

  // 헤더 높이 → CSS 변수 --app-header-h (페이지 툴바가 헤더 바로 아래에 sticky 로 붙는다)
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const apply = () => document.documentElement.style.setProperty('--app-header-h', `${el.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  navRef.current = { goTo, goBack };

  const select = (m: MenuItem) => {
    setMenuOpen(false);
    if (m.tool === 'icons') setIconsOpen(true);
    else goTo(m.id);
  };

  // 다른 화면에서 메뉴 이동 요청 (예: 출력 패널의 "실행 테스트 ▶", API 테스트의 "← 이전 화면")
  useEffect(() => {
    const go = (e: Event) => navRef.current.goTo((e as CustomEvent<string>).detail);
    const back = () => navRef.current.goBack();
    // 메뉴 링크(<a href="#/메뉴id">) — 읽고 바로 지운다
    const onHash = () => {
      const id = menuFromHash();
      clearHash();
      if (id) navRef.current.goTo(id);
    };
    clearHash();
    window.addEventListener(NAVIGATE_EVENT, go);
    window.addEventListener(NAVIGATE_BACK_EVENT, back);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener(NAVIGATE_EVENT, go);
      window.removeEventListener(NAVIGATE_BACK_EVENT, back);
    };
  }, []);

  let page: ReactNode;
  if (item.page === 'api-test') page = <ApiTestPage key="api-test" />;
  else if (item.page === 'swagger') page = <SwaggerPage key="swagger" />;
  else if (item.page === 'guide') page = <GuidePage key="guide" />;
  else if (item.page === 'api-patterns') page = <ApiPatternsPage key="api-patterns" />;
  else if (gen) page = <GeneratorPage key={gen.id} gen={gen} />;
  else page = <PlannedPage item={item} />;

  return (
    <div className="app min-h-screen flex flex-col">
      <header ref={headerRef} className="sticky top-0 z-40 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 sm:px-5 py-2 sm:py-2.5 bg-[#151a26] text-white">
        <ButtonLink tag="a" href={menuHref(API_QUERY_ID)} mode="text" title="API 연동으로 이동" addClass={headerLogo}>
          <b className="text-md text-white whitespace-nowrap group-hover:text-[#9cc3ff]">개발 자동화 프레임</b>
          {/* 부제는 모바일에서 숨김 — 헤더를 한 줄로 */}
          <span className="hidden sm:inline text-3xs md:text-2xs text-[#9aa3b5] break-keep">오프라인 코드 생성기 · 인터넷 연결 없이 동작</span>
        </ButtonLink>
        <span className="hidden md:flex items-center gap-2 pl-4 border-l border-[#2c3447] text-sm text-[#c9d1e3]">
          {item.step && <span className="px-1.5 py-0.5 rounded bg-blue-800 text-white text-3xs font-bold">STEP {item.step}</span>}
          <span>{item.title}</span>
          <span className="text-2xs text-[#7d879b]">{item.desc}</span>
        </span>
        <span className="flex-1" />
        {/* 버튼 묶음 — 자리가 모자라면 묶음째 다음 줄(오른쪽 정렬)로 */}
        <span className="ml-auto flex shrink-0 items-center gap-2">
          <ButtonLink tag="a" href={menuHref('guide')} mode="text" aria-label="사용 설명서" addClass={cn(headerLink, item.id === 'guide' && 'border-[#4a5570] text-white')}>
            <IconSvg d={ICON_BOOK} className="w-4 h-4" />
            <span className="hidden sm:inline">설명서</span>
          </ButtonLink>
          <button type="button" className={headerBtn} onClick={() => setDark(!dark)} aria-label={dark ? '라이트 모드로' : '다크 모드로'}>
            <IconSvg d={dark ? ICON_SUN : ICON_MOON} className="w-4 h-4" />
            <span className="hidden sm:inline">{dark ? '라이트' : '다크'}</span>
          </button>
          <button type="button" className={headerBtn} onClick={() => setMenuOpen(true)} aria-expanded={menuOpen}>
            <IconSvg d={ICON_MENU} className="w-4 h-4" />
            메뉴
          </button>
        </span>
      </header>
      <MenuDrawer open={menuOpen} active={item.id} onSelect={select} onClose={() => setMenuOpen(false)} />
      <IconGallery open={iconsOpen} onClose={() => setIconsOpen(false)} />
      {page}
    </div>
  );
}
