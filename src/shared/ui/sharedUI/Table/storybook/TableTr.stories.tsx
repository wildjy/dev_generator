import type { Meta, StoryObj } from '@storybook/react-vite';
import { PRODUCTS } from '@/shared/ui/storybook/story';
import TableTr from '../TableTr';

/** 표 기본 틀 (TableBaseTr 가 쓴다) — caption 이 없다 */
const meta = {
  title: 'sharedUI/Table/TableTr',
  component: TableTr,
  argTypes: { children: { control: false } },
} satisfies Meta<typeof TableTr>;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: '기본',
  render: (args) => (
    <TableTr {...args}>
      <TableTr.Colgroup>
        <col width="40%" />
        <col width="30%" />
        <col width="30%" />
      </TableTr.Colgroup>
      <TableTr.Thead>
        <tr>
          <th>상품</th>
          <th>가격</th>
          <th>재고</th>
        </tr>
      </TableTr.Thead>
      <TableTr.Tbody>
        {PRODUCTS.map((p) => (
          <tr key={p.name}>
            <td>{p.name}</td>
            <td>{p.price}</td>
            <td>{p.stock}</td>
          </tr>
        ))}
      </TableTr.Tbody>
    </TableTr>
  ),
};

export default meta;
