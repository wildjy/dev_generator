import type { Meta, StoryObj } from '@storybook/react-vite';
import { InfoTransformText } from '../InfoTransformText';

/** "항목 — 값" 줄 목록 */
const meta = {
  title: 'sharedUI/Info/InfoTransformText',
  component: InfoTransformText,
  args: {
    datas: [
      { title: '상품 금액', value: '121,000원' },
      { title: '배송비', value: '3,000원', text: '5만 원 이상 무료' },
      { title: '합계', value: '124,000원' },
    ],
  },
} satisfies Meta<typeof InfoTransformText>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const MainTitle: Story = { name: '큰 제목', args: { datas: [{ mainTitle: '결제 정보', title: '카드', value: '124,000원' }] } };

export default meta;
