import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Stateful } from '@/shared/ui/storybook/story';
import { ChipGroup } from '../ChipGroup';

/** 단일 선택 칩 그룹 — 넓은 화면은 줄바꿈, 모바일은 좌우로 넘긴다 */
const meta = {
  title: 'sharedUI/Chip/ChipGroup',
  component: ChipGroup<string>,
  args: {
    value: 'list',
    onChange: fn(),
    options: [
      { value: 'list', label: '목록 조회' },
      { value: 'detail', label: '단건 조회' },
      { value: 'create', label: '등록' },
      { value: 'update', label: '수정' },
    ],
  },
  render: (args) => (
    <Stateful init={args.value}>
      {(value, set) => (
        <ChipGroup<string>
          {...args}
          value={value}
          onChange={(v) => {
            set(v);
            args.onChange(v);
          }}
        />
      )}
    </Stateful>
  ),
} satisfies Meta<typeof ChipGroup<string>>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export const DisabledOption: Story = {
  name: '일부 사용 안 함',
  args: {
    options: [
      { value: 'list', label: '목록 조회' },
      { value: 'detail', label: '단건 조회', disabled: true },
    ],
  },
};

/** 화면이 좁아 넘치면 좌우로 밀어 본다. 더 있는 쪽 가장자리가 흐려진다 */
export const Mobile: Story = {
  name: '모바일 (좌우 넘기기)',
  globals: { viewport: { value: 'mobile' } },
  args: { options: Array.from({ length: 10 }, (_, i) => ({ value: i ? `v${i}` : 'list', label: `선택지 ${i + 1}` })) },
};

export default meta;
