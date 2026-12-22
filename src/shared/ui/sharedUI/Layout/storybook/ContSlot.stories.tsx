import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box } from '@/shared/ui/storybook/story';
import { ContSlot } from '../ContSlot';

/** 두 칸 나누기 — 모바일은 한 칸 */
const meta = {
  title: 'sharedUI/Layout/ContSlot',
  component: ContSlot,
  args: { children: [<Box key="1">왼쪽</Box>, <Box key="2">오른쪽</Box>] },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof ContSlot>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Mobile: Story = { name: '모바일', globals: { viewport: { value: 'mobile' } } };

export default meta;
