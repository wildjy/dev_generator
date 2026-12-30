// 실습 장 점검 — 실제 브라우저에서 일곱 단계를 배우는 사람처럼 눌러 본다. (npm run build 뒤에, 약 30초)
//   npm run check:practice [-- --shots 폴더]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openBrowser, sleep } from './browser.mjs';

const at = process.argv.indexOf('--shots');
const shotDir = at > 0 ? process.argv[at + 1] : null;
const b = await openBrowser();
const { ev, waitFor } = b;
const fails = [];
let checks = 0;
const has = (name, ok, got = '') => {
  checks++;
  if (!ok) fails.push(`${name}${got === '' ? '' : ` — ${typeof got === 'string' ? got : JSON.stringify(got)}`}`);
};
const S = JSON.stringify;
const live = (n) => `document.querySelector('#practice-step${n} [data-live]')`;
/** 단계 칸 안의 버튼 — 팝업이 열려 있으면 팝업 안에서 찾는다 */
const find = (n, text) => `[...((${live(n)}.querySelector('dialog[open]')) ?? ${live(n)}).querySelectorAll('button')].find((e) => e.textContent.trim().startsWith(${S(text)}))`;
/** 진짜 마우스로 누른다 — 가려진 버튼은 눌리지 않는다 */
const press = async (expr) => {
  // 목록이 도착하면 아래 버튼이 밀린다 — 다 온 뒤에 자리를 잰다
  await waitFor(`!!(${expr}) && !(${expr}).disabled && ![...document.querySelectorAll('[data-live]')].some((e) => /불러오는 중/.test(e.innerText))`);
  const p = await ev(`(() => { const e = ${expr}; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await b.drag(p, p, 1);
  await sleep(60);
};
const click = (n, text) => press(find(n, text));
const type = async (n, label, value) => {
  const box = `${live(n)}.querySelector('input[aria-label=${S(label)}]')`;
  await waitFor(`!!${box} && !${box}.disabled`);
  await ev(`(() => { const i = ${box}; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${S(value)}); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await sleep(40);
};
const text = (n) => ev(`${live(n)}.innerText`);
const sees = async (n, re) => waitFor(`${re}.test(${live(n)}.innerText)`, 3000).then(() => true, () => false);
const rows = (n) => ev(`${live(n)}.querySelectorAll('li').length`);
const isOpen = (n) => ev(`!!${live(n)}.querySelector('dialog[open]')`);
const chip = (n, label) => press(`[...${live(n)}.querySelectorAll('[role=checkbox]')].find((e) => e.textContent.trim() === ${S(label)})`);
const sms = async () => (await waitFor(`!!document.querySelector('[data-sms]')`), ev(`document.querySelector('[data-sms]').dataset.sms`));
const shot = async (name) => { if (shotDir) { mkdirSync(shotDir, { recursive: true }); writeFileSync(join(shotDir, `${name}.png`), await b.shot()); } };

try {
  await b.size(1440, 1000);
  await b.send('Page.navigate', { url: `${b.origin}/index.html#/practice` });
  await waitFor(`!!document.querySelector('#practice-step7')`);
  // 처음 한 번 뜨는 폴더 구조 고르기를 닫는다
  const later = `[...document.querySelectorAll('button')].find((e) => e.offsetParent && e.textContent.trim().startsWith('나중에'))`;
  await waitFor(`!!${later}`);
  await ev(`(${later}.click(), true)`);
  await waitFor(`!${later}`);
  await sleep(300);

  // 1 팝업
  await click(1, '휴대폰 번호 관리');
  has('1단계: 열림', await isOpen(1));
  await click(1, '닫기');
  has('1단계: 닫기 버튼', !(await isOpen(1)));
  await click(1, '휴대폰 번호 관리');
  await b.key('Escape', 'Escape', 27);
  await sleep(100);
  has('1단계: Esc 로 닫히고 다시 열림', !(await isOpen(1)) && (await click(1, '휴대폰 번호 관리'), await isOpen(1)));
  await click(1, '닫기');

  // 2 목록 — 잠깐 보이는 "불러오는 중" 은 놓치지 않게 지켜본다
  await ev(`(new MutationObserver(() => { if (/불러오는 중/.test(${live(2)}.innerText)) window.__wait = true; }).observe(${live(2)}, { childList: true, subtree: true }), true)`);
  await click(2, '휴대폰 번호 관리');
  has('2단계: 불러오는 중이 보임', await ev(`window.__wait === true`));
  has('2단계: 두 줄', (await sees(2, /4321/)) && (await rows(2)) === 2, await text(2));
  await click(2, '닫기');
  await click(2, '처음으로');
  await chip(2, '서버가 실패로 답하기');
  await click(2, '휴대폰 번호 관리');
  has('2단계: 실패하면 서버의 문구와 다시 시도', (await sees(2, /처리하지 못했습니다/)) && (await ev(`!!(${find(2, '다시 시도')})`)), await text(2));
  await click(2, '닫기');
  await click(2, '처음으로');

  // 3 해제
  await click(3, '휴대폰 번호 관리');
  await click(3, '해제');
  await click(3, '취소');
  has('3단계: 취소하면 그대로', (await rows(3)) === 2);
  await click(3, '해제');
  await click(3, '정말 해제');
  await waitFor(`${live(3)}.querySelectorAll('li').length === 1`).catch(() => {});
  has('3단계: 해제하면 목록이 다시 옴', (await rows(3)) === 1 && !/5678/.test(await text(3)), await text(3));
  await click(3, '닫기');
  await click(3, '처음으로');

  // 4 인증
  await click(4, '휴대폰 번호 관리');
  await click(4, '번호 추가');
  await type(4, '휴대폰 번호', '010-1234');
  has('4단계: 번호가 모자라면 막힘', await ev(`(${find(4, '인증번호 받기')}).disabled`));
  await type(4, '휴대폰 번호', '010-1234-9999');
  await click(4, '인증번호 받기');
  const c4 = await sms();
  await shot('step4');
  has('4단계: 문자가 팝업 위에 보임', await ev(`document.querySelector('[data-sms]').matches(':popover-open')`));
  await type(4, '인증번호', c4 === '111111' ? '222222' : '111111');
  await click(4, '확인');
  has('4단계: 틀린 번호는 이유를 보임', await sees(4, /맞지 않습니다/), await text(4));
  await type(4, '인증번호', c4);
  await click(4, '확인');
  has('4단계: 성공하면 목록에 더해짐', (await sees(4, /9999/)) && (await rows(4)) === 3 && !(await ev(`!!document.querySelector('[data-sms]')`)), await text(4));
  await click(4, '닫기');
  await click(4, '처음으로');

  // 5 타이머
  await click(5, '휴대폰 번호 관리');
  await click(5, '번호 추가');
  await type(5, '휴대폰 번호', '01012348888');
  await click(5, '인증번호 받기');
  has('5단계: 3분에서 줄어듦', (await sees(5, /3:00|2:5\d/)) && (await sees(5, /2:5[0-8]/)), await text(5));
  await click(5, '닫기');
  await chip(5, '인증 시간 10초로');
  await click(5, '휴대폰 번호 관리');
  await type(5, '휴대폰 번호', '01012348888');
  await click(5, '인증번호 받기');
  await waitFor(`/시간이 지났습니다/.test(${live(5)}.innerText)`, 13000).catch(() => {});
  has('5단계: 시간이 다 되면 막힘', /0:00/.test(await text(5)) && (await ev(`${live(5)}.querySelector('input[aria-label="인증번호"]').disabled`)), await text(5));
  await click(5, '다시 받기');
  has('5단계: 다시 받으면 이어짐', await sees(5, /0:(10|0\d)[^]*보냈습니다/), await text(5));
  await type(5, '인증번호', await sms());
  await click(5, '확인');
  has('5단계: 성공', await sees(5, /8888/), await text(5));
  await click(5, '닫기');
  await click(5, '처음으로');

  // 6 두 곳
  await click(6, '휴대폰 인증');
  has('6단계: 제목이 쓰는 곳마다 다름 (가입)', /가입 휴대폰 인증/.test(await text(6)));
  await type(6, '휴대폰 번호', '01055556666');
  await click(6, '인증번호 받기');
  await waitFor(`!!${live(6)}.querySelector('input[aria-label="인증번호"]')`);
  await type(6, '인증번호', await sms());
  await click(6, '확인');
  has('6단계: 가입은 번호를 남기고 목록은 그대로', (await sees(6, /인증한 번호: 01055556666/)) && (await rows(6)) === 2 && !(await isOpen(6)), await text(6));
  await click(6, '번호 추가');
  has('6단계: 제목이 쓰는 곳마다 다름 (추가)', /새 번호 추가/.test(await text(6)));
  await type(6, '휴대폰 번호', '010777');
  await click(6, '닫기');
  await click(6, '번호 추가');
  has('6단계: 닫으면 적던 번호가 사라짐', (await ev(`${live(6)}.querySelector('input[aria-label="휴대폰 번호"]').value`)) === '');
  await click(6, '닫기');

  // 7 Redux
  await click(7, '휴대폰 인증');
  await type(7, '휴대폰 번호', '0107777');
  await click(7, '닫기');
  has('7단계: 팝업 밖에서도 읽음', /적던 번호: 0107777/.test(await text(7)), await text(7));
  await click(7, '이어서 인증하기');
  has('7단계: 다시 열어도 남음', (await ev(`${live(7)}.querySelector('input[aria-label="휴대폰 번호"]').value`)) === '0107777');
  await type(7, '휴대폰 번호', '01077778888');
  await click(7, '인증번호 받기');
  await waitFor(`!!${live(7)}.querySelector('input[aria-label="인증번호"]')`);
  await type(7, '인증번호', await sms());
  await click(7, '확인');
  has('7단계: 끝나면 지움', await sees(7, /^(?![^]*적던 번호)[^]*휴대폰 인증/), await text(7));

  // 너비 · 색
  for (const dark of [false, true]) {
    await ev(`(document.documentElement.classList.toggle('dark', ${dark}), true)`);
    for (const w of [1440, 768, 390]) {
      await b.size(w, 900);
      await sleep(200);
      const over = await ev(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
      has(`${w} ${dark ? '다크' : '라이트'}: 가로 넘침 없음`, over <= 0, over);
      await click(6, '번호 추가');
      const d = await ev(`(() => { const e = ${live(6)}.querySelector('dialog'); const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return { in: r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1, bg: c.backgroundColor, fg: c.color }; })()`);
      has(`${w} ${dark ? '다크' : '라이트'}: 팝업이 화면 안 · 글자가 보임`, d.in && d.bg !== d.fg && (d.bg !== 'rgb(255, 255, 255)') === dark, d);
      if (w !== 768) await shot(`modal-${w}-${dark ? 'dark' : 'light'}`);
      await click(6, '닫기');
    }
  }
  has('콘솔 오류 없음', !b.errors.filter((e) => !/favicon/.test(e)).length, b.errors.slice(0, 3));
} catch (e) {
  fails.push(`멈춤: ${e.message}`);
} finally {
  await b.close();
}
if (fails.length) {
  console.log(`   ✘ 실습 장 점검 실패 ${fails.length}건 (${checks}개 중)\n   - ${fails.join('\n   - ')}`);
  process.exit(1);
}
console.log(`   ✔ 실습 장 점검 ${checks}개 통과`);
process.exit(0);
