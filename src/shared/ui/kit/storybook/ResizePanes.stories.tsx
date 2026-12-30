import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, framed, Stateful } from '@/shared/ui/storybook/story';
import { type PaneWidths, ResizePanes } from '../ResizePanes';

const BASIC: PaneWidths = { left: 180, right: 300 };

/** 너비를 바꾸는 세 칸 — 1024px 부터 사이의 줄을 끌거나 ← → 로. 두 번 누르면 그 칸만 처음 너비 */
const meta = {
  title: 'kit/레이아웃/ResizePanes',
  component: ResizePanes,
  args: { left: <Box>목록</Box>, center: <Box>가운데</Box>, right: <Box>설정</Box>, value: BASIC, basic: BASIC, limits: { left: [140, 360], right: [240, 640] }, labels: { left: '목록 너비', right: '설정 너비' }, onChange: () => {} },
  argTypes: { left: { control: false }, center: { control: false }, right: { control: false } },
  parameters: { layout: 'fullscreen', ...framed(300) },
  render: (args) => <Stateful init={BASIC}>{(value, set) => <ResizePanes {...args} value={value} onChange={set} />}</Stateful>,
} satisfies Meta<typeof ResizePanes>;
export default meta;
export const Default: StoryObj<typeof meta> = {};
