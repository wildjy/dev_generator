import type { Meta, StoryObj } from '@storybook/react-vite';
import { InfoNumberText } from '../InfoNumberText';

/** 번호가 붙는 설명 목록 — 한 개뿐이면 번호를 그리지 않는다 */
const meta = {
  title: 'sharedUI/Info/InfoNumberText',
  component: InfoNumberText,
  args: {
    datas: [
      { main: '상품 고르기', text: '원하는 상품을 장바구니에 담습니다.' },
      { main: '주문하기', text: '배송지를 적고 결제합니다.' },
      { text1: '배송 준비', text2: '배송 중', text3: '배송 완료' },
    ],
  },
} satisfies Meta<typeof InfoNumberText>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Single: Story = { name: '한 개 (번호 없음)', args: { datas: [{ text: '배송지를 확인하세요.' }] } };

export default meta;
