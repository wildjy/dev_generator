import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, framed } from '@/shared/ui/storybook/story';
import { ScrollProvider } from '../Provider/ScrollProvider';
import { ScrollBottom } from '../ScrollBottom';

/** 아래 고정 줄 — 내리는 동안 숨고 올리면 나타난다 (ScrollProvider 안에서) */
const meta = {
  title: 'sharedUI/Layout/ScrollBottom',
  component: ScrollBottom,
  args: { children: <p style={{ padding: 16 }}>아래 고정 줄</p> },
  argTypes: { children: { control: false } },
  parameters: { layout: 'fullscreen', ...framed(400) },
  decorators: [
    (Story) => (
      <ScrollProvider>
        <Story />
        <Box style={{ height: '300vh' }}>위아래로 스크롤해 보세요.</Box>
      </ScrollProvider>
    ),
  ],
} satisfies Meta<typeof ScrollBottom>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
