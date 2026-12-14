import type { MenuItem } from '@/shared/config/menu';
import { Notice, Section } from '@/shared/ui';

/** 아직 생성기가 없는 단계 */
export function PlannedPage({ item }: { item: MenuItem }) {
  return (
    <div className="flex-1 px-5 py-6">
      <div className="max-w-[760px] mx-auto flex flex-col gap-3">
        <Section step={item.step} tone="gray" title={item.title} sub="준비 중" desc={item.desc}>
          <Notice
            items={[
              '이 단계의 생성기는 아직 준비 중입니다.',
              '추가 방법: src/features/<이름> 에 Generator 구현 → app/registry.ts 등록 → shared/config/menu.ts 에서 generatorId 연결',
            ]}
          />
        </Section>
      </div>
    </div>
  );
}
