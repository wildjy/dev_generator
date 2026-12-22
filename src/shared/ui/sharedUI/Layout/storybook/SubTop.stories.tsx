import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box } from '@/shared/ui/storybook/story';
import { SubTop } from '../SubTop';

/** 제목 아래 줄 — 양쪽 정렬 + 위 여백 */
const meta = {
  title: 'sharedUI/Layout/SubTop',
  component: SubTop,
  args: { children: [<Box key="1">왼쪽</Box>, <Box key="2">오른쪽</Box>] },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof SubTop>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
