import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, framed, Stateful } from '@/shared/ui/storybook/story';
import { SplitPanes } from '../SplitPanes';
import { PrimaryButton } from '../buttons';

/** 좌우 분할 화면 (입력 | 결과). 1100px 이하는 한 쪽씩 보이고 위의 전환 줄로 바꾼다 */
const meta = {
  title: 'kit/레이아웃/SplitPanes',
  component: SplitPanes,
  args: { leftLabel: '입력', rightLabel: '결과', showRightKey: 0, left: null, right: <Box>결과 화면</Box> },
  argTypes: { left: { control: false }, right: { control: false } },
  parameters: { layout: 'fullscreen', ...framed(300) },
  decorators: [
    (Story) => (
      <div style={{ '--app-header-h': '0px' } as React.CSSProperties}>
        <Story />
      </div>
    ),
  ],
  render: (args) => (
    <Stateful init={0}>
      {(seq, set) => (
        <SplitPanes
          {...args}
          showRightKey={seq}
          left={
            <Box>
              <p>좁은 화면에서 출력을 누르면 결과 쪽으로 넘어갑니다.</p>
              <PrimaryButton onClick={() => set(seq + 1)}>출력</PrimaryButton>
            </Box>
          }
        />
      )}
    </Stateful>
  ),
} satisfies Meta<typeof SplitPanes>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본', globals: { viewport: { value: 'desktop' } } };
export const Mobile: Story = { name: '모바일', globals: { viewport: { value: 'mobile' } } };

export default meta;
