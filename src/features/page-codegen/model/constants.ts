import { UI_KITS } from '@/entities/api';
import type { Level, LevelInfo, VariantGroup } from '@/shared/lib/generator';

/** 등록 · 목록으로 버튼의 키트 — 3단계 화면과 같게 고른다 */
export const PAGE_VARIANTS: VariantGroup[] = [{ key: 'kit', label: 'UI 키트', options: UI_KITS }];

export const PAGE_LEVELS: Record<Level, LevelInfo> = {
  1: { title: '기본', summary: '라우트 파일(page.tsx) 하나에 모두 — 주소 값(useParams)을 읽어 3단계 화면에 넘기고, 이동은 useRouter.' },
  2: { title: '분리', summary: '라우트 파일은 얇게, 제목 · 버튼 · 이동은 페이지 컴포넌트(…Page)로 나눕니다.' },
  3: { title: '팀 표준', summary: '주소를 경로 상수(….routes.ts) 한 곳에 모으고, 라우트마다 브라우저 제목(metadata)을 답니다.' },
  4: { title: '타입 안전', summary: '주소의 글자를 검사해 바꾸는 함수(parse…) — 잘못된 주소면 요청을 보내지 않고 안내를 보입니다.' },
  5: { title: '고급', summary: '그리다 난 오류를 받는 error.tsx 와 주소 값 점검 파일(….routes.check.ts).' },
};
