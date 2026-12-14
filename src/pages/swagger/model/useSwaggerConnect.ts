import { useEffect, useMemo, useState } from 'react';
import { API_QUERY_ID, DEFAULT_TEST_SERVER, NAVIGATE_EVENT, STORAGE_KEY } from '@/shared/config/storage';
import { gateFetch, gateSetCookie, gateStatus, type GateStatus, hasGate } from '@/shared/api/gate';
import { loadRaw, pickTextFile, remove, save } from '@/shared/lib/io';
import { generateApi } from '@/features/api-codegen';
import { type ApiInput, type ApiSettings, defaultApiInput, defaultApiSettings } from '@/entities/api';
import { type OpenApiDoc, type Operation, readOpenApi, toApiInput, uniqueFnNames } from '@/features/swagger-import';
import type { Profile } from './types';
import { newProfile, originOf, specCandidates } from '../lib/profile';

/**
 * Swagger 연결 화면의 상태와 동작.
 * - 연결 정보(프로필) 목록 · 저장, 게이트 상태, 문서 불러오기 · 로그인 쿠키
 * - API 고르기 · 미리보기 · "API 연동" 목록에 쌓기
 */
export function useSwaggerConnect() {
  const [profiles, setProfiles] = useState<Profile[]>(() => loadRaw(STORAGE_KEY.swagger.profiles, []));
  const [prof, setProf] = useState<Profile>(() => {
    const id = loadRaw<string>(STORAGE_KEY.swagger.current, '');
    return profiles.find((p) => p.id === id) ?? profiles[0] ?? newProfile();
  });
  const [doc, setDoc] = useState<OpenApiDoc | null>(() => {
    const raw = loadRaw<unknown>(STORAGE_KEY.swagger.doc(prof.id), null);
    try {
      return raw ? readOpenApi(raw) : null;
    } catch {
      return null;
    }
  });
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
  const serverUrl = prof.serverUrl.trim() || originOf(prof.specUrl) || (doc?.serverUrl && /^https?:/.test(doc.serverUrl) ? originOf(doc.serverUrl) : '');
  const stripPrefix = prof.stripPrefix.trim() || doc?.commonPrefix || '';

  useEffect(() => save(STORAGE_KEY.swagger.current, prof.id), [prof.id]);
  useEffect(() => {
    void gateStatus().then(setGate);
  }, []);

  const refreshGate = () => gateStatus().then(setGate);
  const cookieNames = gate?.cookies.find((c) => serverUrl && c.host === new URL(serverUrl).host)?.names ?? [];

  /* ── 프로필 */
  const saveProfile = () => {
    const p = { ...prof, name: prof.name.trim() || prof.specUrl.replace(/^https?:\/\//, '').slice(0, 40) || '이름 없음' };
    const next = profiles.some((x) => x.id === p.id) ? profiles.map((x) => (x.id === p.id ? p : x)) : [...profiles, p];
    setProfiles(next);
    setProf(p);
    save(STORAGE_KEY.swagger.profiles, next);
    setMsg({ tone: 'info', items: [`연결 정보 "${p.name}" 을(를) 이 PC 에 저장했습니다.`] });
  };
  const switchProfile = (id: string) => {
    const p = id === '__new' ? newProfile() : profiles.find((x) => x.id === id);
    if (!p) return;
    setProf(p);
    const raw = loadRaw<unknown>(STORAGE_KEY.swagger.doc(p.id), null);
    try {
      setDoc(raw ? readOpenApi(raw) : null);
    } catch {
      setDoc(null);
    }
    setSelected([]);
    setPreviewKey('');
    setMsg(null);
  };
  const deleteProfile = () => {
    const next = profiles.filter((x) => x.id !== prof.id);
    setProfiles(next);
    save(STORAGE_KEY.swagger.profiles, next);
    remove(STORAGE_KEY.swagger.doc(prof.id));
    switchProfile(next[0]?.id ?? '__new');
  };

  /* ── 문서 불러오기 */
  const accept = (raw: unknown, from: string) => {
    const d = readOpenApi(raw);
    setDoc(d);
    save(STORAGE_KEY.swagger.doc(prof.id), raw);
    // 연결에 성공하면 연결 정보도 저장 (새로고침해도 문서 · 설정 유지)
    const p = { ...prof, name: prof.name.trim() || d.title || prof.specUrl.replace(/^https?:\/\//, '').slice(0, 40) || '이름 없음' };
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

  const connect = async () => {
    if (!prof.specUrl.trim()) return setMsg({ tone: 'error', items: ['Swagger 주소를 입력하세요.'] });
    if (!hasGate()) return setMsg({ tone: 'error', items: ['게이트로 연 페이지에서만 서버에 연결할 수 있습니다. 터미널에서 npm run gate 를 실행하고 열린 주소(http://127.0.0.1:5180)에서 다시 시도하세요.', '게이트 없이 쓰려면 문서(JSON) 파일을 받아 "파일로 불러오기"를 쓰세요.'] });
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
            accept(raw, url);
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
    const m = /^(GET|POST|PUT|PATCH|DELETE)?\s*(\S+)$/i.exec(prof.loginRequest.trim());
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
    const cur = loadRaw<Partial<ApiSettings>>(STORAGE_KEY.apiQuery.settings, {});
    save(STORAGE_KEY.apiQuery.settings, { ...defaultApiSettings(), ...cur, stripPrefix });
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

  const stack = useMemo(() => loadRaw<ApiInput[]>(STORAGE_KEY.apiQuery.stack, []), [stackVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const stackedFrom = new Set(stack.map((s) => s.schema?.from).filter(Boolean));

  const convert = (op: Operation) => toApiInput(doc!, op, { ...defaultApiInput(), ...loadRaw<Partial<ApiInput>>(STORAGE_KEY.swagger.base, {}) }, { unwrapKey: prof.unwrapKey });
  const preview = useMemo(() => {
    const op = doc?.ops.find((o) => o.key === previewKey);
    if (!op) return null;
    const conv = convert(op);
    const settings = { ...defaultApiSettings(), ...loadRaw<Partial<ApiSettings>>(STORAGE_KEY.apiQuery.settings, {}), stripPrefix };
    const res = generateApi(conv.input, settings, 3);
    const types = res.files.find((f) => f.path.startsWith('model/'))?.code ?? '';
    return { op, ...conv, types, warnings: res.warnings };
  }, [doc, previewKey, prof.unwrapKey, stripPrefix]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (k: string) => setSelected((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  const allShown = filtered.length > 0 && filtered.every((o) => selected.includes(o.key));
  const toggleAll = () => setSelected((s) => (allShown ? s.filter((k) => !filtered.some((o) => o.key === k)) : [...new Set([...s, ...filtered.map((o) => o.key)])]));

  /** 선택한 API 를 쌓기 목록에 넣는다 (같은 Swagger API 는 갱신) */
  const addToStack = (keys: string[], go: boolean) => {
    if (!doc || !keys.length) return;
    const ops = doc.ops.filter((o) => keys.includes(o.key));
    const list = [...loadRaw<ApiInput[]>(STORAGE_KEY.apiQuery.stack, [])];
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
    save(STORAGE_KEY.apiQuery.stack, next);
    // 입력창에는 마지막으로 고른 API 를 띄운다
    const focus = fresh[fresh.length - 1] ?? next.find((s) => s.schema?.from === ops[ops.length - 1].key);
    if (focus) save(STORAGE_KEY.apiQuery.input, focus);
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
    const cur = loadRaw<Partial<ApiSettings>>(STORAGE_KEY.apiQuery.settings, {});
    if (!cur.stripPrefix && stripPrefix) save(STORAGE_KEY.apiQuery.settings, { ...defaultApiSettings(), ...cur, stripPrefix });
    // API 테스트 서버 주소가 기본값이면 이 서버로
    const cur2 = loadRaw<string>(STORAGE_KEY.tester.baseUrl, '');
    if (serverUrl && (!cur2 || cur2 === DEFAULT_TEST_SERVER)) save(STORAGE_KEY.tester.baseUrl, serverUrl);
  };

  const gateOn = hasGate();

  return { profiles, prof, doc, loading, msg, cookieText, setCookieText, loginResult, q, setQ, tag, setTag, method, setMethod, selected, previewKey, setPreviewKey, set, serverUrl, refreshGate, cookieNames, saveProfile, switchProfile, deleteProfile, connect, loadFile, applyCookie, runLogin, applySettings, tags, filtered, stackedFrom, preview, toggle, allShown, toggleAll, addToStack, gateOn };
}
