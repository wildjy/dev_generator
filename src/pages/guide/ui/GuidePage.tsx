/**
 * 사용 설명서 — 처음 쓰는 사람도 화면 이미지를 보며 따라 할 수 있게.
 * 내용은 model/content.ts, 이미지는 public/guide (npm run guide:shots). 화면 틀은 widgets/doc-viewer.
 */
import { DocViewer } from '@/widgets/doc-viewer';
import { GUIDE } from '../model/content';

export function GuidePage() {
  return (
    <DocViewer
      chapters={GUIDE}
      tocTitle="사용 설명서"
      idPrefix="guide"
      title="개발 자동화 프레임 사용 설명서"
      intro="API 정보를 넣으면 타입 · API 함수 · React Query 훅을 만들어 주는 도구입니다. 처음이라면 1 → 2 장 순서로, 필요한 기능은 목차에서 바로 찾아 보세요. 이미지를 누르면 크게 볼 수 있습니다."
    />
  );
}
