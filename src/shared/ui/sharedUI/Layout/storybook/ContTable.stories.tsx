import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box } from '@/shared/ui/storybook/story';
import { ContTable } from '../ContTable';

/** 표 위 여백 상자 */
const meta = {
  title: 'sharedUI/Layout/ContTable',
  component: ContTable,
  args: { children: <Box>표가 들어갈 자리</Box> },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof ContTable>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
