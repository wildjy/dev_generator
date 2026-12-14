/**
 * API 코드 패턴 가이드 — 생성 코드를 팀이 어떻게 고르고 · 붙이고 · 화면에서 쓰는지 (메뉴 › 안내).
 * 내용은 model/content.ts (생성 코드 예제는 생성기를 실제로 돌린 결과), 화면 틀은 widgets/doc-viewer.
 */
import { DocViewer } from '@/widgets/doc-viewer';
import { PATTERNS } from '../model/content';

export function ApiPatternsPage() {
  return (
    <DocViewer
      chapters={PATTERNS}
      tocTitle="API 코드 패턴 가이드"
      idPrefix="patterns"
      title="API 코드 패턴 가이드"
      intro="생성 코드(L1~L5)를 팀 규칙으로 고르고, 프로젝트에 붙이고, 화면에서 쓰는 방법입니다. 예제 코드는 이 프레임의 생성기를 실제로 돌린 결과라 출력 패널과 같습니다."
    />
  );
}
