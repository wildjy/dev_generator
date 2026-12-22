import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, framed } from '@/shared/ui/storybook/story';
import { ScrollProvider } from '../../Layout/Provider/ScrollProvider';
import { FloatingStepBar } from '../FloatingStepBar';

/** JStepBar + 모바일의 떠 있는 버튼 (Open 을 누르면 단계 시트가 올라온다). ScrollProvider 안에서 쓴다 */
const meta = {
  title: 'sharedUI/Stepbar/FloatingStepBar',
  component: FloatingStepBar,
  args: { currentStep: 1, step: [
  { id: 1, label: { label: '기본 정보', userName: '홍길동' }, url: '#/', result: { active: true, value: '입력 완료' } },
  { id: 2, label: '배송지', url: '#/', result: { active: true, value: '입력 완료' } },
  { id: 3, label: '상품 담기', url: '#/', result: { active: true, value: 5 } },
  { id: 4, label: '결제', url: '#/', result: { active: false, value: '결제하기' } },
  { id: 5, label: '후기', url: '#/', result: { active: false, value: undefined, disabled: true, message: '준비 중', alertMsg: '아직 쓸 수 없습니다.' } },
] },
  parameters: framed(440),
  decorators: [
    (Story) => (
      <ScrollProvider>
        <Story />
        <Box style={{ height: '200vh' }}>본문</Box>
      </ScrollProvider>
    ),
  ],
} satisfies Meta<typeof FloatingStepBar>;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { name: '모바일', globals: { viewport: { value: 'mobile' } } };
export const Desktop: Story = { name: 'PC', globals: { viewport: { value: 'desktop' } } };

export default meta;
