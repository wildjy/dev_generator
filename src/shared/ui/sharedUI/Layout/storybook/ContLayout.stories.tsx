import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box } from '@/shared/ui/storybook/story';
import { ContLayout } from '../ContLayout';

/** 내용을 세로로 쌓고 사이를 띄운다 */
const meta = {
  title: 'sharedUI/Layout/ContLayout',
  component: ContLayout,
  args: { children: [<Box key="1">첫째</Box>, <Box key="2">둘째</Box>, <Box key="3">셋째</Box>] },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof ContLayout>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
