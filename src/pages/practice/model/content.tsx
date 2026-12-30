/** 실습 내용 — 코드는 code/ 의 파일을 그대로 읽어 보여 준다 (?raw). 고칠 때는 그 파일을 고친다 */
import type { DocBlock, DocChapter } from '@/widgets/doc-viewer';
import api from '../code/api/index.ts?raw';
import client from '../code/client.ts?raw';
import mutations from '../code/queries/member.mutations.ts?raw';
import queries from '../code/queries/member.queries.ts?raw';
import modal from '../code/step1/Modal.tsx?raw';
import popup1 from '../code/step1/PhonePopup.tsx?raw';
import list2 from '../code/step2/PhoneList.tsx?raw';
import list3 from '../code/step3/PhoneList.tsx?raw';
import popup4 from '../code/step4/PhonePopup.tsx?raw';
import verify4 from '../code/step4/PhoneVerify.tsx?raw';
import countdown from '../code/step5/useCountdown.ts?raw';
import verify5 from '../code/step5/PhoneVerify.tsx?raw';
import addBox from '../code/step6/AddPhoneBox.tsx?raw';
import verifyModal from '../code/step6/PhoneVerifyModal.tsx?raw';
import signUpBox from '../code/step6/SignUpBox.tsx?raw';
import keepDraft from '../code/step7/KeepDraft.tsx?raw';
import slice from '../code/step7/phoneDraftSlice.ts?raw';
import store from '../code/step7/store.ts?raw';
import verify7 from '../code/step7/PhoneVerify.tsx?raw';
import styles from '../code/styles.ts?raw';
import { PhonePopup as Step1 } from '../code/step1/PhonePopup';
import { PhonePopup as Step2 } from '../code/step2/PhonePopup';
import { PhonePopup as Step3 } from '../code/step3/PhonePopup';
import { PhonePopup as Step4 } from '../code/step4/PhonePopup';
import { PhonePopup as Step5 } from '../code/step5/PhonePopup';
import { AddPhoneBox } from '../code/step6/AddPhoneBox';
import { SignUpBox } from '../code/step6/SignUpBox';
import { KeepDraft } from '../code/step7/KeepDraft';
import { phoneDraft } from '../code/step7/phoneDraftSlice';
import { store as appStore } from '../code/step7/store';
import { Live } from '../ui/Live';

const code = (title: string, text: string): DocBlock => ({ type: 'code', title, code: text.replace(/\r\n/g, '\n').trimEnd() });

export const PRACTICE: DocChapter[] = [
  {
    id: 'ready',
    title: '시작하기 전에',
    summary: '무엇을 만들고 무엇을 배우는지',
    open: { menu: 'api-query', label: 'API 연동 열기' },
    blocks: [
      {
        type: 'table',
        head: ['단계', '만들 것', '배울 개념'],
        rows: [
          ['1', '팝업 열고 닫기', '`useState`, 부모와 자식'],
          ['2', '번호 목록 보여주기', '`useQuery`'],
          ['3', '번호 해제하기', '`useMutation`, 목록 다시 받기'],
          ['4', '인증번호 받고 확인하기', '성공과 실패 처리'],
          ['5', '3분 타이머', '`useEffect`'],
          ['6', '모달 하나를 두 곳에서 쓰기', '`props` 로 재사용'],
          ['7', '닫았다 열어도 입력 유지하기', 'Redux'],
        ],
      },
      { type: 'p', text: '앞 단계에서 만든 것에 하나씩 더합니다. 순서대로 보세요.' },
      { type: 'list', items: ['**API 코드는 직접 쓰지 않습니다** — 1단계 API 연동의 예시 네 개(번호 목록 · 해제 · 인증번호 발송 · 확인)를 **L2** 로 만든 결과입니다. 배울 것은 그 훅을 화면에서 쓰는 방법입니다.', '프로젝트에 필요한 패키지: `@tanstack/react-query` · `ky`, 7단계는 `@reduxjs/toolkit` · `react-redux`.', '일곱 단계는 가짜 서버 하나를 같이 씁니다. 앞 단계에서 해제한 번호는 다음 단계에도 없으니, 필요하면 **처음으로** 를 누르세요.', '앱 맨 위에 `QueryClientProvider` 가 한 번 있어야 합니다 — 메뉴 › 안내 › API 코드 패턴 가이드의 "프로젝트에 처음 붙일 때".'] },
      code('api/index.ts — 생성 결과', api),
      code('styles.ts — 실습에서 같이 쓰는 모양', styles),
    ],
  },
  {
    id: 'step1',
    title: '1단계 · 팝업 열고 닫기',
    summary: 'useState, 부모와 자식',
    blocks: [
      { type: 'live', render: () => <Live><Step1 /></Live> },
      { type: 'list', items: ['`useState` 는 화면이 기억하는 값입니다. 값을 바꾸면 화면이 다시 그려집니다.', '**부모**(`PhonePopup`)가 `isOpen` 을 기억하고, **자식**(`Modal`)에게 `onClose` 를 넘깁니다. 자식은 직접 닫지 못하고 닫아 달라고 알리기만 합니다.', '`{isOpen && <Modal />}` — `false` 면 팝업이 아예 그려지지 않습니다. 이 점이 7단계의 이유가 됩니다.'] },
      code('step1/PhonePopup.tsx — 부모', popup1),
      code('step1/Modal.tsx — 자식', modal),
      { type: 'tip', tone: 'warn', items: ['`onClick={setIsOpen(true)}` 는 그리는 순간 바로 실행됩니다. `onClick={() => setIsOpen(true)}` 처럼 함수로 넘기세요.', '`isOpen` 을 부모와 자식에 따로 두면 한쪽만 닫히는 일이 생깁니다. 값은 한 곳에만 둡니다.'] },
    ],
  },
  {
    id: 'step2',
    title: '2단계 · 번호 목록 보여주기',
    summary: 'useQuery',
    blocks: [
      { type: 'live', render: () => <Live situations={['fail']}><Step2 /></Live> },
      { type: 'steps', items: ['팝업을 열면 "불러오는 중" 이 잠깐 보이고 목록이 나옵니다.', '닫았다 다시 열면 목록이 **바로** 보입니다. 받아 둔 값을 먼저 보이고 뒤에서 새로 받기 때문입니다.', '**처음으로** 를 누르고 **서버가 실패로 답하기** 를 켠 뒤 열어 보세요. 오류 문구와 "다시 시도" 가 나옵니다.'] },
      { type: 'list', items: ['`queryKey` 는 받아 둔 값의 이름표, `queryFn` 은 값을 받아 오는 함수입니다.', '화면은 네 가지를 그립니다 — 불러오는 중(`isPending`) · 실패(`isError`) · 없음 · 있음.'] },
      code('queries/member.queries.ts — 생성 결과', queries),
      code('step2/PhoneList.tsx', list2),
      { type: 'p', text: '팝업은 1단계의 글 한 줄을 `<PhoneList />` 로 바꾼 것뿐입니다.' },
      { type: 'tip', tone: 'warn', items: ['받은 목록을 `useState` 에 옮겨 담지 마세요. 새로 받아도 옮겨 둔 값은 그대로라 화면이 예전 목록에 머뭅니다.', '`isPending` · `isError` 를 먼저 걸러야 그 아래에서 `data` 를 안전하게 쓸 수 있습니다.'] },
    ],
  },
  {
    id: 'step3',
    title: '3단계 · 번호 해제하기',
    summary: 'useMutation, 목록 다시 받기',
    blocks: [
      { type: 'live', render: () => <Live situations={['fail']}><Step3 /></Live> },
      { type: 'list', items: ['`useQuery` 는 화면이 보이면 저절로 실행되고, `useMutation` 은 **`mutate` 를 부를 때만** 실행됩니다.', '해제에 성공하면 `invalidateQueries` 로 목록이 낡았다고 알립니다. 그러면 React Query 가 목록을 다시 받습니다.', '`askId` 는 지금 묻고 있는 줄의 번호입니다. 줄마다 `true` / `false` 를 두지 않아도 됩니다.'] },
      code('queries/member.mutations.ts — 생성 결과 (3 · 4단계가 같이 씀)', mutations),
      code('step3/PhoneList.tsx — 2단계에 해제를 더함', list3),
      { type: 'tip', tone: 'warn', items: ['`invalidateQueries` 의 `queryKey` 가 조회할 때와 다르면 아무 일도 일어나지 않고 오류도 나지 않습니다. 목록이 그대로면 이것부터 보세요.', '생성 레벨을 **L3 이상** 으로 하면 이 줄이 훅 안에 들어가고, 키도 한 곳에서 관리합니다.', '`ky` 는 DELETE 가 실패하면 스스로 2번까지 다시 보냅니다. 두 번 처리되면 안 되는 API 는 `apiClient` 에 `retry: 0` 을 넣으세요.'] },
    ],
  },
  {
    id: 'step4',
    title: '4단계 · 인증번호 받고 확인하기',
    summary: '성공과 실패 처리',
    blocks: [
      { type: 'live', render: () => <Live situations={['fail']}><Step4 /></Live> },
      { type: 'steps', items: ['**번호 추가** 를 누르고 `01012345678` 처럼 적은 뒤 **인증번호 받기** 를 누릅니다.', '아래에 뜬 실습용 문자의 번호를 보고, 먼저 **틀린 번호** 로 확인해 보세요.', '맞는 번호로 확인하면 목록에 새 번호가 생깁니다.'] },
      { type: 'list', items: ['**성공**: `mutate(값, { onSuccess })` — 보낸 뒤에 할 일을 적습니다. 인증번호 칸은 발송이 성공한 다음에 나옵니다.', '**실패**: `send.error` · `check.error` 를 화면에 보입니다. 무엇이 잘못됐는지는 서버가 알기 때문에 서버의 문구를 그대로 씁니다.', '**보내는 중**: `isPending` 동안 버튼을 막아 두 번 눌리지 않게 합니다.', '`PhoneVerify` 는 인증만 합니다. 끝난 뒤 목록을 다시 받는 일은 부모가 `onVerified` 에서 합니다 — 6단계에서 다시 쓰기 위해서입니다.'] },
      code('step4/PhoneVerify.tsx', verify4),
      code('step4/PhonePopup.tsx — 목록과 인증을 잇는 부모', popup4),
      code('client.ts — 서버의 문구를 error.message 로', client),
      { type: 'tip', tone: 'warn', items: ['다시 보낼 때 앞의 오류가 남아 있으면 헷갈립니다. `reset()` 으로 지우고 시작하세요.', '맞는 번호인지는 **서버만** 판단합니다. 인증번호를 응답에 담아 화면에서 비교하면 누구나 볼 수 있습니다.'] },
    ],
  },
  {
    id: 'step5',
    title: '5단계 · 3분 타이머',
    summary: 'useEffect',
    blocks: [
      { type: 'live', render: () => <Live situations={['short', 'fail']}><Step5 /></Live> },
      { type: 'p', text: '3분을 기다리지 않으려면 **인증 시간 10초로** 를 켜고 인증번호를 받으세요. 시간이 다 되면 입력칸이 막히고 "다시 받기" 만 남습니다.' },
      { type: 'list', items: ['`useEffect` 는 화면을 그린 **뒤에** 할 일을 적는 곳입니다. 타이머처럼 React 밖의 것을 켤 때 씁니다.', '돌려주는 함수(`return () => clearInterval(timer)`)가 **정리** 입니다. 팝업을 닫으면 타이머도 멈춥니다.', '`[isRunning]` 이 바뀔 때만 다시 실행합니다. 시간이 남아 있는 동안 타이머는 하나뿐입니다.', '남은 시간은 **끝나는 시각 − 지금** 으로 구합니다.'] },
      code('step5/useCountdown.ts', countdown),
      code('step5/PhoneVerify.tsx — 4단계에 남은 시간 · 다시 받기를 더함', verify5),
      { type: 'tip', tone: 'warn', items: ['정리 함수를 빼먹으면 팝업을 열 때마다 타이머가 하나씩 늘어납니다.', '화면의 시간은 안내일 뿐입니다. 시간이 지났는지는 서버가 다시 확인해야 합니다.', '시간은 서버가 준 `expiresInSeconds` 를 씁니다. 화면에 180 을 적어 두면 서버가 바뀔 때 어긋납니다.'] },
    ],
  },
  {
    id: 'step6',
    title: '6단계 · 모달 하나를 두 곳에서 쓰기',
    summary: 'props 로 재사용',
    blocks: [
      { type: 'live', render: () => <Live situations={['fail']}><div className="flex flex-col gap-6"><SignUpBox /><AddPhoneBox /></div></Live> },
      { type: 'list', items: ['같은 모달을 회원가입과 번호 추가에서 씁니다. **다른 것만** `props` 로 받습니다 — 제목 · 용도 · 끝난 뒤 할 일.', '끝난 뒤 할 일은 쓰는 곳이 정합니다. 회원가입은 번호를 화면에 남기고, 번호 추가는 목록을 다시 받습니다.'] },
      code('step6/PhoneVerifyModal.tsx — 하나뿐인 모달', verifyModal),
      code('step6/SignUpBox.tsx — 쓰는 곳 1', signUpBox),
      code('step6/AddPhoneBox.tsx — 쓰는 곳 2', addBox),
      { type: 'tip', tone: 'warn', items: ['모달 안에 `if (회원가입이면) … else …` 가 늘어나면 신호입니다. 그 일은 `onVerified` 로 밖에 넘기세요.', '파일을 복사해 두 벌로 만들면 고칠 때 한쪽을 빼먹습니다.'] },
    ],
  },
  {
    id: 'step7',
    title: '7단계 · 닫았다 열어도 입력 유지하기',
    summary: 'Redux',
    blocks: [
      { type: 'live', render: () => <Live situations={['fail']} onReset={() => appStore.dispatch(phoneDraft.actions.clear())}><KeepDraft /></Live> },
      { type: 'p', text: '번호를 몇 자리 적고 닫았다가 다시 열어 보세요. 적던 번호가 남아 있습니다. 6단계의 모달에서 똑같이 하면 사라집니다.' },
      { type: 'list', items: ['팝업을 닫으면 그 안의 `useState` 도 함께 사라집니다(1단계). 남기려면 값을 **팝업 밖** 에 두어야 합니다.', '`store` 는 앱 전체가 함께 쓰는 보관함, `slice` 는 그 안의 한 칸과 바꾸는 방법입니다.', '읽을 때는 `useSelector`, 바꿀 때는 `dispatch(동작)`. 화면이 값을 직접 고치지 않습니다.', '바뀐 곳은 `PhoneVerify` 의 `phone` 뿐입니다. 인증번호와 남은 시간은 그대로 `useState` 에 두어, 다시 열면 인증번호부터 새로 받습니다.'] },
      code('step7/phoneDraftSlice.ts — 보관할 값과 바꾸는 방법', slice),
      code('step7/store.ts — 앱에 하나', store),
      code('step7/PhoneVerify.tsx — phone 만 store 로 옮김', verify7),
      code('step7/KeepDraft.tsx — Provider 와 쓰는 곳', keepDraft),
      { type: 'h', text: 'Redux 를 언제 쓸까' },
      {
        type: 'table',
        head: ['상황', '알맞은 곳'],
        rows: [
          ['한 화면에서만 쓴다', '`useState`'],
          ['바로 위 부모까지만 남으면 된다', '부모의 `useState` 를 `props` 로'],
          ['서로 떨어진 여러 화면이 같이 읽고 바꾼다', '**Redux** — 이미 Redux 를 쓰는 프로젝트라면 더 알맞다'],
          ['서버에서 받은 값', '`useQuery` — Redux 에 복사하지 않는다'],
          ['새로 고침해도 남아야 한다', '`sessionStorage` (2단계 상태 · 폼의 L5)'],
        ],
      },
      { type: 'tip', tone: 'warn', items: ['전화번호는 개인정보입니다. 인증이 끝나면 `clear()` 로 지우고, 로그아웃할 때도 지우세요.', '인증번호처럼 한 번 쓰고 버리는 값은 store 에 넣지 마세요.', '`Provider` 를 팝업 안에 두지 마세요. 앱 맨 위에 한 번만 둡니다.'] },
    ],
  },
  {
    id: 'next',
    title: '다음에 할 일',
    summary: '이 도구로 같은 화면을 만들려면',
    blocks: [
      {
        type: 'table',
        head: ['만들 것', '메뉴', '예시 · 모듈'],
        rows: [
          ['API 코드', '1단계 API 연동', '"인증번호 발송" · "내 휴대폰 번호 해제"'],
          ['인증번호 입력 폼 · Redux 화면 상태', '2단계 상태 · 폼', '"인증번호 확인", 상태 관리 `createSlice`'],
          ['번호 목록 화면', '3단계 UI 컴포넌트', '"내 휴대폰 번호"'],
          ['발송 → 남은 시간 → 확인까지 한 번에', '모듈 조립', '휴대폰 인증 모듈'],
        ],
      },
    ],
  },
];
