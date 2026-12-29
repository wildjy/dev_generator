import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, framed, Stateful } from '@/shared/ui/storybook/story';
import { PaneTabs, SlidePane, SlideStage } from '../SlidePanes';

/** 단계 화면 — 한 화면씩 통째로 옆으로 밀린다. 보이지 않는 화면의 값도 남는다 */
const meta = {
  title: 'kit/레이아웃/SlidePanes',
  component: SlideStage,
  args: { children: null },
  argTypes: { children: { control: false } },
  parameters: { layout: 'fullscreen', ...framed(300) },
  render: () => (
    <Stateful init={0}>
      {(at, set) => (
        <div style={{ '--app-header-h': '0px' } as React.CSSProperties}>
          <PaneTabs label="단계 전환" at={at} onAt={set} tabs={['첫 화면', '둘째 화면', '셋째 화면'].map((label) => ({ label }))} />
          <SlideStage>
            {['첫 화면', '둘째 화면', '셋째 화면'].map((label, i) => (
              <SlidePane key={label} index={i} at={at}>
                <Box>{label}</Box>
              </SlidePane>
            ))}
          </SlideStage>
        </div>
      )}
    </Stateful>
  ),
} satisfies Meta<typeof SlideStage>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본', globals: { viewport: { value: 'desktop' } } };
export const Mobile: Story = { name: '모바일', globals: { viewport: { value: 'mobile' } } };

export default meta;
