import type { Meta, StoryObj } from '@storybook/react-vite';
import { PRODUCTS } from '@/shared/ui/storybook/story';
import Table from '../Table';

/** 표 기본 틀 — Colgroup · Thead · Tbody 를 직접 조립한다 */
const meta = {
  title: 'sharedUI/Table/Table',
  component: Table,
  argTypes: { children: { control: false } },
} satisfies Meta<typeof Table>;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: '기본',
  render: (args) => (
    <Table {...args}>
      <Table.Colgroup>
        <col width="40%" />
        <col width="30%" />
        <col width="30%" />
      </Table.Colgroup>
      <Table.Thead>
        <tr>
          <th>상품</th>
          <th>가격</th>
          <th>재고</th>
        </tr>
      </Table.Thead>
      <Table.Tbody>
        {PRODUCTS.map((p) => (
          <tr key={p.name}>
            <td>{p.name}</td>
            <td>{p.price}</td>
            <td>{p.stock}</td>
          </tr>
        ))}
      </Table.Tbody>
    </Table>
  ),
};

export default meta;
