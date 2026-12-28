/**
 * 사용 설명서(src/pages/guide/model/content.ts) ↔ 실제 프레임 대조 검사.
 *   npm run verify:guide            (npm run verify 에도 포함)
 *   npm run verify:guide -- --list  (굵은 글씨 이름을 모두 보여 줌 — 개념어 목록 손볼 때)
 *   --warn                          (npm run verify 가 쓰는 방식 — 어긋나도 실패하지 않고 ⚠ 로 알림. 설명서는 요청할 때만 고치므로)
 *
 * 한계: 화면 이름이 바뀌어도 같은 글자가 다른 화면 문장(안내 · 경고)에 남아 있으면 통과한다 — 이름을 바꿀 때는 그 문장도 함께 고친다.
 *
 * 화면 문구 · 버튼 이름 · 예시 · 숫자를 바꾸고 설명서를 안 고치면 여기서 걸린다.
 *  1. 이미지 — 설명서가 가리키는 이미지가 있는지, 안 쓰는 이미지가 없는지, 촬영 스크립트(guide-shots)가 찍는지
 *  2. 굵은 글씨(**…**) — 화면 이름 · 버튼 · 메뉴 · 옵션이 화면 코드(src, 설명서 제외)에 그 글자로 있는지.
 *     화면 글자가 아닌 강조(개념 · 문장)는 scripts/guide-terms.json 의 concepts 에 이유와 함께 둔다
 *  3. 코드 표기 — `npm run x` 명령이 package.json 에 있는지, `… │ …` 예시 이름이 예시 목록에 있는지
 *  4. 메뉴 이동 — 장(chapter)의 open.menu 가 메뉴에 있는지
 *  5. 숫자 · 이름 주장 — 예시 개수 · 시나리오 개수 · 시간 제한 · 포트 · 화면 넓이 · 공개 예시 이름 등을 코드에서 읽어 비교
 * 화면이 실제로 그렇게 동작하는지(흐름)는 guide-shots(npm run guide:shots)가 화면을 조작하며 확인한다.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const LIST = process.argv.includes('--list');
const WARN = process.argv.includes('--warn');

const guidePath = 'src/pages/guide/model/content.ts';
const guide = read(guidePath);
const lineOf = (idx) => guide.slice(0, idx).split('\n').length;
const fails = [];
const fail = (where, msg) => fails.push(`${where}: ${msg}`);
let checks = 0;

/* 화면 코드 글자 모음 (설명서 · 생성 예시 문서 제외) */
const walk = (dir) =>
  readdirSync(join(root, dir)).flatMap((n) => {
    const p = `${dir}/${n}`;
    return statSync(join(root, p)).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(n) ? [p] : [];
  });
const srcFiles = walk('src').filter((p) => !p.includes('/storybook/') && !p.startsWith('src/pages/guide/') && !p.startsWith('src/pages/api-patterns/'));
// 코드 안에서 글자가 여러 문자열 · JSX 조각으로 나뉘어 있어도 찾게 — 따옴표 · 중괄호 · 태그 경계를 지운 판도 함께
// 주석은 뺀다 — 화면 이름이 바뀌어도 주석에 옛 이름이 남아 통과하지 않게 (문자열 안의 // 는 주소라 앞이 : 인 것은 남김)
const stripComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/\{\s*\}/g, '');
const srcText = srcFiles.map((p) => stripComments(read(p))).join('\n');
const flat = (s) => s.replace(/<[^>]*>|[{}'"`]|\s+/g, '');
const srcFlat = flat(srcText);

/* ── 1. 이미지 */
{
  const figs = [...guide.matchAll(/src: '([^']+\.webp)'/g)].map((m) => ({ src: m[1], line: lineOf(m.index) }));
  const files = readdirSync(join(root, 'public/guide')).filter((n) => n.endsWith('.webp'));
  const shots = read('scripts/guide-shots.mjs');
  for (const f of figs) {
    checks++;
    if (!files.includes(f.src)) fail(`${guidePath}:${f.line}`, `이미지 ${f.src} 이(가) public/guide 에 없습니다`);
    if (!shots.includes(`'${f.src}'`)) fail(`${guidePath}:${f.line}`, `이미지 ${f.src} 을(를) guide-shots.mjs 가 찍지 않습니다 (다시 찍을 수 없음)`);
  }
  for (const f of files) {
    checks++;
    if (!figs.some((x) => x.src === f)) fail('public/guide', `${f} 을(를) 설명서에서 쓰지 않습니다 (지우거나 설명서에 넣기)`);
  }
}

/* ── 2. 굵은 글씨 = 화면 글자 */
{
  const terms = JSON.parse(read('scripts/guide-terms.json'));
  const concepts = new Set(Object.keys(terms.concepts));
  const seen = new Map();
  for (const m of guide.matchAll(/\*\*([^*]+?)\*\*/g)) {
    const t = m[1].trim();
    if (!seen.has(t)) seen.set(t, lineOf(m.index));
  }
  /** 화면 글자 후보 — 그대로, 끝 장식(… ▾ ▶) · 단계 번호 "(1) " · 끝의 "버튼" · 괄호 설명 없이 */
  const variants = (t) => {
    const v = new Set([t]);
    const base = t.replace(/\s*[…▾▶]+$/, '').replace(/^\(\d\)\s*/, '').replace(/\s*버튼$/, '').replace(/^\[(.+)\]$/, '$1').trim();
    v.add(base);
    v.add(base.replace(/\s*\([^)]*\)$/, '').trim());
    return [...v].filter(Boolean);
  };
  const has = (v) => srcText.includes(v) || (flat(v).length >= 2 && srcFlat.includes(flat(v)));
  /** 레벨 탭 "L3 팀 표준" — 화면은 "L3" 과 레벨 이름을 따로 그린다 (레벨 정의 title: '팀 표준') */
  const levelTab = (t) => {
    const m = t.match(/^L([1-5]) (.+)$/);
    return !!m && srcText.includes(`title: '${m[2]}'`);
  };
  /** "선택 N개 쌓고 API 연동으로" · "파일 N개 ▾" 처럼 N 자리에 숫자가 들어가는 이름 — 화면 코드에서 N 은 {…} · ${…} */
  const counted = (t) => {
    if (!/ N개/.test(t)) return false;
    const [a, b] = t.replace(/\s*[…▾▶]+$/, '').split(' N');
    return new RegExp(`${a.trim()} (\\{[^}]+\\}|\\$\\{[^}]+\\})${b.trim()}`).test(srcText);
  };
  /** "A › B" · "A → B" · "A / B" · "A · B" 로 이은 여러 이름 — 모두 화면에 있으면 */
  const joined = (t) => {
    const parts = t.split(/ › | → | \/ | · | \| /).map((p) => p.trim());
    return parts.length > 1 && parts.every((p) => variants(p).some(has));
  };
  const found = (t) => variants(t).some(has) || levelTab(t) || counted(t) || joined(t);
  const unused = new Set(concepts);
  for (const [t, line] of seen) {
    checks++;
    unused.delete(t);
    const ok = found(t);
    if (LIST) console.log(`${ok ? '  ' : concepts.has(t) ? '· ' : '✘ '}${t}`);
    if (!ok && !concepts.has(t)) fail(`${guidePath}:${line}`, `**${t}** 이(가) 화면 코드에 없습니다 — 화면 이름이 바뀌었으면 설명서를 고치고, 화면 글자가 아닌 강조면 scripts/guide-terms.json concepts 에 이유와 함께 추가`);
  }
  for (const t of unused) fail('scripts/guide-terms.json', `concepts 의 "${t}" 은(는) 설명서에 더 이상 없습니다 — 지우세요`);
}

/* ── 3. 코드 표기 */
{
  const pkg = JSON.parse(read('package.json'));
  for (const m of guide.matchAll(/`npm run ([\w:-]+)/g)) {
    checks++;
    if (!pkg.scripts[m[1]]) fail(`${guidePath}:${lineOf(m.index)}`, `npm run ${m[1]} 이(가) package.json scripts 에 없습니다`);
  }
  const samples = ['api', 'form', 'component', 'page', 'mock'].map((n) => read(`src/features/${n}-codegen/model/samples.ts`)).join('\n');
  const quoted = [...guide.matchAll(/`([^`\n]*│[^`\n]*)`|"([^"\n]{1,60}│[^"\n]{1,60})"/g)];
  for (const m of quoted) {
    checks++;
    const name = (m[1] ?? m[2]).trim();
    if (!samples.includes(name)) fail(`${guidePath}:${lineOf(m.index)}`, `예시 "${name}" 이(가) 예시 목록(1 ~ 5단계 samples)에 없습니다`);
  }
}

/* ── 4. 메뉴 이동 */
{
  const menu = read('src/shared/config/menu.ts');
  const ids = new Set([...menu.matchAll(/\bid: '([\w-]+)'/g)].map((m) => m[1]));
  for (const m of guide.matchAll(/open: \{ menu: '([\w-]+)', label: '([^']+)'/g)) {
    checks++;
    if (!ids.has(m[1])) fail(`${guidePath}:${lineOf(m.index)}`, `열기 메뉴 '${m[1]}' 이(가) 메뉴(shared/config/menu.ts)에 없습니다`);
  }
}

/* ── 5. 숫자 · 이름 주장 — 설명서 문장에서 값을 읽고, 코드에서 읽은 값과 비교 */
{
  const apiSamples = read('src/features/api-codegen/model/samples.ts');
  const section = (src, start, end) => src.slice(src.indexOf(start), end ? src.indexOf(end, src.indexOf(start)) : undefined);
  const countNames = (s) => [...s.matchAll(/^ {4}name: '/gm)].length;
  const essential = countNames(section(apiSamples, 'const ESSENTIAL_SAMPLES', 'export const BASIC_SAMPLES'));
  const basic = countNames(section(apiSamples, 'export const BASIC_SAMPLES', 'export const API_SAMPLES'));
  const consts = read('src/features/api-test/model/constants.ts');
  const num = (re, src) => Number((src.match(re) ?? [])[1]?.replace(/_/g, ''));
  const scenarios = (section(consts, 'export const SCENARIOS', '];').match(/\{ id: '/g) ?? []).length;
  const css = read('src/app/styles/index.css');
  const publicNames = [...read('src/pages/swagger/model/publicSwaggers.ts').matchAll(/^ {4}name: '([^']+)'/gm)].map((m) => m[1]);
  const structureNames = [...read('src/shared/config/structure.ts').matchAll(/\blabel: '([^']+)'/g)].map((m) => m[1]);
  const menu = read('src/shared/config/menu.ts');
  const stepOf = (id) => num(new RegExp(`id: '${id}', step: (\\d)`), menu);
  const usagePanel = read('src/pages/api-test/ui/UsagePanel.tsx');

  /** [설명, 설명서에서 값을 읽는 정규식(모두), 코드 값] */
  const claims = [
    ['필수 예시 개수', /필수\*\* (\d+)개|가장 많이 쓰는 API (\d+)개/g, essential],
    ['기본 예시 개수', /기본 예시 (\d+)개/g, basic],
    ['응답 시나리오 개수', /(\d+)가지 응답 상황/g, scenarios],
    ['목 서버 시간 제한(초)', /목 서버 (\d+)초/g, num(/KY_TIMEOUT = ([\d_]+)/, consts) / 1000],
    ['실제 서버 시간 제한(초)', /실제 서버 (\d+)초|(\d+)초 안에 응답하지/g, num(/REAL_KY_TIMEOUT = ([\d_]+)/, consts) / 1000],
    ['실사용 화면 응답 지연 선택지(초)', /응답 지연을 (\d+)초로/g, usagePanel.includes("{ value: 3000, label: '3초' }") ? 3 : NaN],
    ['무한 스크롤 흉내 페이지 수', /(\d+)페이지까지 돌려주고/g, num(/export const PAGES = (\d+)/, read('src/features/api-test/lib/paged.ts'))],
    ['응답 예시로 저장할 때 배열 건수', /배열은 앞 (\d+)건/g, num(/v\.slice\(0, (\d+)\)/, read('src/pages/api-test/lib/fixResponse.ts'))],
    ['상태 · 폼 단계 번호', /(\d)단계 \*{0,2}상태 · 폼/g, stepOf('state')],
    ['UI 컴포넌트 단계 번호', /(\d)단계 \*{0,2}UI 컴포넌트/g, stepOf('component')],
    ['페이지 조립 단계 번호', /(\d)단계 \*{0,2}페이지 조립/g, stepOf('page')],
    ['목 데이터 · 테스트 단계 번호', /(\d)단계 \*{0,2}목 데이터 · 테스트/g, stepOf('mock-test')],
    ['API 연동 단계 번호', /(\d)단계 \*{0,2}API 연동/g, stepOf('api-query')],
    ['한 쪽만 보이는 화면 넓이(px)', /\((\d+)px 이하\)/g, num(/max-width: (\d+)px\) \{ \.split/, css)],
    ['게이트 포트', /127\.0\.0\.1:(5180)\b|`npm run gate`\((\d+)\)/g, num(/GATE_PORT\) \|\| (\d+)/, read('scripts/gate.mjs'))],
    ['개발 서버 포트', /npm run dev` → `http:\/\/127\.0\.0\.1:(\d+)/g, num(/port: (\d+)/, read('vite.config.ts'))],
  ];
  for (const [label, re, actual] of claims) {
    const hits = [...guide.matchAll(re)];
    checks++;
    if (!hits.length) fail(guidePath, `${label}: 설명서에서 그 문장을 찾지 못했습니다 (문장을 바꿨으면 verify-guide.mjs 의 정규식도)`);
    if (!Number.isFinite(actual)) fail('verify-guide.mjs', `${label}: 코드에서 값을 읽지 못했습니다 (코드 구조가 바뀜)`);
    for (const h of hits) {
      const v = Number(h.slice(1).find((x) => x !== undefined));
      if (v !== actual) fail(`${guidePath}:${lineOf(h.index)}`, `${label}: 설명서 ${v} ↔ 코드 ${actual}`);
    }
  }
  // 이름 목록 — 설명서에 그 이름이 모두 있는지 (예시 · 구조가 늘거나 이름이 바뀌면)
  for (const [label, names] of [
    ['공개 Swagger 예시', publicNames],
    ['폴더 구조', structureNames],
  ]) {
    checks++;
    if (!names.length) fail('verify-guide.mjs', `${label}: 코드에서 이름을 읽지 못했습니다`);
    const missing = names.filter((n) => !guide.includes(n));
    if (missing.length) fail(guidePath, `${label} ${missing.join(', ')} 이(가) 설명서에 없습니다`);
  }
}

const rel = relative(process.cwd(), join(root, guidePath)) || guidePath;
if (fails.length && WARN) {
  console.log(`   ⚠ 사용 설명서 대조 ${checks}개 중 ${fails.length}개 어긋남 — 설명서를 고칠 때 반영하세요 (changelog 에 "설명서 반영 대기:" 로 적기, 자세히는 npm run verify:guide):`);
  for (const f of fails) console.log(`     - ${f}`);
  process.exit(0);
}
if (fails.length) {
  console.error(`   ✘ 사용 설명서 대조 ${checks}개 중 ${fails.length}개 실패 (${rel}):`);
  for (const f of fails) console.error(`     - ${f}`);
  process.exit(1);
}
console.log(`   ✔ 사용 설명서 대조 ${checks}개 통과 (이미지 · 굵은 글씨 = 화면 글자 · npm 명령 · 예시 이름 · 메뉴 · 숫자 주장)`);
