import type { Meta, StoryObj } from '@storybook/react-vite';
import { PRODUCTS } from '@/shared/ui/storybook/story';
import { TableBaseTr } from '../TableBaseTr';

const datas = PRODUCTS.map((p, i) => ({
  children: [
    { title: i ? undefined : '상품', data: p.name },
    { title: i ? undefined : '가격', data: p.price },
    { title: i ? undefined : '재고', data: p.stock, disabled: p.stock === '품절' },
  ],
}));

/** 머리글 · 본문을 합칠 수 있는 표 — title 이 있는 행마다 머리글 줄이 생기므로 첫 행에만 준다 */
const meta = {
  title: 'sharedUI/Table/TableBaseTr',
  component: TableBaseTr,
  args: { datas },
} satisfies Meta<typeof TableBaseTr>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Mobile: Story = { name: '모바일', globals: { viewport: { value: 'mobile' } } };
/** 칸마다 active(강조) · align(정렬) · width(너비) · hide(1024px 미만에서 숨김) 를 준다 */
export const CellOptions: Story = {
  name: '칸 옵션',
  args: {
    datas: datas.map(({ children: [name, price, stock] }) => ({
      children: [{ ...name, align: 'left', width: '50%' }, { ...price, active: true }, { ...stock, hide: true }],
    })),
  },
};
/** thCol · thRow(머리글) · col · row(본문)로 칸을 합친다 */
export const Merged: Story = {
  name: '칸 합치기',
  args: {
    datas: [
      { children: [{ title: '분류', data: '입력기기', row: 2 }, { title: '상품', data: '키보드' }, { title: '가격', data: '89,000원' }] },
      { children: [{ data: '마우스' }, { data: '35,000원' }] },
    ],
  },
};

export default meta;
