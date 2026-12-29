import { UI_KITS } from '@/entities/api';
import type { Level, LevelInfo, VariantGroup } from '@/shared/lib/generator';

export const MODULE_VARIANTS: VariantGroup[] = [{ key: 'kit', label: 'UI 키트', options: UI_KITS }];

export const MODULE_LEVELS: Record<Level, LevelInfo> = {
  1: { title: '기본', summary: '페이지마다 라우트 파일(page.tsx) 하나 — 격자 자리와 모듈을 한 파일에서 봅니다. 공통 틀은 app/(site)/layout.tsx 로 묶습니다.' },
  2: { title: '분리', summary: '라우트 파일은 얇게, 격자와 모듈은 페이지 컴포넌트(…Page)로 나눕니다.' },
  3: { title: '팀 표준', summary: '주소를 경로 상수(site.routes.ts) 한 곳에, 적은 글은 ….content.ts 에 모으고 페이지마다 브라우저 제목을 답니다.' },
  4: { title: '타입 안전', summary: '주소의 값을 검사해 바꾸는 함수 — 잘못된 주소면 요청을 보내지 않고 안내를 보입니다.' },
  5: { title: '고급', summary: '그리다 난 오류를 받는 error.tsx 와 주소 점검 파일(site.routes.check.ts).' },
};
