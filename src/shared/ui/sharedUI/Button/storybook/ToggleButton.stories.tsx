import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Stateful } from '@/shared/ui/storybook/story';
import { ToggleButton } from '../ToggleButton';

/** 펼침 화살표 버튼 — active 면 화살표가 돌아간다 */
const meta = {
  title: 'sharedUI/Button/ToggleButton',
  component: ToggleButton,
  args: { active: false, onClick: fn() },
  render: (args) => (
    <Stateful init={!!args.active}>
      {(active, set) => (
        <ToggleButton
          {...args}
          active={active}
          onClick={() => {
            set(!active);
            args.onClick?.();
          }}
        />
      )}
    </Stateful>
  ),
} satisfies Meta<typeof ToggleButton>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Active: Story = { name: '열린 상태', args: { active: true } };

export default meta;
