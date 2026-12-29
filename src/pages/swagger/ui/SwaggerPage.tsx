/**
 * Swagger 연결 페이지.
 * 게이트로 Swagger(OpenAPI) 문서를 불러와 API 를 고르면, "API 연동" 입력값(주소 · 파라미터 · 요청/응답 구조)을 자동으로 채워 쌓는다.
 * 연결 정보(프로필)와 문서는 이 PC 의 브라우저 저장소에만 남는다.
 */
import { ChipGroup, cn, CodeBlock, Field, InBadge, Input, MarkBadge, MethodPill, Notice, PARAM_TONE, IconLabel, PrimaryButton, Section, SelectBox, StatusBadge, TextArea, ToolButton } from '@/shared/ui';
import { apiItemKey } from '@/features/api-codegen';
import { METHODS } from '@/entities/api';
import { hostOf } from '@/shared/lib/url';
import { defaultServerUrl, specLabel } from '../lib/profile';
import { useSwaggerConnect } from '../model/useSwaggerConnect';
import { PUBLIC_SWAGGERS, publicSwaggerOf } from '../model/publicSwaggers';

export function SwaggerPage() {
  const { wrapper, specList, selectSpec, addSpecUrl, removeSpecUrl, profiles, prof, doc, connected, loading, msg, cookieText, setCookieText, loginResult, q, setQ, tag, setTag, method, setMethod, selected, previewKey, setPreviewKey, set, serverUrl, refreshGate, cookieNames, saveProfile, switchProfile, deleteProfile, connect, disconnect, loadFile, applyCookie, runLogin, applySettings, tags, filtered, stackedFrom, preview, toggle, allShown, toggleAll, addToStack, gateOn, openPublic } = useSwaggerConnect();
  /** 지금 연결이 공개 예시면 그 안내 (해 볼 API · 넣을 값) */
  const publicEx = publicSwaggerOf(prof.specUrl);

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
                '터미널에서 npm run gate 를 실행하면 (빌드도 함께 됩니다) http://127.0.0.1:5180 이 열립니다. 그 주소에서 연결하세요. 프레임을 고치는 중이면 npm run dev 주소에도 같은 게이트가 붙어 있습니다.',
                '게이트 없이: Swagger 문서(JSON)를 파일로 받아 "파일로 불러오기" 를 쓸 수 있습니다.',
              ]}
            />
          )}
          <Field label="공개 예시로 해 보기" hint="사내 서버 없이 공개 데모 Swagger 로 연결 → 쌓기 → API 테스트(실제 서버). 누르면 바로 연결합니다 (게이트 필요)">
            <div className="flex flex-wrap gap-2">
              {PUBLIC_SWAGGERS.map((x) => (
                <ToolButton key={x.id} title={x.specUrl} onClick={() => openPublic(x.id)} disabled={loading === 'connect'} addClass={cn(publicEx?.id === x.id && 'border-blue-800 text-blue-800')}>
                  {x.name}
                  <span className="ml-1.5 text-2xs text-gray-500">{x.format}</span>
                </ToolButton>
              ))}
            </div>
          </Field>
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
              <Input value={prof.name} placeholder="예: API (dev)" onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field
              label={specList.length > 1 ? `Swagger 주소 * (${specList.length}개)` : 'Swagger 주소 *'}
              hint='Swagger 화면 주소 또는 문서(JSON) 주소. 문서가 여러 개면 하나씩 넣고 "주소 추가"(또는 연결) — 2개부터 위 드롭다운에서 골라 연결합니다'
              addClass="md:col-span-2"
            >
              {specList.length > 1 && (
                <div className="flex gap-2">
                  <SelectBox
                    addClass="flex-1 min-w-0"
                    value={specList.includes(prof.specUrl.trim()) ? prof.specUrl.trim() : '__new'}
                    options={[...specList.map((u) => ({ value: u, label: specLabel(prof, u) })), { value: '__new', label: '+ 새 Swagger 주소' }]}
                    onChange={selectSpec}
                  />
                  {specList.includes(prof.specUrl.trim()) && (
                    <ToolButton addClass="shrink-0 h-10 md:h-10 lg:h-10" onClick={removeSpecUrl}>
                      목록에서 빼기
                    </ToolButton>
                  )}
                </div>
              )}
              <div className="flex gap-2">
                <Input mono value={prof.specUrl} placeholder="https://api.example.com/swagger" onChange={(e) => set('specUrl', e.target.value)} />
                <ToolButton addClass="shrink-0 h-10 md:h-10 lg:h-10" onClick={addSpecUrl} disabled={!prof.specUrl.trim() || specList.includes(prof.specUrl.trim())}>
                  주소 추가
                </ToolButton>
              </div>
            </Field>
            <Field label="API 서버 주소" hint={`비우면 ${defaultServerUrl(prof.specUrl, doc?.serverUrl) || 'Swagger 주소의 origin'}${doc?.serverUrl && !/^https?:/.test(doc.serverUrl) ? ` (문서 servers "${doc.serverUrl}" 포함)` : ''}`}>
              <Input mono value={prof.serverUrl} placeholder={defaultServerUrl(prof.specUrl, doc?.serverUrl) || 'https://api.example.com'} onChange={(e) => set('serverUrl', e.target.value)} />
            </Field>
            <Field label="공통 prefix" hint={`apiClient prefixUrl 에 포함된 경로. 비우면 ${doc?.commonPrefix ? `"${doc.commonPrefix}"` : '문서의 공통 경로'}`}>
              <Input mono value={prof.stripPrefix} placeholder={doc?.commonPrefix || '/api/v1'} onChange={(e) => set('stripPrefix', e.target.value)} />
            </Field>
            <Field
              label="공통 응답 래퍼 키"
              hint={
                wrapper
                  ? `비우면 문서에서 찾은 "${wrapper.key}" — 객체 응답 ${wrapper.count}/${wrapper.total}개가 { success · code · message …, ${wrapper.key} } 모양. 풀지 않으려면 - . 스키마에 그 키가 있는 응답만 적용`
                  : '응답이 { data: … } 처럼 감싸여 있으면 data. 스키마에 그 키가 있을 때만 적용'
              }
            >
              <Input mono value={prof.unwrapKey} placeholder={wrapper ? `${wrapper.key} (자동)` : '(없음)'} onChange={(e) => set('unwrapKey', e.target.value)} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            {/* 지금 주소의 문서를 받아 두면 같은 자리에 "연결 끊기" — 끊은 뒤 · 주소를 새로 넣으면 "연결" */}
            {connected ? (
              <PrimaryButton mode="tertiary" onClick={disconnect}>
                연결 끊기
              </PrimaryButton>
            ) : (
              <PrimaryButton onClick={() => connect()} disabled={loading === 'connect'}>
                {loading === 'connect' ? '불러오는 중…' : <IconLabel icon="arrow">연결</IconLabel>}
              </PrimaryButton>
            )}
            <ToolButton onClick={saveProfile}>연결 정보 저장</ToolButton>
            <ToolButton onClick={loadFile}>파일로 불러오기</ToolButton>
            {doc && <ToolButton onClick={applySettings}>프로젝트 설정에 반영</ToolButton>}
          </div>
          {msg && <Notice tone={msg.tone} items={msg.items} />}
        </Section>

        {gateOn && (
          <Section step={2} tone="rose" title="인증" desc="로그인이 필요한 API 는 게이트가 쿠키를 보관해 함께 보냅니다. 게이트를 끄면 쿠키도 사라집니다.">
            <div className="flex flex-wrap items-center gap-2 text-2xs">
              <span className="text-gray-500">{hostOf(serverUrl) || '서버 주소 없음'} 쿠키:</span>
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
              {publicEx && (
                <Notice
                  tone="info"
                  items={[
                    `공개 예시 ${publicEx.name} (${publicEx.format}) — ${publicEx.note}`,
                    ...publicEx.tryThis.map((t) => `해 보기: ${t.api}${t.values ? ` · ${t.values}` : ''} — ${t.what}`),
                    '고른 API 를 쌓고 API 테스트에서 서버를 "실제 서버" 로 바꿔 실행하세요 — 쌓을 때 프로젝트 prefix 와 API 테스트 서버 주소를 이 예시에 맞춥니다.',
                  ]}
                />
              )}
              <Input value={q} placeholder="검색: 경로 · 요약 · operationId (띄어쓰기로 여러 단어)" onChange={(e) => setQ(e.target.value)} />
              <div className="flex flex-wrap items-center gap-2">
                <SelectBox value={tag} placeholder={`모든 태그 (${tags.length})`} options={tags.map(([t, n]) => ({ value: t, label: `${t} (${n})` }))} onChange={setTag} />
                <ChipGroup
                  options={(['ALL', ...METHODS] as const).map((m) => ({ value: m, label: m === 'ALL' ? '전체' : m }))}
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
            <ul className="flex flex-col gap-1 max-h-[560px] overflow-y-auto scrollbar-thin pr-1">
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
                    {stacked && <MarkBadge tone="stacked" addClass="shrink-0">✓ 쌓임</MarkBadge>}
                  </li>
                );
              })}
              {!filtered.length && <li className="text-2xs text-gray-400 px-2 py-4 text-center">조건에 맞는 API 가 없습니다.</li>}
            </ul>
            <div className="flex flex-wrap gap-2">
              <PrimaryButton onClick={() => addToStack(selected, true)} disabled={!selected.length}>
                <IconLabel icon="arrow">선택 {selected.length}개 쌓고 API 연동으로</IconLabel>
              </PrimaryButton>
              <ToolButton onClick={() => addToStack(selected, false)} disabled={!selected.length}>
                쌓기만
              </ToolButton>
            </div>
          </Section>
        )}
      </div>

      {/* 오른쪽: 미리보기 */}
      <div className="flex flex-col gap-3 min-w-0 sticky top-[calc(var(--app-header-h,59px)+16px)]">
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
                  <PrimaryButton addClass="whitespace-nowrap" onClick={() => addToStack([preview.op.key], true)}><IconLabel icon="arrow">쌓고 열기</IconLabel></PrimaryButton>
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
