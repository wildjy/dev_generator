import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { InfoNoData } from '../InfoNodata';

/** 내용이 없거나 볼 수 없을 때의 안내 — 아이콘 · 제목 · 설명 · 이용 Tip · 이동 버튼 */
const meta = {
  title: 'sharedUI/Info/InfoNoData',
  component: InfoNoData,
  args: { iconType: 'info', title: '주문 내역이 없습니다', subTxt: '상품을 주문하면 여기에서 볼 수 있습니다.' },
  argTypes: { iconType: opts('default', 'info', 'lock', 'loading', 'delay'), title: { control: 'text' }, subTxt: { control: 'text' } },
} satisfies Meta<typeof InfoNoData>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const WithButton: Story = { name: '이동 버튼', args: { button: { label: '상품 보러 가기', url: '#/' } } };
export const WithTip: Story = {
  name: '강조 글 · 이용 Tip',
  args: { iconType: 'lock', title: '로그인이 필요합니다', infoTxt: { label: '30분 동안 쓰지 않으면 로그아웃됩니다.' }, tip: [{ text: '비회원 주문은 주문 번호로 찾을 수 있습니다.' }, { text: '로그인 상태를 유지할 수 있습니다.' }] },
};

export default meta;
