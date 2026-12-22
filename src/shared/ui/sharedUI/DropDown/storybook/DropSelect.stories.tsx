import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Stateful } from '@/shared/ui/storybook/story';
import { MarkBadge } from '../../Badge/MarkBadge';
import { DropSelect } from '../DropSelect';

/** 긴 항목용 드롭다운 — 항목마다 이름 + 작은 설명. 기본은 펼친 목록이 자리를 차지하고, float 이면 띄운다 */
const meta = {
  title: 'sharedUI/DropDown/DropSelect',
  component: DropSelect<string>,
  args: {
    value: 'list',
    onChange: fn(),
    options: [
      { value: 'list', label: '/v1/products', desc: '상품 목록 조회', lead: <MarkBadge tone="info">GET</MarkBadge> },
      { value: 'create', label: '/v1/products', desc: '상품 등록', lead: <MarkBadge tone="info">POST</MarkBadge> },
      { value: 'cancel', label: '/v1/orders/{orderId}/items/{itemId}/cancel', desc: '주문 항목 취소', lead: <MarkBadge tone="info">PATCH</MarkBadge> },
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ minHeight: 280 }}>
        <Story />
      </div>
    ),
  ],
  render: (args) => (
    <Stateful init={args.value}>
      {(value, set) => (
        <DropSelect<string>
          {...args}
          value={value}
          onChange={(v) => {
            set(v);
            args.onChange(v);
          }}
        />
      )}
    </Stateful>
  ),
} satisfies Meta<typeof DropSelect<string>>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Placeholder: Story = { name: '고르기 전', args: { value: '', placeholder: 'API 를 고르세요' } };
/** 툴바처럼 자리를 차지하면 안 되는 곳 */
export const Float: Story = { name: '띄우기 + 한 줄', args: { float: true, singleLine: true, value: 'cancel' } };

export default meta;
