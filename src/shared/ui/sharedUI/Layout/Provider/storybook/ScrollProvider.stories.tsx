import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, framed } from '@/shared/ui/storybook/story';
import { ScrollProvider, useScroll } from '../ScrollProvider';

function ScrollState() {
  const { isFixed, scrollDirection } = useScroll();
  return (
    <p style={{ position: 'fixed', top: 16, left: 16 }}>
      isFixed: {String(isFixed)} · 방향: {scrollDirection ? '아래로' : '위로'}
    </p>
  );
}

/** 스크롤 상태(붙임 여부 · 방향)를 useScroll 로 나눠 준다 */
const meta = {
  title: 'sharedUI/Layout/ScrollProvider',
  component: ScrollProvider,
  argTypes: { children: { control: false } },
  parameters: framed(320),
} satisfies Meta<typeof ScrollProvider>;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: '상태 보기',
  render: (args) => (
    <ScrollProvider {...args}>
      <Box style={{ height: '300vh', paddingTop: 48 }}>위아래로 스크롤해 보세요.</Box>
      <ScrollState />
    </ScrollProvider>
  ),
};

export default meta;
