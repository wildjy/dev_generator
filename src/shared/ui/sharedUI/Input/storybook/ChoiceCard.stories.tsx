import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Row, Stateful } from '@/shared/ui/storybook/story';
import { ChoiceCard } from '../ChoiceCard';

/** 카드형 단일 선택 항목 — 부모에 role="radiogroup" 을 둔다 */
const meta = {
  title: 'sharedUI/Input/ChoiceCard',
  component: ChoiceCard,
  args: { on: false, title: '배열', hint: '기본', onClick: fn() },
  argTypes: { size: opts('md', 'lg'), title: { control: 'text' }, hint: { control: 'text' } },
  decorators: [
    (Story) => (
      <div role="radiogroup" aria-label="예시">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ChoiceCard>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Selected: Story = { name: '고른 상태', args: { on: true } };
export const Large: Story = { name: '이름 강조 (lg) + 아래 내용', args: { size: 'lg', on: true, children: <p>카드 아래에 미리 보기 등을 넣는다</p> } };

export const Group: Story = {
  name: '묶음에서 골라 보기',
  render: () => (
    <Stateful init="a">
      {(value, set) => (
        <Row>
          <ChoiceCard on={value === 'a'} title="배열" hint="기본" onClick={() => set('a')} />
          <ChoiceCard on={value === 'b'} title="객체" onClick={() => set('b')} />
          <ChoiceCard on={value === 'c'} title="문자열" onClick={() => set('c')} />
        </Row>
      )}
    </Stateful>
  ),
};

export default meta;
