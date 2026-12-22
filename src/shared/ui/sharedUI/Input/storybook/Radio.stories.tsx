import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Row } from '@/shared/ui/storybook/story';
import { Radio } from '../Radio';

/** 라디오 버튼 — 같은 name 끼리 하나만 고른다 */
const meta = {
  title: 'sharedUI/Input/Radio',
  component: Radio,
  args: { name: 'pay', value: 'card', label: '카드', onChange: fn() },
  argTypes: { size: opts('sm', 'md', 'lg'), mode: opts('base', 'check'), icon: { control: false } },
} satisfies Meta<typeof Radio>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Group: Story = {
  name: '묶음',
  render: (args) => (
    <Row>
      <Radio {...args} name="pay-group" value="card" label="카드" defaultChecked />
      <Radio {...args} name="pay-group" value="bank" label="계좌 이체" />
      <Radio {...args} name="pay-group" value="phone" label="휴대폰" />
    </Row>
  ),
};
export const Sizes: Story = {
  name: '크기 (size)',
  render: (args) => (
    <Row>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Radio key={size} {...args} name={`size-${size}`} size={size} label={size} defaultChecked />
      ))}
    </Row>
  ),
};
export const Check: Story = { name: '체크 모양 (check)', args: { name: 'pay-check', mode: 'check', defaultChecked: true } };
export const Disabled: Story = { name: '사용 안 함', args: { name: 'pay-disabled', disabled: true, defaultChecked: true } };

export default meta;
