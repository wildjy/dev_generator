// 상태 · 폼 생성 코드 실행 검사 — 생성된 모델 · store 파일을 묶어 node 에서 실제로 돌린다 (verify-form.mjs 가 부른다)
//   검증: 빈 필수 · 숫자 아님 · 범위 · 길이 · 형식 · 선택지 · 개수 → 그 입력칸에 오류 문구
//   통과: 올바른 값 → 요청 값 타입(숫자 · 배열 · 선택지) · 비운 선택 필드는 undefined(null)
//   변환: toArgs 에 모든 값이 들어가는지 · toValues · URL 쿼리 왕복 · 서버 오류 → 입력칸 오류 · store 동작
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mock } from 'node:test';
import { pathToFileURL } from 'node:url';

/** 글자로 — 파일은 JSON 에 담기지 않아 이름 · 크기로 */
const J = (v) => JSON.stringify(v, (_k, x) => (x instanceof File ? `파일 ${x.name} ${x.size}` : x));
const eq = (a, b) => J(a) === J(b);
/** 복사 — File 은 그대로 넘긴다 */
const clone = (v) => (Array.isArray(v) ? v.map(clone) : v && typeof v === 'object' && !(v instanceof File) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v);
const emptyInput = (i) => (i.isFile ? (i.isArr ? [] : null) : i.valueTs === 'string[]' ? [] : '');
/** accept 에 맞는 파일 */
const goodFile = (i, n = 1) => {
  const t = (i.f.rules?.accept ?? '.png').split(',')[0].trim();
  return new File(['x'], `f${n}${t.startsWith('.') ? t : '.bin'}`, { type: t.startsWith('.') ? 'image/png' : t.replace('*', 'png') });
};
const bigFiles = new Map();
/** 크기만 넘친 파일 (이름 · 형식은 맞음) */
const bigFile = (i) => {
  const ok = goodFile(i);
  const key = `${ok.name} ${i.f.rules.maxMb}`;
  if (!bigFiles.has(key)) bigFiles.set(key, new File([new Uint8Array(i.f.rules.maxMb * 1024 * 1024 + 1)], ok.name, { type: ok.type }));
  return bigFiles.get(key);
};

/** 요청에 실리는 값 — 기간은 그날 0시 · 23:59:59 (세계 표준시 또는 시간대 없이) */
function sentAs(i, v) {
  if (!i.f.sendAs || !v) return v;
  const at = `${v}T${i.f.sendAs.startsWith('start') ? '00:00:00' : '23:59:59'}`;
  return i.f.sendAs.endsWith('Local') ? at : new Date(at).toISOString();
}

/** 규칙을 지키는 입력칸 값 */
function goodText(i) {
  // 시각으로 바꿔 보내는 칸도 화면에서는 날짜만 고른다
  if (i.f.sendAs) return '2026-12-20';
  const r = i.f.rules ?? {};
  if (i.opts.length) return String(i.opts[0]);
  if (i.isNum) {
    let n = r.min ?? r.exclusiveMin ?? 1;
    if (r.exclusiveMin !== undefined && n <= r.exclusiveMin) n = r.exclusiveMin + 1;
    if (r.max !== undefined && n > r.max) n = r.max;
    return String(n);
  }
  if (r.format === 'email') return 'seller@example.com';
  if (r.format === 'date') return '2026-01-02';
  if (r.format === 'uri' || r.format === 'url') return 'https://example.com/a';
  if (r.format === 'uuid') return '123e4567-e89b-12d3-a456-426614174000';
  if (r.pattern) {
    const re = new RegExp(r.pattern);
    const hit = ['AB-1', '04524', '123456', 'abc', 'A1', '1'].find((s) => re.test(s));
    if (hit) return hit;
  }
  const len = Math.max(r.minLength ?? 1, 3);
  return 'abcdefghij'.repeat(10).slice(0, r.maxLength !== undefined ? Math.min(len, r.maxLength) : len);
}

function goodValue(i) {
  if (i.f.type === 'boolean') return true;
  if (i.isFile) return i.isArr ? [goodFile(i, 1), goodFile(i, 2)] : goodFile(i);
  if (i.valueTs === 'string[]') return i.opts.slice(0, 1).map(String);
  if (i.isArr) return i.isNum ? '1, 2' : 'a, b';
  return goodText(i);
}

/** 그 값이 검증 뒤 되어야 할 값 */
function expectData(i, v) {
  if (i.f.type === 'boolean' || i.isFile) return v;
  if (i.valueTs === 'string[]') return i.isNum ? v.map(Number) : v;
  if (i.isArr) return v.split(',').map((s) => s.trim()).filter(Boolean).map((s) => (i.isNum ? Number(s) : s));
  return i.isNum ? Number(v) : v;
}

/** 규칙을 어기는 값들 [이름, 입력칸 값] */
function badValues(i) {
  const r = i.f.rules ?? {};
  const out = [];
  if (i.f.type === 'boolean') return out;
  if (i.f.required) out.push(['빈 필수', emptyInput(i)]);
  if (i.isFile) {
    const put = (x) => (i.isArr ? [goodFile(i), x] : x);
    if (r.accept) out.push(['받지 않는 형식', put(new File(['x'], 'bad.exe', { type: 'application/x-msdownload' }))]);
    if (r.maxMb !== undefined) out.push(['크기 초과', put(bigFile(i))]);
    if (i.isArr && r.maxItems !== undefined) out.push(['파일 개수 초과', Array.from({ length: r.maxItems + 1 }, (_, k) => goodFile(i, k))]);
    return out;
  }
  if (i.valueTs === 'string[]') {
    out.push(['선택지 밖', ['ZZZ_NOPE']]);
    return out;
  }
  if (i.isArr) {
    if (r.maxItems !== undefined) out.push(['개수 초과', Array.from({ length: r.maxItems + 1 }, (_, k) => (i.isNum ? String(k + 1) : `t${k}`)).join(', ')]);
    if (i.isNum) out.push(['숫자 아님(배열)', '1, x']);
    return out;
  }
  if (i.opts.length) {
    out.push(['선택지 밖', 'ZZZ_NOPE']);
    return out;
  }
  if (i.isNum) {
    out.push(['숫자 아님', 'abc']);
    if (r.integer) out.push(['정수 아님', String((r.min ?? 1) + 0.5)]);
    if (r.min !== undefined) out.push(['최솟값 미만', String(r.min - 1)]);
    if (r.max !== undefined) out.push(['최댓값 초과', String(r.max + 1)]);
    return out;
  }
  if (r.maxLength !== undefined) out.push(['길이 초과', 'x'.repeat(r.maxLength + 1)]);
  if (r.minLength !== undefined && r.minLength > 1) out.push(['길이 미달', 'x'.repeat(r.minLength - 1)]);
  if (r.pattern) out.push(['형식(pattern)', '!!']);
  if (r.format === 'email') out.push(['이메일 형식', 'nope']);
  return out;
}

const setAt = (obj, path, v) => {
  if (path.length === 1) obj[path[0]] = v;
  else obj[path[0]] = { ...(obj[path[0]] ?? {}), [path[1]]: v };
};
const getAt = (obj, path) => path.reduce((o, k) => (o == null ? o : o[k]), obj);
/** 값 안의 모든 잎 값 (요청 인자에 값이 다 들어갔는지 보려고) */
const leaves = (v, out = []) => {
  if (Array.isArray(v)) out.push(J(v));
  if (v && typeof v === 'object' && !(v instanceof File)) for (const x of Object.values(v)) leaves(x, out);
  else out.push(J(v));
  return out;
};

/** 훅 하나만 돌리는 작은 react 대역 — 화면 없이 상태 · effect 순서를 본다 (useState 방식 훅용) */
const REACT_SHIM = `
const same = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
let host;
export const mount = (hook, props) => {
  const h = { cells: [], i: 0, effects: [], dirty: false, props, out: null };
  const render = () => {
    do {
      host = h; h.i = 0; h.dirty = false; h.effects = [];
      h.out = hook(h.props);
      const run = h.effects;
      for (const c of run) c.clean?.();
      for (const c of run) c.clean = c.fn();
    } while (h.dirty);
  };
  render();
  return { get out() { return h.out; }, set: (p) => { h.props = { ...h.props, ...p }; render(); }, act: (f) => { f(h.out); render(); } };
};
const cell = (make) => { const h = host; const i = h.i++; return [h, (h.cells[i] ??= make())]; };
export const useState = (init) => { const [h, c] = cell(() => ({ v: typeof init === 'function' ? init() : init })); c.set ??= (n) => { const v = typeof n === 'function' ? n(c.v) : n; if (!Object.is(v, c.v)) { c.v = v; h.dirty = true; } }; return [c.v, c.set]; };
export const useRef = (v) => cell(() => ({ current: v }))[1];
export const useCallback = (fn, deps) => { const [, c] = cell(() => ({})); if (!same(c.deps, deps)) { c.deps = deps; c.fn = fn; } return c.fn; };
export const useEffect = (fn, deps) => { const [h, c] = cell(() => ({})); if (!deps || !same(c.deps, deps)) { c.deps = deps; c.fn = fn; h.effects.push(c); } };
`;

async function load(out, entry, tag) {
  const file = join(out, 'rt', `${tag}.mjs`);
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: file, packages: 'external', logLevel: 'error', jsx: 'automatic' });
  return import(pathToFileURL(file).href);
}

/** 화면 props 로 받는 경로 값의 예 */
const idValue = (i) => (i.opts.length ? i.opts[0] : i.isNum ? 987 : 'id-987');

/** 입력칸 조건: 숨으면 검사 · 전송하지 않고, 보이면 규칙대로, 필수면 빈 칸 오류 (다른 칸의 오류와 함께) */
function checkWhen({ c, infos, defaults, parse, toArgs, toValues, toQuery, fromQuery, ids, ok, tag }) {
  const by = new Map(infos.map((i) => [i.key, i]));
  const listOf = (i) => i.f.when.values.split(',').map((x) => x.trim()).filter(Boolean);
  const toInput = (d, x) => (d.f.type === 'boolean' ? x === 'true' : d.valueTs === 'string[]' ? [x] : x);
  /** 조건이 맞게 · 안 맞게 하는 기준 칸 값들 */
  const hits = (i) => { const d = by.get(i.f.when.field); return listOf(i).map((x) => toInput(d, x)); };
  const misses = (i) => {
    const d = by.get(i.f.when.field);
    const used = listOf(i);
    if (d.f.type === 'boolean') return [!hits(i)[0]];
    const other = d.opts.map(String).find((x) => !used.includes(x)) ?? (d.f.control === 'date' ? '2026-01-01' : d.isNum ? '987' : '다른 값');
    return [toInput(d, other), ...(d.f.required ? [] : [d.valueTs === 'string[]' ? [] : ''])];
  };
  /** 기대 — 규칙 정의에서 바로 */
  const holds = (i, v) => {
    const d = by.get(i.f.when.field);
    if (d.f.when?.act === 'show' && !holds(d, v)) return false;
    const x = getAt(v, d.path);
    return listOf(i).some((y) => (d.f.type === 'boolean' ? String(x) === y : d.valueTs === 'string[]' ? x.includes(y) : d.isNum ? x !== '' && Number(x) === Number(y) : x.trim() === y));
  };
  const shows = (i, v) => i.f.when?.act !== 'show' || holds(i, v);
  const musts = (i, v) => i.f.type !== 'boolean' && (i.f.when ? (i.f.when.act === 'require' ? holds(i, v) : i.f.required && holds(i, v)) : i.f.required);
  const isBlank = (x) => x === '' || x === null || (Array.isArray(x) && !x.length);
  const judge = (v, what) => {
    const r = parse(clone(v));
    const wrong = infos.filter((i) => shows(i, v) && musts(i, v) && isBlank(getAt(v, i.path))).map((i) => i.key);
    const bad = infos.filter((i) => shows(i, v) && badOf.has(i.key) && getAt(v, i.path) === badOf.get(i.key)).map((i) => i.key);
    const want = [...new Set([...wrong, ...bad])].sort().join();
    const got = r.ok ? '' : Object.keys(r.errors).sort().join();
    ok(got === want, `${tag}: ${what} — 오류 칸 [${got}] (기대 [${want}]) ${J(v)}`);
    if (r.ok) {
      for (const i of infos) {
        const x = getAt(v, i.path);
        const exp = !shows(i, v) ? (i.f.type === 'boolean' ? false : i.f.nullable ? null : undefined) : isBlank(x) ? (i.f.nullable ? null : undefined) : expectData(i, x);
        ok(eq(getAt(r.data, i.path), exp), `${tag}: ${what} — ${i.key} 검증 뒤 값 ${J(getAt(r.data, i.path))} ≠ ${J(exp)}`);
      }
      const sent = leaves(ids ? toArgs(r.data, ids) : toArgs(r.data));
      for (const i of infos) if (!shows(i, v) && i.f.type !== 'boolean' && !isBlank(getAt(v, i.path)) && !infos.some((o) => o !== i && shows(o, v) && leaves(expectData(o, getAt(v, o.path))).includes(J(expectData(i, getAt(v, i.path)))))) ok(!sent.includes(J(expectData(i, getAt(v, i.path)))), `${tag}: ${what} — 숨은 ${i.key} 를 보냄`);
      if (c.input.kind === 'search' && c.level >= 3) {
        const back = parse(toValues(r.data));
        ok(back.ok && eq(back.data, r.data), `${tag}: ${what} — toValues 왕복이 다름`);
        const qs = toQuery(r.data);
        const q = qs ? parse(fromQuery(new URLSearchParams(qs))) : null;
        if (q) ok(q.ok && eq(q.data, r.data), `${tag}: ${what} — URL 왕복이 다름 "${qs}"`);
      }
    }
  };
  // 어긴 값 — 숨은 동안은 오류가 아니어야 한다
  const badOf = new Map();
  for (const i of infos) { const b = badValues(i).find(([what, x]) => !/빈/.test(what) && typeof x === 'string'); if (b) badOf.set(i.key, b[1]); }
  const good = clone(defaults);
  for (const i of infos) setAt(good, i.path, goodValue(i));
  judge(clone(defaults), '기본값');
  judge(good, '모두 넣음');
  const setTo = (v, i, x) => { const d = by.get(i.f.when.field); if (d.f.when?.act === 'show') setTo(v, d, hits(d)[0]); setAt(v, d.path, x); };
  for (const i of infos.filter((x) => x.f.when)) {
    for (const [how, xs] of [['맞음', hits(i)], ['안 맞음', misses(i)]])
      for (const x of xs)
        for (const [what, val] of [['바른 값', goodValue(i)], ['빈 값', i.f.type === 'boolean' ? false : emptyInput(i)], ...(badOf.has(i.key) ? [['어긴 값', badOf.get(i.key)]] : [])]) {
          const v = clone(good);
          setTo(v, i, x);
          if (![...infos].some((o) => o.f.when?.field === i.key) || how === '맞음') setAt(v, i.path, val);
          judge(v, `${i.key} 조건 ${how}(${J(x)}) · ${what}`);
          // 다른 칸이 함께 틀려도 조건의 오류가 같이 나온다
          const first = infos.find((o) => !o.f.when && badOf.has(o.key) && o.key !== i.f.when.field);
          if (first) { const both = clone(v); setAt(both, first.path, badOf.get(first.key)); judge(both, `${i.key} ${how} · ${what} + ${first.key} 오류`); }
        }
    // 바로 앞 조건이 숨으면 뒤의 칸도 숨는다
    const d = by.get(i.f.when.field);
    if (d.f.when?.act === 'show') { const v = clone(good); setTo(v, i, hits(i)[0]); setTo(v, d, misses(d)[0]); judge(v, `${i.key} — 기준 칸 ${d.key} 이(가) 숨음`); }
  }
  // 화면 — 보이기 · 별표 · 기준 칸이 바뀔 때 오류 지우기
  const view = readFileSync(join(c.dir, c.files.find((f) => /View\.tsx$/.test(f))), 'utf8');
  const hook = readFileSync(join(c.dir, c.files.find((f) => /Form\.ts$/.test(f) && !/\.form\.ts$/.test(f))), 'utf8');
  for (const i of infos.filter((x) => x.f.when)) {
    const fn = `FormWhen${i.path.length > 1 ? `['${i.key}']` : `.${i.key}`}(values)`;
    ok(view.includes(i.f.when.act === 'show' ? `${fn} && (` : `${fn} ? ' *' : ''`), `${tag}: 화면에 ${i.key} 조건이 없음`);
    ok(c.flavor === 'rhf' ? view.includes('form.clearErrors([') : hook.includes('LINKED[name]'), `${tag}: 기준 칸이 바뀌어도 ${i.key} 오류가 남음`);
  }
}

export async function runFormRuntime({ out, cases, fieldInfos, propInfos }) {
  const failures = [];
  let checks = 0;
  const ok = (cond, msg) => {
    checks++;
    if (!cond) failures.push(msg);
  };
  // 모델은 화면 상태 방식과 거의 무관 — L2~5 × 폼 방식, URL 함수가 있는 'query' 방식으로 본다
  const modelCases = cases.filter((c) => c.level >= 2 && c.store === 'query' && c.files.some((f) => f.endsWith('.form.ts')));
  // 입력칸 없는 검색 조건(목록) — 폼 모델 없이 화면 상태 + 목록 화면만
  for (const c of cases.filter((x) => x.input.kind === 'search' && !fieldInfos(x.input).length)) {
    ok(!c.files.some((f) => f.endsWith('.form.ts') || /use\w+Form\.ts$/.test(f)), `${c.name}: 목록 모드인데 폼 모델 · 폼 훅을 만듦`);
    ok(c.files.some((f) => /(^|\/)\w+View\.tsx$/.test(f)), `${c.name}: 목록 화면 파일이 없음`);
  }
  let k = 0;
  for (const c of modelCases) {
    const modelPath = c.files.find((f) => f.endsWith('.form.ts'));
    const m = await load(out, join(c.dir, modelPath), `m${k++}`);
    const pick = (re) => Object.entries(m).find(([name]) => re.test(name))?.[1];
    const defaults = pick(/FormDefaults$/);
    const toArgs = pick(/^to\w+Args$/);
    const toValues = pick(/^to\w+FormValues$/);
    const toQuery = pick(/^to\w+Query$/);
    const fromQuery = pick(/^from\w+Query$/);
    const readServer = pick(/^read\w+ServerErrors$/);
    const infos = fieldInfos(c.input);
    const tag = c.name;
    // 경로 값은 입력칸이 아니라 화면 props 로 — 화면 · 폼 훅 · 요청 값까지 이어지고, 임시 보관은 항목마다 따로
    const props = propInfos(c.input);
    const ids = Object.fromEntries(props.map((i) => [i.key, idValue(i)]));
    if (props.length) {
      const read = (re) => readFileSync(join(c.dir, c.files.find((f) => re.test(f))), 'utf8');
      const view = read(/View\.tsx$/);
      const hook = read(/Form\.ts$/);
      for (const i of props) {
        ok(new RegExp(`^  ${i.key}: `, 'm').test(view) && !new RegExp(`(setField\\(|register\\()'${i.key}'`).test(view), `${tag}: ${i.key} 가 화면 props 가 아님`);
        if (c.level >= 5 && infos.length) ok(hook.includes(`:\${ids.${i.key}}`) && !/\bSTORAGE_KEY\b/.test(hook), `${tag}: 임시 보관이 ${i.key} 마다 나뉘지 않음`);
      }
      if (c.level >= 3 && infos.length) ok(/Inner key=\{/.test(view), `${tag}: 항목이 바뀌어도 쓰던 입력이 남음`);
    }
    if (!infos.length && c.input.kind === 'form') {
      ok(toArgs && !defaults && Object.keys(ids).every((k) => leaves(toArgs(ids)).includes(JSON.stringify(ids[k]))), `${tag}: 입력칸 없는 화면의 요청 값이 다름`);
      ok(!c.files.some((f) => /Screen\.ts$|\.slice\.ts$|\.store\.ts$|\.context\.tsx$/.test(f)), `${tag}: 입력칸이 없는데 화면 상태를 만듦`);
      continue;
    }
    /** 검증 → { ok, data } | { ok:false, errors: {키: 문구} } (두 방식 공통 모양) */
    const parse =
      c.flavor === 'rhf'
        ? (v) => {
            const r = pick(/FormSchema$/).safeParse(v);
            if (r.success) return { ok: true, data: r.data };
            const errors = {};
            for (const is of r.error.issues) errors[is.path.join('.')] ??= is.message;
            return { ok: false, errors };
          }
        : pick(/^parse\w+Form$/);
    ok(defaults && parse && toArgs, `${tag}: 기본값 · 검증 · 요청 값 변환을 내보내지 않음`);
    if (!defaults || !parse || !toArgs) continue;

    // 0) 입력칸 조건 — 생성 코드와 따로 계산한 기대와 견준다
    if (infos.some((i) => i.when)) {
      checkWhen({ c, infos, defaults, parse, toArgs, toValues, toQuery, fromQuery, ids: props.length ? ids : undefined, ok, tag });
      continue;
    }

    // 1) 기본값 — 필수 입력칸은 비어 있어 오류
    const d0 = parse(clone(defaults));
    const reqKeys = infos.filter((i) => i.f.required && i.f.type !== 'boolean').map((i) => i.key);
    if (reqKeys.length) ok(!d0.ok && reqKeys.every((key) => d0.errors[key]), `${tag}: 빈 기본값에서 필수 입력칸 오류가 나지 않음 (${JSON.stringify(d0.errors ?? d0)})`);

    // 2) 올바른 값 → 통과 · 요청 값 타입
    const good = clone(defaults);
    for (const i of infos) setAt(good, i.path, goodValue(i));
    const r1 = parse(clone(good));
    ok(r1.ok, `${tag}: 올바른 값이 검증에 걸림 ${JSON.stringify(r1.errors)}`);
    if (!r1.ok) continue;
    for (const i of infos) {
      const want = expectData(i, getAt(good, i.path));
      ok(eq(getAt(r1.data, i.path), want), `${tag}: ${i.key} 검증 뒤 값 ${JSON.stringify(getAt(r1.data, i.path))} ≠ ${JSON.stringify(want)}`);
    }

    // 3) 규칙 위반 → 그 입력칸에만 오류 문구
    for (const i of infos) {
      for (const [what, bad] of badValues(i)) {
        const v = clone(good);
        setAt(v, i.path, bad);
        const r = parse(v);
        const msg = r.ok ? undefined : r.errors[i.key];
        ok(!r.ok && typeof msg === 'string' && msg.length > 0, `${tag}: ${i.key} ${what}(${JSON.stringify(bad)}) 인데 오류 문구 없음 ${JSON.stringify(r.ok ? r.data : r.errors)}`);
        if (!r.ok) ok(Object.keys(r.errors).every((key) => key === i.key), `${tag}: ${i.key} ${what} 인데 다른 칸에도 오류 ${JSON.stringify(r.errors)}`);
      }
    }

    // 4) 비운 선택 입력칸 → undefined (nullable 이면 null)
    for (const i of infos.filter((x) => x.optional)) {
      const v = clone(good);
      setAt(v, i.path, emptyInput(i));
      const r = parse(v);
      const want = i.f.nullable ? null : undefined;
      ok(r.ok && getAt(r.data, i.path) === want, `${tag}: 선택 입력칸 ${i.key} 를 비웠는데 ${r.ok ? JSON.stringify(getAt(r.data, i.path)) : JSON.stringify(r.errors)} (기대 ${want})`);
    }

    // 4-1) 거꾸로 된 기간 → 끝 칸에만 안내. 같은 날 · 한쪽만 · 짝이 아닌 날짜는 통과
    if (c.periods) {
      const days = infos.filter((i) => i.f.type === 'string');
      const by = (key) => days.find((i) => i.key === key);
      const put = (pairs) => { const v = clone(good); for (const [i, x] of pairs) setAt(v, i.path, x); return parse(v); };
      for (const [a, b] of c.periods) {
        const [from, to] = [by(a), by(b)];
        const back = put([[from, '2026-12-20'], [to, '2026-12-19']]);
        ok(!back.ok && Object.keys(back.errors).join() === b && /보다 빠를 수 없습니다/.test(back.errors[b]), `${tag}: 거꾸로 된 기간 ${a} · ${b} → ${JSON.stringify(back)}`);
        ok(put([[from, '2026-12-20'], [to, '2026-12-20']]).ok, `${tag}: 같은 날인데 막음`);
        ok(put([[from, '2026-12-20'], [to, '2027-01-02']]).ok, `${tag}: 해를 넘긴 기간을 막음`);
        if (from.optional) ok(put([[from, '2026-12-20'], [to, '']]).ok, `${tag}: 시작만 넣었는데 막음`);
        if (to.optional) ok(put([[from, ''], [to, '2026-12-19']]).ok, `${tag}: 끝만 넣었는데 막음`);
      }
      if (!c.periods.length) ok(put(days.map((i, k) => [i, k ? '2026-12-01' : '2026-12-31'])).ok, `${tag}: 짝이 아닌 날짜를 견줌`);
    }

    // 5) 요청 값 — 검증한 값이 모두 들어간다
    const args = props.length ? toArgs(r1.data, ids) : toArgs(r1.data);
    const all = new Set(leaves(args));
    for (const i of props) ok(all.has(JSON.stringify(ids[i.key])), `${tag}: 요청 값에 props ${i.key} 가 없음 — ${JSON.stringify(args)}`);
    for (const i of infos) {
      const val = sentAs(i, getAt(r1.data, i.path));
      ok(all.has(J(val)), `${tag}: 요청 값에 ${i.key}(${JSON.stringify(val)}) 가 없음 — ${JSON.stringify(args)}`);
    }
    for (const fx of c.input.fixed) ok(JSON.stringify(args).includes(JSON.stringify(JSON.parse(fx.json))), `${tag}: 고정 값 ${fx.name} 이 요청 값에 없음`);

    // 6) L3 검색: 값 → 입력칸 → 다시 검증 · URL 쿼리 왕복
    if (c.input.kind === 'search' && c.level >= 3) {
      ok(typeof toValues === 'function', `${tag}: toValues 없음`);
      if (toValues) {
        const back = parse(toValues(r1.data));
        ok(back.ok && eq(back.data, r1.data), `${tag}: toValues → 검증 왕복이 다름 ${JSON.stringify(back)}`);
      }
      ok(typeof toQuery === 'function' && typeof fromQuery === 'function', `${tag}: URL 쿼리 함수 없음`);
      if (toQuery && fromQuery) {
        const qs = toQuery(r1.data);
        const back = parse(fromQuery(new URLSearchParams(qs)));
        ok(back.ok && eq(back.data, r1.data), `${tag}: URL 쿼리 왕복이 다름 "${qs}" → ${JSON.stringify(back)}`);
        ok(fromQuery(new URLSearchParams('')) === null, `${tag}: 빈 URL 인데 조건을 만듦`);
        // 선택 입력칸을 비운 조건 → 쿼리에서 빠진다
        const opt = infos.find((i) => i.optional && !i.isArr);
        if (opt) {
          const v = clone(good);
          setAt(v, opt.path, '');
          const r = parse(v);
          ok(r.ok && !new URLSearchParams(toQuery(r.data)).has(opt.key), `${tag}: 비운 ${opt.key} 가 URL 쿼리에 남음`);
        }
      }
    }

    // 7) L4 입력 폼: 서버 검증 오류 → 입력칸 오류
    if (c.input.kind === 'form' && c.level >= 4) {
      ok(typeof readServer === 'function', `${tag}: 서버 오류 읽기 함수 없음`);
      if (readServer) {
        const key = infos[0].key;
        const res = new Response(JSON.stringify({ errors: [{ field: key, message: '서버: 이미 있는 값' }, { field: 'notAField', message: 'x' }] }), { status: 400 });
        ok(eq(await readServer({ response: res }), { [key]: '서버: 이미 있는 값' }), `${tag}: 서버 오류를 입력칸 오류로 못 바꿈`);
        ok((await readServer(new Error('network'))) === null, `${tag}: 응답 없는 오류인데 null 이 아님`);
        ok((await readServer({ response: new Response('<html>', { status: 500 }) })) === null, `${tag}: JSON 아닌 응답인데 null 이 아님`);
      }
    }
  }

  // 8) 화면 상태 store — slice reducer · zustand (입력 폼 · 검색 각 1개 예시, L3)
  const kindOf = (c) => (c.input.kind === 'search' && !fieldInfos(c.input).length ? 'list' : c.input.kind);
  for (const kind of ['form', 'search', 'list']) {
    const c0 = cases.find((c) => kindOf(c) === kind && c.level === 3 && c.store === 'slice' && c.flavor === 'state');
    const z0 = cases.find((c) => kindOf(c) === kind && c.level === 3 && c.store === 'zustand' && c.flavor === 'state');
    if (!c0 || !z0) continue;
    const sm = await load(out, join(c0.dir, c0.files.find((f) => f.endsWith('.slice.ts'))), `s-${kind}`);
    const zm = await load(out, join(z0.dir, z0.files.find((f) => f.endsWith('.store.ts'))), `z-${kind}`);
    const slice = Object.entries(sm).find(([n]) => /Slice$/.test(n))[1];
    const zs = Object.entries(zm).find(([n]) => /Store$/.test(n))[1];
    const run = (dispatch, get, label) => {
      if (kind === 'list') {
        ok(get().selectedKey === null, `${label}: 처음 selectedKey 가 null 아님`);
        dispatch('select', '2');
        ok(get().selectedKey === '2', `${label}: select 결과 다름`);
        dispatch('reset');
        ok(get().selectedKey === null, `${label}: reset 후 남은 값`);
      } else if (kind === 'search') {
        ok(get().applied === null, `${label}: 처음 applied 가 null 아님`);
        dispatch('apply', { keyword: 'a' });
        dispatch('select', 'row-1');
        ok(eq(get().applied, { keyword: 'a' }) && get().selectedKey === 'row-1', `${label}: apply · select 결과 다름`);
        dispatch('apply', { keyword: 'b' });
        ok(get().selectedKey === null, `${label}: 새 검색인데 고른 행이 남음`);
        dispatch('reset');
        ok(get().applied === null && get().selectedKey === null, `${label}: reset 후 남은 값`);
      } else {
        dispatch('open');
        ok(get().isOpen === true, `${label}: open 이 안 됨`);
        dispatch('saved');
        ok(get().savedCount === 1 && get().isOpen === false, `${label}: saved 후 저장 횟수 · 닫힘이 다름`);
        dispatch('open');
        dispatch('close');
        ok(get().isOpen === false, `${label}: close 가 안 됨`);
      }
    };
    let st = slice.reducer(undefined, { type: '@@init' });
    run((a, p) => (st = slice.reducer(st, slice.actions[a](p))), () => st, `createSlice(${kind})`);
    run((a, p) => zs.getState()[a](p), () => zs.getState(), `zustand(${kind})`);
  }

  // 9) 바로 검색(디바운스) — 멈추면 한 번 · 돌아온 조건이 더 친 글자를 덮지 않음 · 바깥에서 바뀐 조건은 따라감 · 초기화
  mkdirSync(join(out, 'rt'), { recursive: true });
  const shim = join(out, 'rt', 'react-shim.mjs');
  writeFileSync(shim, REACT_SHIM);
  const auto = cases.filter((c) => c.input.autoSearch && c.flavor === 'state' && c.level >= 2 && (c.level === 2 || c.store === 'query'));
  const seen = new Set();
  let ran = 0;
  for (const c of auto) {
    const key = `${c.input.name} ${c.level}`;
    const infos = fieldInfos(c.input);
    const text = infos.find((i) => i.path.length === 1 && i.valueTs === 'string' && !i.isNum && !i.isArr && !i.opts.length && !i.f.sendAs && !Object.entries(i.f.rules ?? {}).some(([r, x]) => r !== 'maxLength' && x !== undefined && x !== '') && !i.f.required);
    if (seen.has(key) || !text) continue;
    seen.add(key);
    const hookFile = c.files.find((f) => /use\w+Form\.ts$/.test(f));
    const modelFile = c.files.find((f) => /\.(form|model|schema)\.ts$/.test(f));
    const entry = join(out, 'rt', `auto-${ran}.entry.ts`);
    const from = (f) => JSON.stringify(join(c.dir, f).replace(/\\/g, '/'));
    writeFileSync(entry, `export * from ${from(hookFile)};\nexport * from ${from(modelFile)};\nexport { mount } from 'react';\n`);
    const file = join(out, 'rt', `auto-${ran++}.mjs`);
    await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: file, alias: { react: shim }, logLevel: 'error' });
    const m = await import(pathToFileURL(file).href);
    const hook = Object.entries(m).find(([k]) => /^use\w+Form$/.test(k))[1];
    const toValues = Object.entries(m).find(([k]) => /^to\w+Values$/.test(k))?.[1];
    const tag = `바로 검색 ${c.name}`;
    const store = new Map();
    globalThis.window = { sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } };
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const calls = [];
      const h = m.mount(hook, { initial: null, onSearch: (d) => calls.push(d), onReset: () => calls.push('reset') });
      for (const i of infos.filter((x) => x.f.required)) h.act((o) => o.setField(i.key, goodValue(i)));
      const k = text.key;
      const type = (v) => h.act((o) => o.setField(k, v));
      const wait = (ms = 400) => { mock.timers.tick(ms); h.act(() => {}); };
      const val = () => h.out.values[k];
      type('가'); wait(200); type('가나'); wait(399);
      ok(calls.length === 0, `${tag}: 멈추기 전에 검색함`);
      wait(1);
      ok(calls.length === 1 && calls[0][k] === '가나', `${tag}: 멈춘 뒤 마지막 값으로 한 번 검색하지 않음 — ${J(calls)}`);
      type('다'); h.act((o) => o.submit()); wait();
      ok(calls.length === 2 && calls[1][k] === '다', `${tag}: 검색 버튼 뒤에 또 검색함 — ${J(calls)}`);
      if (c.level >= 3) {
        const back = (d) => h.set({ initial: d && toValues(d) });
        type('다라'); back(calls[0]); back(calls[1]);
        ok(val() === '다라', `${tag}: 돌아온 조건이 더 친 글자를 덮음 (${val()})`);
        wait(); type('다라마'); back(calls[2]);
        ok(calls.length === 3 && val() === '다라마', `${tag}: 두 번째로 돌아온 조건이 덮음 (${val()})`);
        type('다라'); wait();
        ok(calls.length === 3, `${tag}: 이미 찾은 조건으로 다시 검색함`);
        back({ ...calls[0], [k]: '밖' }); wait();
        ok(val() === '밖' && calls.length === 3, `${tag}: 바깥에서 바뀐 조건을 따라가지 않거나 다시 검색함 (${val()})`);
        type('바'); h.act((o) => o.reset()); wait();
        ok(calls.length === 4 && calls[3] === 'reset' && !val(), `${tag}: 초기화 뒤에 검색하거나 값이 남음 — ${J(calls.slice(3))}`);
        back(null);
        for (const i of infos.filter((x) => x.f.required)) h.act((o) => o.setField(i.key, goodValue(i)));
        type('밖'); wait();
        ok(calls.length === 5 && calls[4][k] === '밖', `${tag}: 초기화한 뒤 전에 찾던 조건으로 검색되지 않음`);
        back(calls[4]); back(calls[0]);
        ok(val() === '가나', `${tag}: 전에 넘긴 조건으로 바깥이 되돌아가도 따라가지 않음 (${val()})`);
      }
    } finally {
      mock.timers.reset();
      delete globalThis.window;
    }
  }
  ok(ran >= 4, `바로 검색 실행 검사가 ${ran}개뿐`);
  return { checks, failures };
}
