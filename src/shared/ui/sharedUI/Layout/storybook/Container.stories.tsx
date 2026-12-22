import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box } from '@/shared/ui/storybook/story';
import { Container } from '../Container';

/** 본문 너비를 맞추는 바깥 상자 (xl 이상 1280px) */
const meta = {
  title: 'sharedUI/Layout/Container',
  component: Container,
  args: { children: <Box>본문</Box> },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof Container>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
