import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Stateful } from '@/shared/ui/storybook/story';
import { ApiSelect } from '../ApiSelect';

/** API 고르기 드롭다운 — 항목은 표시 배지 · 메서드 · 경로 */
const meta = {
  title: 'kit/선택/ApiSelect',
  component: ApiSelect<string>,
  args: {
    value: '',
    placeholder: 'API 를 고르세요',
    onChange: fn(),
    options: [
      { value: '1', method: 'GET', path: '/v1/products', marks: [{ text: '✓ 쌓임', tone: 'stacked' }] },
      { value: '2', method: 'POST', path: '/v1/products', marks: [{ text: '⚠ 필요', tone: 'required' }] },
      { value: '3', method: 'DELETE', path: '/v1/orders/{orderId}', marks: [{ text: 'deprecated', tone: 'muted' }] },
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ minHeight: 260 }}>
        <Story />
      </div>
    ),
  ],
  render: (args) => (
    <Stateful init={args.value}>
      {(value, set) => (
        <ApiSelect<string>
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
} satisfies Meta<typeof ApiSelect<string>>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Selected: Story = { name: '고른 상태', args: { value: '2' } };

export default meta;
