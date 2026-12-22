import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalcInfo } from '../CalcInfo';

/** 오래 걸리는 계산을 기다리는 화면 */
const meta = {
  title: 'sharedUI/NoData/CalcInfo',
  component: CalcInfo,
  args: { datas: { name: '홍길동', time: '3', label: '주문 내역', text: '배송지' } },
} satisfies Meta<typeof CalcInfo>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const WithButton: Story = { name: '이동 버튼', args: { datas: { name: '홍길동', label: '주문 내역', button: { label: '주문 내역 보기', href: '#/' } } } };

export default meta;
