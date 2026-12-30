/**
 * 실습: 휴대폰 번호 관리 — 팝업부터 Redux 까지 7단계로 하나씩 더해 가며 배운다 (메뉴 › 안내).
 * code/ 의 파일을 여기서 실제로 실행하고, 같은 파일의 글을 그대로 보여 준다 — 설명과 동작이 어긋나지 않는다.
 * code/ 의 API 코드(api · model · queries)는 생성기 결과다 (npm run docs:practice).
 */
import { useEffect } from 'react';
import { DocViewer } from '@/widgets/doc-viewer';
import { mock } from '../code/mockServer';
import { PRACTICE } from '../model/content';
import { SmsToast } from './SmsToast';

export function PracticePage() {
  useEffect(() => () => mock.reset(), []);
  return (
    <>
      <DocViewer
        chapters={PRACTICE}
        tocTitle="실습: 휴대폰 번호 관리"
        idPrefix="practice"
        title="실습: 휴대폰 번호 관리"
        intro="팝업 하나에서 시작해 번호 목록 · 해제 · 인증 · 타이머 · 재사용 · Redux 를 하나씩 더합니다. 단계마다 직접 눌러 보고, 그 화면을 만든 코드를 그대로 봅니다. 서버는 이 화면 안의 가짜 서버라 실제 문자는 가지 않고, 새로 고침하면 처음 상태가 됩니다."
      />
      <SmsToast />
    </>
  );
}
