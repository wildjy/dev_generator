import type { Meta, StoryObj } from '@storybook/react-vite';
import { PRODUCTS } from '@/shared/ui/storybook/story';
import { TableBase } from '../TableBase';

const datas = PRODUCTS.map((p) => ({
  children: [
    { title: '상품', data: p.name },
    { title: '가격', data: p.price },
    { title: '재고', data: p.stock, disabled: p.stock === '품절' },
  ],
}));

/** 자료로 그리는 표 — 머리글은 첫 행의 title 로 만든다 */
const meta = {
  title: 'sharedUI/Table/TableBase',
  component: TableBase,
  args: { datas },
} satisfies Meta<typeof TableBase>;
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

export default meta;
