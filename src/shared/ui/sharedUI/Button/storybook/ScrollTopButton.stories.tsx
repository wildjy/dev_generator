import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, framed } from '@/shared/ui/storybook/story';
import { ScrollTopButton } from '../ScrollTopButton';

/** 맨 위로 버튼 — 한 화면 가까이(80%) 내려가면 오른쪽 아래에 뜬다 */
const meta = {
  title: 'sharedUI/Button/ScrollTopButton',
  component: ScrollTopButton,
  parameters: framed(320),
} satisfies Meta<typeof ScrollTopButton>;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: '아래로 스크롤해 보기',
  render: () => (
    <Box style={{ height: '300vh' }}>
      아래로 스크롤하면 버튼이 나타납니다.
      <ScrollTopButton />
    </Box>
  ),
};

export default meta;
