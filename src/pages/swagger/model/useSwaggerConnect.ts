import { useEffect, useMemo, useState } from 'react';
import { API_QUERY_ID, DEFAULT_TEST_SERVER, NAVIGATE_EVENT, STORAGE_KEY, type SwaggerSource } from '@/shared/config/storage';
import { gateFetch, gateSetCookie, gateStatus, type GateStatus, hasGate } from '@/shared/api/gate';
import { loadRaw, pickTextFile, remove, save } from '@/shared/lib/io';
import { generateApi } from '@/features/api-codegen';
import { type ApiInput, defaultApiInput, loadApiSettings, loadApiStack, METHOD_PATTERN, patchApiSettings, saveApiInput, saveApiStack } from '@/entities/api';
import { hostOf } from '@/shared/lib/url';
import { detectWrapper, type OpenApiDoc, type Operation, readOpenApi, resolveUnwrapKey, toApiInput, uniqueFnNames } from '@/features/swagger-import';
import type { Profile } from './types';
import { PUBLIC_SWAGGERS, publicSwaggerOf } from './publicSwaggers';
import { defaultServerUrl, newProfile, normalizeProfile, specCandidates, withSpecUrl } from '../lib/profile';

/** 받아 둔 문서 읽기 — 주소별 저장, 없으면 예전 방식(연결 정보별 하나)으로 저장된 문서 */
function loadDoc(p: Profile, url: string): OpenApiDoc | null {
  const u = url.trim();
  const raw = (u && loadRaw<unknown>(STORAGE_KEY.swagger.doc(p.id, u), null)) || (!u || (p.specUrls ?? []).length <= 1 ? loadRaw<unknown>(STORAGE_KEY.swagger.doc(p.id), null) : null);
  try {
    return raw ? readOpenApi(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Swagger 연결 화면의 상태와 동작.
 * - 연결 정보(프로필) 목록 · 저장, 게이트 상태, 문서 불러오기 · 로그인 쿠키
 * - API 고르기 · 미리보기 · "API 연동" 목록에 쌓기
 */
export function useSwaggerConnect() {
  const [profiles, setProfiles] = useState<Profile[]>(() => loadRaw<Profile[]>(STORAGE_KEY.swagger.profiles, []).map(normalizeProfile));
  const [prof, setProf] = useState<Profile>(() => {
    const id = loadRaw<string>(STORAGE_KEY.swagger.current, '');
    return profiles.find((p) => p.id === id) ?? profiles[0] ?? newProfile();
  });
  const [doc, setDocState] = useState<OpenApiDoc | null>(() => loadDoc(prof, prof.specUrl));
  /** 보이는 문서가 어느 Swagger 주소의 것인지 — 주소를 새로 입력하면 "연결 끊기" 대신 "연결" */
  const [docUrl, setDocUrl] = useState(() => prof.specUrl.trim());
  const setDoc = (d: OpenApiDoc | null, url: string) => {
    setDocState(d);
    setDocUrl(url.trim());
    // 다른 문서로 바뀌면 이전 문서의 검색 · 태그 · 메서드 조건을 비운다 (남으면 새 목록이 비어 보임)
    if (url.trim() !== docUrl) {
      setQ('');
      setTag('');
      setMethod('ALL');
    }
  };
  const connected = !!doc && docUrl === prof.specUrl.trim();
  const [loading, setLoading] = useState<string>('');
  const [msg, setMsg] = useState<{ tone: 'info' | 'warn' | 'error'; items: string[] } | null>(null);
  const [gate, setGate] = useState<GateStatus | null>(null);
  const [cookieText, setCookieText] = useState('');
  const [loginResult, setLoginResult] = useState<string>('');

  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [method, setMethod] = useState<'ALL' | 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'>('ALL');
  const [selected, setSelected] = useState<string[]>([]);
  const [previewKey, setPreviewKey] = useState('');
  const [stackVer, setStackVer] = useState(0);

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setProf((p) => ({ ...p, [k]: v }));
  const serverUrl = prof.serverUrl.trim() || defaultServerUrl(prof.specUrl, doc?.serverUrl);
  const stripPrefix = prof.stripPrefix.trim() || doc?.commonPrefix || '';

  useEffect(() => save(STORAGE_KEY.swagger.current, prof.id), [prof.id]);
  useEffect(() => {
    void gateStatus().then(setGate);
  }, []);

  const refreshGate = () => gateStatus().then(setGate);
  const cookieNames = gate?.cookies.find((c) => serverUrl && c.host === hostOf(serverUrl))?.names ?? [];

  /* ── 프로필 */
  const saveProfile = () => {
    const p = { ...prof, name: prof.name.trim() || prof.specUrl.replace(/^https?:\/\//, '').slice(0, 40) || '이름 없음' };
    const next = profiles.some((x) => x.id === p.id) ? profiles.map((x) => (x.id === p.id ? p : x)) : [...profiles, p];
    setProfiles(next);
    setProf(p);
    save(STORAGE_KEY.swagger.profiles, next);
    setMsg({ tone: 'info', items: [`연결 정보 "${p.name}" 을(를) 이 PC 에 저장했습니다.`] });
  };
  /** 저장된 연결이면 목록에도 반영 */
  const persist = (p: Profile) => {
    if (!profiles.some((x) => x.id === p.id)) return;
    const next = profiles.map((x) => (x.id === p.id ? p : x));
    setProfiles(next);
    save(STORAGE_KEY.swagger.profiles, next);
  };
  const switchProfile = (id: string) => {
    const p = id === '__new' ? newProfile() : profiles.find((x) => x.id === id);
    if (!p) return;
    setProf(p);
    setDoc(loadDoc(p, p.specUrl), p.specUrl);
    setSelected([]);
    setPreviewKey('');
    setMsg(null);
  };
  const deleteProfile = () => {
    const next = profiles.filter((x) => x.id !== prof.id);
    setProfiles(next);
    save(STORAGE_KEY.swagger.profiles, next);
    remove(STORAGE_KEY.swagger.doc(prof.id));
    for (const u of prof.specUrls ?? []) remove(STORAGE_KEY.swagger.doc(prof.id, u));
    switchProfile(next[0]?.id ?? '__new');
  };

  /* ── Swagger 주소 여러 개 */
  /** 드롭다운에서 주소 고르기 ('__new' = 새 주소 입력) — 받아 둔 문서가 있으면 바로 보여 준다 */
  const selectSpec = (url: string) => {
    const u = url === '__new' ? '' : url;
    const p = { ...prof, specUrl: u };
    setProf(p);
    persist(p);
    setDoc(u ? loadDoc(p, u) : null, u);
    setSelected([]);
    setPreviewKey('');
    setMsg(u ? null : { tone: 'info', items: ['새 Swagger 주소를 입력하고 "연결" 또는 "주소 추가" 를 누르세요.'] });
  };
  /** 입력한 주소를 목록에 추가 (연결은 하지 않음) */
  const addSpecUrl = () => {
    const u = prof.specUrl.trim();
    if (!u) return setMsg({ tone: 'error', items: ['추가할 Swagger 주소를 입력하세요.'] });
    if ((prof.specUrls ?? []).includes(u)) return setMsg({ tone: 'info', items: ['이미 목록에 있는 주소입니다.'] });
    const p = withSpecUrl(prof, u);
    setProf(p);
    persist(p);
    setMsg({ tone: 'info', items: [`Swagger 주소를 추가했습니다 (${(p.specUrls ?? []).length}개). "연결" 을 누르면 이 주소의 문서를 불러옵니다.`] });
  };
  /** 고른 주소를 목록에서 빼기 (받아 둔 문서도 지움) */
  const removeSpecUrl = () => {
    const u = prof.specUrl.trim();
    const list = (prof.specUrls ?? []).filter((x) => x !== u);
    const titles = { ...prof.specTitles };
    delete titles[u];
    remove(STORAGE_KEY.swagger.doc(prof.id, u));
    const p = { ...prof, specUrls: list, specTitles: titles, specUrl: list[0] ?? '' };
    setProf(p);
    persist(p);
    setDoc(p.specUrl ? loadDoc(p, p.specUrl) : null, p.specUrl);
    setSelected([]);
    setPreviewKey('');
    setMsg({ tone: 'info', items: [`목록에서 뺐습니다: ${u}`] });
  };

  /* ── 문서 불러오기 */
  const accept = (raw: unknown, from: string, cur: Profile = prof) => {
    const prof = cur;
    const d = readOpenApi(raw);
    const spec = prof.specUrl.trim();
    setDoc(d, spec);
    save(STORAGE_KEY.swagger.doc(prof.id, spec || undefined), raw);
    // 연결에 성공하면 연결 정보도 저장 (새로고침해도 문서 · 설정 유지). 주소는 목록에 추가 → 2개 이상이면 드롭다운
    const base = spec && from !== '파일' ? withSpecUrl(prof, spec) : prof;
    const p = {
      ...base,
      specTitles: spec && d.title ? { ...base.specTitles, [spec]: d.title } : base.specTitles,
      name: prof.name.trim() || d.title || prof.specUrl.replace(/^https?:\/\//, '').slice(0, 40) || '이름 없음',
    };
    const next = profiles.some((x) => x.id === p.id) ? profiles.map((x) => (x.id === p.id ? p : x)) : [...profiles, p];
    setProfiles(next);
    setProf(p);
    save(STORAGE_KEY.swagger.profiles, next);
    setSelected([]);
    setPreviewKey('');
    setMsg({
      tone: 'info',
      items: [`"${d.title || '이름 없는 문서'}" (OpenAPI ${d.version}) — API ${d.ops.length}개를 불러왔습니다.`, `문서 주소: ${from}`, ...(d.commonPrefix ? [`공통 경로 "${d.commonPrefix}" 를 prefix 로 씁니다 (아래에서 바꿀 수 있음).`] : [])],
    });
  };

  const connect = async (cur: Profile = prof) => {
    const prof = cur;
    if (!prof.specUrl.trim()) return setMsg({ tone: 'error', items: ['Swagger 주소를 입력하세요.'] });
    if (!hasGate()) return setMsg({ tone: 'error', items: ['게이트로 연 페이지에서만 서버에 연결할 수 있습니다. 터미널에서 npm run gate 를 실행하고 열린 주소(http://127.0.0.1:5180)에서 다시 시도하세요. 프레임을 고치는 중이면 npm run dev 주소에서도 됩니다.', '게이트 없이 쓰려면 문서(JSON) 파일을 받아 "파일로 불러오기"를 쓰세요.'] });
    setLoading('connect');
    setMsg(null);
    const tried: string[] = [];
    try {
      for (const url of specCandidates(prof.specUrl)) {
        try {
          const r = await gateFetch(url, { headers: { accept: 'application/json' } });
          tried.push(`${url} → ${r.status}`);
          if (!r.ok) continue;
          const text = await r.text();
          let raw: unknown;
          try {
            raw = JSON.parse(text);
          } catch {
            continue; // Swagger 화면(HTML) 등
          }
          if (raw && typeof raw === 'object' && 'paths' in raw) {
            accept(raw, url, prof);
            return;
          }
        } catch (e) {
          tried.push(`${url} → ${(e as Error).message}`);
          if (/게이트/.test((e as Error).message)) break; // 서버 자체에 연결 불가
        }
      }
      setMsg({ tone: 'error', items: ['Swagger 문서(JSON)를 찾지 못했습니다. Swagger 화면 상단의 문서 링크(…-json, api-docs 등)를 직접 넣어 보세요.', ...tried.slice(0, 8)] });
    } finally {
      setLoading('');
    }
  };

  /** 공개 예시 연결 — 이미 저장한 연결이 있으면 그것으로, 없으면 새 연결 정보로. 게이트가 있으면 늘 새로 받고(잘못 저장된 문서도 바로잡힘), 없으면 받아 둔 문서를 보여 준다 */
  const openPublic = (id: string) => {
    const ex = PUBLIC_SWAGGERS.find((x) => x.id === id);
    if (!ex) return;
    const saved = profiles.find((x) => x.specUrl.trim() === ex.specUrl || (x.specUrls ?? []).includes(ex.specUrl));
    const p = saved ? { ...saved, specUrl: ex.specUrl } : { ...newProfile(), name: `공개 예시 · ${ex.name}`, specUrl: ex.specUrl };
    setProf(p);
    setSelected([]);
    setPreviewKey('');
    const d = loadDoc(p, p.specUrl);
    setDoc(d, p.specUrl);
    if (d && !hasGate()) setMsg({ tone: 'info', items: [`공개 예시 "${ex.name}" — 받아 둔 문서(API ${d.ops.length}개)를 보여 줍니다. 새로 받으려면 게이트(npm run gate)로 여세요.`] });
    else void connect(p);
  };

  /** 연결 끊기 — 받아 둔 문서만 지운다 (주소 · 연결 정보 · 쌓은 API 는 그대로, "연결" 으로 다시 불러옴). API 연동의 Swagger API 드롭다운도 문서가 없으면 숨는다 */
  const disconnect = () => {
    remove(STORAGE_KEY.swagger.doc(prof.id, prof.specUrl.trim() || undefined));
    setDoc(null, prof.specUrl);
    setSelected([]);
    setPreviewKey('');
    setMsg({ tone: 'info', items: ['연결을 끊었습니다 (받아 둔 문서를 지움). 주소 · 연결 정보 · 쌓은 API 는 그대로이고, "연결" 으로 다시 불러옵니다.'] });
  };

  const loadFile = async () => {
    const text = await pickTextFile('.json');
    if (!text) return;
    try {
      accept(JSON.parse(text), '파일');
    } catch (e) {
      setMsg({ tone: 'error', items: [`문서를 읽지 못했습니다: ${(e as Error).message}`] });
    }
  };

  /* ── 인증 */
  const applyCookie = async () => {
    if (!serverUrl) return setMsg({ tone: 'error', items: ['API 서버 주소를 먼저 정하세요.'] });
    try {
      const names = await gateSetCookie(serverUrl, cookieText.trim());
      setMsg({ tone: 'info', items: [names.length ? `쿠키 ${names.join(', ')} 를 게이트에 넣었습니다. 이후 요청에 함께 보냅니다.` : '게이트의 쿠키를 비웠습니다.'] });
      setCookieText('');
      void refreshGate();
    } catch (e) {
      setMsg({ tone: 'error', items: [(e as Error).message] });
    }
  };
  const runLogin = async () => {
    const m = new RegExp(`^(${METHOD_PATTERN})?\\s*(\\S+)$`, 'i').exec(prof.loginRequest.trim());
    if (!m || !serverUrl) return setMsg({ tone: 'error', items: ['로그인 요청을 "GET /경로?값=..." 형태로 넣고 API 서버 주소를 확인하세요.'] });
    const url = /^https?:/.test(m[2]) ? m[2] : `${serverUrl}${m[2].startsWith('/') ? '' : '/'}${m[2]}`;
    setLoading('login');
    try {
      const r = await gateFetch(url, { method: (m[1] ?? 'GET').toUpperCase() });
      const stored = r.headers.get('x-gate-stored-cookies');
      const body = (await r.text()).slice(0, 300);
      setLoginResult(`${r.status} ${r.statusText} · ${stored ? `쿠키 보관: ${stored}` : '받은 쿠키 없음'}${body ? `\n${body}` : ''}`);
      void refreshGate();
    } catch (e) {
      setLoginResult(`실패: ${(e as Error).message}`);
    } finally {
      setLoading('');
    }
  };

  /* ── 프로젝트 설정 반영 */
  const applySettings = () => {
    patchApiSettings({ stripPrefix });
    if (serverUrl) save(STORAGE_KEY.tester.baseUrl, serverUrl);
    setMsg({ tone: 'info', items: [`프로젝트 설정의 prefix 를 "${stripPrefix}" 로, API 테스트의 서버 주소를 "${serverUrl}" 로 바꿨습니다.`, 'apiClient 의 prefixUrl 이 서버 주소 + prefix 를 가리키는지 확인하세요.'] });
  };

  /* ── 목록 */
  const tags = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of doc?.ops ?? []) m.set(o.tag, (m.get(o.tag) ?? 0) + 1);
    return [...m];
  }, [doc]);
  const filtered = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (doc?.ops ?? []).filter((o) => {
      if (tag && o.tag !== tag) return false;
      if (method !== 'ALL' && o.method !== method) return false;
      const hay = `${o.method} ${o.path} ${o.summary} ${o.operationId} ${o.tag}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [doc, q, tag, method]);

  const stack = useMemo(() => loadApiStack(), [stackVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const stackedFrom = new Set(stack.map((s) => s.schema?.from).filter(Boolean));

  // 공통 응답 래퍼 — 비우면 문서에서 찾은 감싸개({ success, data } 꼴), '-' 는 풀지 않음
  const wrapper = useMemo(() => (doc ? detectWrapper(doc) : null), [doc]);
  const unwrapKey = resolveUnwrapKey(prof.unwrapKey, wrapper);
  const convert = (op: Operation) => toApiInput(doc!, op, { ...defaultApiInput(), ...loadRaw<Partial<ApiInput>>(STORAGE_KEY.swagger.base, {}) }, { unwrapKey });
  const preview = useMemo(() => {
    const op = doc?.ops.find((o) => o.key === previewKey);
    if (!op) return null;
    const conv = convert(op);
    const settings = { ...loadApiSettings(), stripPrefix };
    const res = generateApi(conv.input, settings, 3);
    const types = res.files.find((f) => f.path.startsWith('model/'))?.code ?? '';
    return { op, ...conv, types, warnings: res.warnings };
  }, [doc, previewKey, unwrapKey, stripPrefix]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (k: string) => setSelected((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  const allShown = filtered.length > 0 && filtered.every((o) => selected.includes(o.key));
  const toggleAll = () => setSelected((s) => (allShown ? s.filter((k) => !filtered.some((o) => o.key === k)) : [...new Set([...s, ...filtered.map((o) => o.key)])]));

  /** 선택한 API 를 쌓기 목록에 넣는다 (같은 Swagger API 는 갱신) */
  const addToStack = (keys: string[], go: boolean) => {
    if (!doc || !keys.length) return;
    const ops = doc.ops.filter((o) => keys.includes(o.key));
    const list = loadApiStack();
    const notes: string[] = [];
    const fresh: ApiInput[] = [];
    let updated = 0;
    for (const op of ops) {
      const { input, notes: n } = convert(op);
      notes.push(...n.map((x) => `[${op.method} ${op.path}] ${x}`));
      const i = list.findIndex((s) => s.schema?.from === op.key);
      if (i >= 0) {
        list[i] = { ...input, fnName: list[i].fnName, domain: list[i].domain, typeName: list[i].typeName };
        updated++;
      } else fresh.push(input);
    }
    uniqueFnNames(fresh, list.map((s) => s.fnName));
    const next = [...list, ...fresh];
    saveApiStack(next);
    // 입력창에는 마지막으로 고른 API 를 띄운다
    const focus = fresh[fresh.length - 1] ?? next.find((s) => s.schema?.from === ops[ops.length - 1].key);
    if (focus) saveApiInput(focus);
    applySettingsSilently();
    setStackVer((v) => v + 1);
    setSelected([]);
    setMsg({
      tone: notes.length ? 'warn' : 'info',
      items: [`API ${fresh.length}개를 새로 쌓고 ${updated}개를 갱신했습니다. (쌓인 API 총 ${next.length}개)`, ...notes.slice(0, 12), ...(notes.length > 12 ? [`… 외 ${notes.length - 12}건`] : [])],
    });
    if (go) window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: API_QUERY_ID }));
  };
  const applySettingsSilently = () => {
    // 공개 예시는 이 예시에 맞춘다 (사내 서버 · 다른 예시의 prefix · 서버 주소가 남아 엉뚱한 곳으로 요청하지 않게)
    const isPublic = !!publicSwaggerOf(prof.specUrl);
    if (isPublic ? loadApiSettings().stripPrefix !== stripPrefix : !loadApiSettings().stripPrefix && stripPrefix) patchApiSettings({ stripPrefix });
    // API 테스트 서버 주소가 기본값이면 이 서버로
    const cur2 = loadRaw<string>(STORAGE_KEY.tester.baseUrl, '');
    if (serverUrl && (isPublic || !cur2 || cur2 === DEFAULT_TEST_SERVER)) save(STORAGE_KEY.tester.baseUrl, serverUrl);
  };

  // 지금 연결한 문서를 API 연동 화면의 드롭다운에서도 고를 수 있게 출처를 남긴다 — 쌓지 않고 넘어가도 그 문서가 나온다.
  // 문서가 바뀐 때에는 prefix · 테스트 서버 주소도 쌓을 때와 같은 규칙으로 맞춘다
  useEffect(() => {
    if (!doc || !connected) return;
    const source: SwaggerSource = { profileId: prof.id, specUrl: docUrl, title: doc.title, unwrapKey };
    const old = loadRaw<SwaggerSource | null>(STORAGE_KEY.swagger.source, null);
    save(STORAGE_KEY.swagger.source, source);
    if (old?.profileId !== source.profileId || old.specUrl !== source.specUrl) applySettingsSilently();
  }, [doc, connected, prof.id, docUrl, unwrapKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const gateOn = hasGate();

  /** 이 연결에 등록한 Swagger 주소 (2개 이상이면 드롭다운) */
  const specList = prof.specUrls ?? [];

  return { wrapper, specList, selectSpec, addSpecUrl, removeSpecUrl, profiles, prof, doc, connected, loading, msg, cookieText, setCookieText, loginResult, q, setQ, tag, setTag, method, setMethod, selected, previewKey, setPreviewKey, set, serverUrl, refreshGate, cookieNames, saveProfile, switchProfile, deleteProfile, connect, disconnect, loadFile, applyCookie, runLogin, applySettings, tags, filtered, stackedFrom, preview, toggle, allShown, toggleAll, addToStack, gateOn, openPublic };
}
