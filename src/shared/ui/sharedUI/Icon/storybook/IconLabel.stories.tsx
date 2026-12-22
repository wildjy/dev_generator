import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { ICON_NAMES, IconLabel } from '../Icon';

/** 글자 + 아이콘 (버튼 · 링크 안) */
const meta = {
  title: 'sharedUI/Icon/IconLabel',
  component: IconLabel,
  args: { icon: 'arrow', children: '다음 단계' },
  argTypes: { icon: opts(...ICON_NAMES), at: opts('start', 'end'), size: opts('xs', 'sm', 'md', 'lg'), children: { control: 'text' } },
} satisfies Meta<typeof IconLabel>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '뒤에 (진행)' };
export const Start: Story = { name: '앞에 (종류 표시)', args: { icon: 'book', at: 'start', children: '설명서' } };

export default meta;
