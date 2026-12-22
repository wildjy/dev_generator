import type { Meta, StoryObj } from '@storybook/react-vite';
import { PRODUCTS } from '@/shared/ui/storybook/story';
import { TableTypeRow } from '../TableTypeRow';

/** 머리글이 행 안에 있는 표 — th: true 인 칸이 머리글 */
const meta = {
  title: 'sharedUI/Table/TableTypeRow',
  component: TableTypeRow,
  args: {
    datas: PRODUCTS.map((p) => ({
      children: [{ th: true, title: '상품' }, { label: p.name }, { th: true, title: '가격' }, { label: p.price, active: p.stock === '품절' }],
    })),
  },
} satisfies Meta<typeof TableTypeRow>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
