/**
 * Swagger 연결 페이지.
 * 게이트로 Swagger(OpenAPI) 문서를 불러와 API 를 고르면, "API 연동" 입력값(주소 · 파라미터 · 요청/응답 구조)을 자동으로 채워 쌓는다.
 * 연결 정보(프로필)와 문서는 이 PC 의 브라우저 저장소에만 남는다.
 */
import { useEffect, useMemo, useState } from 'react';
import { CodeBlock } from '../framework/CodeBlock';
import { gateFetch, gateSetCookie, gateStatus, hasGate, type GateStatus } from '../framework/gate';
import { loadRaw, pickTextFile, save } from '../framework/io';
import { ChipGroup, cn, Field, InBadge, Input, MethodPill, Notice, PARAM_TONE, PrimaryButton, Section, SelectBox, StatusBadge, TextArea, ToolButton } from '../framework/ui';
import { apiItemKey, generateApi } from '../generators/apiQuery/generate';
import { defaultApiInput, defaultApiSettings, type ApiInput, type ApiSettings } from '../generators/apiQuery/model';
import { readOpenApi, toApiInput, uniqueFnNames, type OpenApiDoc, type Operation } from './openapi';

interface Profile {
  id: string;
  name: string;
  /** Swagger 화면 주소 또는 문서(JSON) 주소 */
  specUrl: string;
  /** 실제 API 서버 origin (비우면 문서 주소의 origin) */
  serverUrl: string;
  /** apiClient prefixUrl 에 들어 있는 공통 경로 (비우면 문서의 공통 prefix) */
  stripPrefix: string;
  /** 공통 응답 래퍼 키 (예: data) */
  unwrapKey: string;
  /** 로그인 요청 (예: GET /auth/fake-login?userId=...) */
  loginRequest: string;
}

const newProfile = (): Profile => ({ id: `s${Date.now().toString(36)}`, name: '', specUrl: '', serverUrl: '', stripPrefix: '', unwrapKey: '', loginRequest: '' });

/** Swagger 화면 주소에서 문서(JSON) 주소 후보 */
function specCandidates(url: string): string[] {
  const u = url.trim().replace(/#.*$/, '');
  const base = u.replace(/\/(index\.html)?$/, '').replace(/\/+$/, '');
  const origin = (() => {
    try {
      return new URL(u).origin;
    } catch {
      return '';
    }
  })();
  const list = [
    u,
    `${base}-json`, // NestJS: /swagger → /swagger-json
    `${base}/swagger-json`,
    `${base}/v3/api-docs`,
    `${base}/swagger/v1/swagger.json`,
    `${base}/openapi.json`,
    `${base}/swagger.json`,
    `${base}/api-docs`,
    `${base}/api-json`,
    `${origin}/v3/api-docs`,
    `${origin}/swagger/v1/swagger.json`,
  ];
  return [...new Set(list.filter((x) => /^https?:\/\//.test(x)))];
}

const originOf = (url: string) => {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
};

export function SwaggerPage() {
  const [profiles, setProfiles] = useState<Profile[]>(() => loadRaw('swagger:profiles', []));
  const [prof, setProf] = useState<Profile>(() => {
    const id = loadRaw<string>('swagger:current', '');
    return profiles.find((p) => p.id === id) ?? profiles[0] ?? newProfile();
  });
  const [doc, setDoc] = useState<OpenApiDoc | null>(() => {
    const raw = loadRaw<unknown>(`swagger:doc:${prof.id}`, null);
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

  useEffect(() => save('swagger:current', prof.id), [prof.id]);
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
    save('swagger:profiles', next);
    setMsg({ tone: 'info', items: [`연결 정보 "${p.name}" 을(를) 이 PC 에 저장했습니다.`] });
  };
  const switchProfile = (id: string) => {
    const p = id === '__new' ? newProfile() : profiles.find((x) => x.id === id);
    if (!p) return;
    setProf(p);
    const raw = loadRaw<unknown>(`swagger:doc:${p.id}`, null);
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
    save('swagger:profiles', next);
    localStorage.removeItem(`dev-generator:swagger:doc:${prof.id}`);
    switchProfile(next[0]?.id ?? '__new');
  };

  /* ── 문서 불러오기 */
  const accept = (raw: unknown, from: string) => {
    const d = readOpenApi(raw);
    setDoc(d);
    save(`swagger:doc:${prof.id}`, raw);
    // 연결에 성공하면 연결 정보도 저장 (새로고침해도 문서 · 설정 유지)
    const p = { ...prof, name: prof.name.trim() || d.title || prof.specUrl.replace(/^https?:\/\//, '').slice(0, 40) || '이름 없음' };
    const next = profiles.some((x) => x.id === p.id) ? profiles.map((x) => (x.id === p.id ? p : x)) : [...profiles, p];
    setProfiles(next);
    setProf(p);
    save('swagger:profiles', next);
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
    const cur = loadRaw<Partial<ApiSettings>>('api-query:settings', {});
    save('api-query:settings', { ...defaultApiSettings(), ...cur, stripPrefix });
    if (serverUrl) save('tester:baseUrl', serverUrl);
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

  const stack = useMemo(() => loadRaw<ApiInput[]>('api-query:stack', []), [stackVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const stackedFrom = new Set(stack.map((s) => s.schema?.from).filter(Boolean));

  const convert = (op: Operation) => toApiInput(doc!, op, { ...defaultApiInput(), ...loadRaw<Partial<ApiInput>>('swagger:base', {}) }, { unwrapKey: prof.unwrapKey });
  const preview = useMemo(() => {
    const op = doc?.ops.find((o) => o.key === previewKey);
    if (!op) return null;
    const conv = convert(op);
    const settings = { ...defaultApiSettings(), ...loadRaw<Partial<ApiSettings>>('api-query:settings', {}), stripPrefix };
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
    const list = [...loadRaw<ApiInput[]>('api-query:stack', [])];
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
    save('api-query:stack', next);
    // 입력창에는 마지막으로 고른 API 를 띄운다
    const focus = fresh[fresh.length - 1] ?? next.find((s) => s.schema?.from === ops[ops.length - 1].key);
    if (focus) save('api-query:input', focus);
    applySettingsSilently();
    setStackVer((v) => v + 1);
    setSelected([]);
    setMsg({
      tone: notes.length ? 'warn' : 'info',
      items: [`API ${fresh.length}개를 새로 쌓고 ${updated}개를 갱신했습니다. (쌓인 API 총 ${next.length}개)`, ...notes.slice(0, 12), ...(notes.length > 12 ? [`… 외 ${notes.length - 12}건`] : [])],
    });
    if (go) window.dispatchEvent(new CustomEvent('dev-generator:navigate', { detail: 'api-query' }));
  };
  const applySettingsSilently = () => {
    const cur = loadRaw<Partial<ApiSettings>>('api-query:settings', {});
    if (!cur.stripPrefix && stripPrefix) save('api-query:settings', { ...defaultApiSettings(), ...cur, stripPrefix });
    // API 테스트 서버 주소가 기본값이면 이 서버로
    const cur2 = loadRaw<string>('tester:baseUrl', '');
    if (serverUrl && (!cur2 || cur2 === 'http://localhost:8080')) save('tester:baseUrl', serverUrl);
  };

  const gateOn = hasGate();

  return (
    <div className="split">
      {/* 왼쪽: 연결 · 인증 · 목록 */}
      <div className="flex flex-col gap-3 min-w-0">
        <Section
          step={1}
          tone="blue"
          title="Swagger 연결"
          desc="Swagger 주소와 서버 정보를 넣고 연결하면 API 목록을 불러옵니다. 연결 정보는 이 PC 에만 저장됩니다."
          aside={<StatusBadge tone={gateOn ? 'teal' : 'gray'}>{gateOn ? '게이트 연결됨' : '게이트 없음'}</StatusBadge>}
        >
          {!gateOn && (
            <Notice
              tone="warn"
              items={[
                '지금은 파일(file://)로 열려 있어 다른 서버를 부를 수 없습니다.',
                '터미널에서 npm run build 후 npm run gate 를 실행하면 http://127.0.0.1:5180 이 열립니다. 그 주소에서 연결하세요.',
                '게이트 없이: Swagger 문서(JSON)를 파일로 받아 "파일로 불러오기" 를 쓸 수 있습니다.',
              ]}
            />
          )}
          <div className="flex gap-2 items-end">
            <Field label="저장한 연결" addClass="flex-1">
              <SelectBox
                value={profiles.some((p) => p.id === prof.id) ? prof.id : '__new'}
                options={[...profiles.map((p) => ({ value: p.id, label: p.name })), { value: '__new', label: '+ 새 연결' }]}
                onChange={switchProfile}
              />
            </Field>
            {profiles.some((p) => p.id === prof.id) && (
              <ToolButton addClass="h-10 md:h-10 lg:h-10" onClick={deleteProfile}>
                삭제
              </ToolButton>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-3 gap-y-2">
            <Field label="이름">
              <Input value={prof.name} placeholder="예: 정시 API (dev)" onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field label="Swagger 주소 *" hint="Swagger 화면 주소 또는 문서(JSON) 주소">
              <Input mono value={prof.specUrl} placeholder="https://api.example.com/swagger" onChange={(e) => set('specUrl', e.target.value)} />
            </Field>
            <Field label="API 서버 주소" hint={`비우면 ${originOf(prof.specUrl) || 'Swagger 주소의 origin'}`}>
              <Input mono value={prof.serverUrl} placeholder={originOf(prof.specUrl) || 'https://api.example.com'} onChange={(e) => set('serverUrl', e.target.value)} />
            </Field>
            <Field label="공통 prefix" hint={`apiClient prefixUrl 에 포함된 경로. 비우면 ${doc?.commonPrefix ? `"${doc.commonPrefix}"` : '문서의 공통 경로'}`}>
              <Input mono value={prof.stripPrefix} placeholder={doc?.commonPrefix || '/api/v1'} onChange={(e) => set('stripPrefix', e.target.value)} />
            </Field>
            <Field label="공통 응답 래퍼 키" hint="응답이 { data: … } 처럼 감싸여 있으면 data. 스키마에 그 키가 있을 때만 적용">
              <Input mono value={prof.unwrapKey} placeholder="(없음)" onChange={(e) => set('unwrapKey', e.target.value)} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <PrimaryButton onClick={connect} disabled={loading === 'connect'}>
              {loading === 'connect' ? '불러오는 중…' : '연결 ▶'}
            </PrimaryButton>
            <ToolButton onClick={saveProfile}>연결 정보 저장</ToolButton>
            <ToolButton onClick={loadFile}>파일로 불러오기</ToolButton>
            {doc && <ToolButton onClick={applySettings}>프로젝트 설정에 반영</ToolButton>}
          </div>
          {msg && <Notice tone={msg.tone} items={msg.items} />}
        </Section>

        {gateOn && (
          <Section step={2} tone="rose" title="인증" desc="로그인이 필요한 API 는 게이트가 쿠키를 보관해 함께 보냅니다. 게이트를 끄면 쿠키도 사라집니다.">
            <div className="flex flex-wrap items-center gap-2 text-2xs">
              <span className="text-gray-500">{serverUrl ? new URL(serverUrl).host : '서버 주소 없음'} 쿠키:</span>
              {cookieNames.length ? cookieNames.map((n) => <StatusBadge key={n} tone="teal" size="sm">{n}</StatusBadge>) : <span className="text-gray-400">없음</span>}
              <ToolButton addClass="h-7 md:h-7 lg:h-7 text-2xs" onClick={() => void refreshGate()}>
                새로고침
              </ToolButton>
            </div>
            <Field label="로그인 요청 (선택)" hint="서버가 쿠키를 내려 주는 요청. 예: GET /경로/auth/login?userId=… — 받은 쿠키는 게이트가 보관">
              <div className="flex gap-2">
                <Input mono value={prof.loginRequest} placeholder="GET /api/auth/dev-login?userId=tester" onChange={(e) => set('loginRequest', e.target.value)} />
                <ToolButton addClass="shrink-0 h-10 md:h-10 lg:h-10" onClick={runLogin} disabled={loading === 'login'}>
                  {loading === 'login' ? '요청 중…' : '로그인 실행'}
                </ToolButton>
              </div>
            </Field>
            {loginResult && <pre className="text-2xs font-mono whitespace-pre-wrap break-all bg-grayBlue-50 rounded-lg px-3 py-2 text-gray-700">{loginResult}</pre>}
            <Field label="또는 쿠키 직접 넣기" hint="브라우저 개발자도구 › Application › Cookies 에서 복사한 값 (a=1; b=2). 비우고 넣으면 삭제">
              <div className="flex gap-2">
                <TextArea mono rows={2} value={cookieText} placeholder="token=eyJ...; refresh=..." onChange={(e) => setCookieText(e.target.value)} />
                <ToolButton addClass="shrink-0 h-10 md:h-10 lg:h-10" onClick={applyCookie}>
                  넣기
                </ToolButton>
              </div>
            </Field>
          </Section>
        )}

        {doc && (
          <Section
            step={gateOn ? 3 : 2}
            tone="violet"
            title="API 목록"
            sub={`${filtered.length} / ${doc.ops.length}개`}
            desc="고른 API 를 쌓으면 주소 · 파라미터 · 요청/응답 구조가 자동으로 채워집니다. 타입은 Swagger 스키마 그대로 만듭니다 (nullable · 선택 필드 · enum · 설명)."
          >
            <div className="flex flex-col gap-2">
              <Input value={q} placeholder="검색: 경로 · 요약 · operationId (띄어쓰기로 여러 단어)" onChange={(e) => setQ(e.target.value)} />
              <div className="flex flex-wrap items-center gap-2">
                <SelectBox value={tag} placeholder={`모든 태그 (${tags.length})`} options={tags.map(([t, n]) => ({ value: t, label: `${t} (${n})` }))} onChange={setTag} />
                <ChipGroup
                  options={(['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const).map((m) => ({ value: m, label: m === 'ALL' ? '전체' : m }))}
                  value={method}
                  onChange={setMethod}
                />
              </div>
            </div>
            <div className="flex items-center gap-2 text-2xs text-gray-500">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={allShown} onChange={toggleAll} />
                보이는 항목 모두 선택
              </label>
              <span className="flex-1" />
              <span>선택 {selected.length}개</span>
            </div>
            <ul className="flex flex-col gap-1 max-h-[560px] overflow-y-auto pr-1">
              {filtered.map((o) => {
                const on = previewKey === o.key;
                const stacked = stackedFrom.has(o.key);
                return (
                  <li key={o.key} className={cn('flex items-center gap-2 px-2.5 py-1.5 rounded-lg border', on ? 'border-blue-800 bg-blue-50' : 'border-grayBlue-200 hover:bg-grayBlue-50')}>
                    <input type="checkbox" checked={selected.includes(o.key)} onChange={() => toggle(o.key)} aria-label={`${o.method} ${o.path} 선택`} />
                    <button type="button" className="flex-1 min-w-0 flex items-center gap-2 text-left" onClick={() => setPreviewKey(o.key)}>
                      <MethodPill method={o.method} />
                      <span className="min-w-0 flex flex-col">
                        <span className={cn('font-mono text-2xs truncate', o.deprecated ? 'line-through text-gray-400' : 'text-gray-900')}>
                          <span className="text-gray-400">{doc.commonPrefix && o.path.startsWith(doc.commonPrefix) ? doc.commonPrefix : ''}</span>
                          {doc.commonPrefix && o.path.startsWith(doc.commonPrefix) ? o.path.slice(doc.commonPrefix.length) : o.path}
                        </span>
                        <span className="text-2xs text-gray-500 truncate">{o.summary || o.operationId}</span>
                      </span>
                    </button>
                    {o.secured && <StatusBadge tone="gray" size="sm">인증</StatusBadge>}
                    {stacked && <StatusBadge tone="teal" size="sm">쌓임</StatusBadge>}
                  </li>
                );
              })}
              {!filtered.length && <li className="text-2xs text-gray-400 px-2 py-4 text-center">조건에 맞는 API 가 없습니다.</li>}
            </ul>
            <div className="flex flex-wrap gap-2">
              <PrimaryButton onClick={() => addToStack(selected, true)} disabled={!selected.length}>
                선택 {selected.length}개 쌓고 API 연동으로 ▶
              </PrimaryButton>
              <ToolButton onClick={() => addToStack(selected, false)} disabled={!selected.length}>
                쌓기만
              </ToolButton>
            </div>
          </Section>
        )}
      </div>

      {/* 오른쪽: 미리보기 */}
      <div className="flex flex-col gap-3 min-w-0 sticky top-4">
        {!doc ? (
          <Section title="이렇게 씁니다">
            <ol className="flex flex-col gap-1.5 text-xs text-gray-700 list-decimal pl-4">
              <li>터미널에서 <code className="font-mono">npm run gate</code> → 열린 주소(http://127.0.0.1:5180)에서 이 페이지로 옵니다.</li>
              <li>Swagger 주소(화면 주소 그대로)를 넣고 연결합니다. 문서(JSON) 위치는 자동으로 찾습니다.</li>
              <li>로그인이 필요한 서버는 "인증"에서 로그인 요청을 실행하거나 쿠키를 넣습니다.</li>
              <li>API 를 골라 쌓으면 "API 연동" 에 입력값이 채워지고, "API 테스트" 에서 실제 서버로 호출해 볼 수 있습니다.</li>
            </ol>
          </Section>
        ) : !preview ? (
          <Section title="미리보기">
            <p className="text-2xs text-gray-400">왼쪽 목록에서 API 를 누르면 변환 결과와 생성될 타입을 보여 줍니다.</p>
          </Section>
        ) : (
          <>
            <Section
              tone="teal"
              title="변환 결과"
              sub={`${preview.input.method} ${preview.input.domain}.${preview.input.fnName}`}
              aside={
                <div className="flex gap-2 shrink-0">
                  <ToolButton addClass="whitespace-nowrap" onClick={() => addToStack([preview.op.key], false)}>쌓기</ToolButton>
                  <PrimaryButton addClass="whitespace-nowrap" onClick={() => addToStack([preview.op.key], true)}>쌓고 열기 ▶</PrimaryButton>
                </div>
              }
            >
              <table className="plain-table w-full text-2xs">
                <tbody>
                  {(
                    [
                      ['주소', preview.input.url],
                      ['용도', preview.input.purpose === 'query' ? '조회 → useQuery' : '변경 → useMutation'],
                      ['도메인 · 함수', `${preview.input.domain} · ${preview.input.fnName}  (${apiItemKey(preview.input)})`],
                      ['설명', preview.input.description || '-'],
                      ['응답 타입', preview.input.typeName || '(자동)'],
                      ['래퍼', preview.input.unwrapKey || '-'],
                    ] as [string, string][]
                  ).map(([k, v]) => (
                    <tr key={k}>
                      <th className="w-24 text-gray-500 font-normal">{k}</th>
                      <td className="font-mono break-all">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {preview.input.params.length > 0 && (
                <table className="plain-table w-full text-2xs">
                  <thead>
                    <tr>
                      <th>파라미터</th>
                      <th>위치</th>
                      <th>타입</th>
                      <th>필수</th>
                      <th>설명</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.input.params.map((p) => (
                      <tr key={p.id}>
                        <td className={cn('font-mono font-semi', PARAM_TONE[p.in].text)}>{p.name}</td>
                        <td>
                          <InBadge where={p.in} />
                        </td>
                        <td className="font-mono">{p.type}</td>
                        <td>{p.required ? '✓' : ''}</td>
                        <td className="text-gray-500">{p.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {preview.notes.length > 0 && <Notice tone="warn" items={preview.notes} />}
            </Section>
            <Section tone="green" title="생성될 타입 (L3)" desc="Swagger 스키마에서 바로 만든 타입입니다. 쌓은 뒤 예시를 고치면 그 예시로 다시 추론합니다.">
              {preview.types ? <CodeBlock code={preview.types} /> : <p className="text-2xs text-gray-400">선언할 타입이 없습니다.</p>}
            </Section>
          </>
        )}
      </div>
    </div>
  );
}
