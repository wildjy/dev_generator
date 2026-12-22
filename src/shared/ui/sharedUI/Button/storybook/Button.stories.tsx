import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Row } from '@/shared/ui/storybook/story';
import { Button } from '../Button';

const MODES = ['primary', 'secondary', 'tertiary', 'quarter', 'text'] as const;
const SIZES = ['auto', 'xs', 'sm', 'md', 'lg'] as const;

/** 기본 버튼. disabled 는 모양만 바꾼다 — 눌러도 onClick 은 불리므로 쓰는 쪽에서 막는다 */
const meta = {
  title: 'sharedUI/Button/Button',
  component: Button,
  args: { children: '확인', size: 'md', mode: 'primary', onClick: fn() },
  argTypes: { mode: opts(...MODES), size: opts(...SIZES), round: opts('rec', 'sm', 'full'), startIcon: { control: false }, endIcon: { control: false } },
} satisfies Meta<typeof Button>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Modes: Story = {
  name: '모양 (mode)',
  render: (args) => (
    <Row>
      {MODES.map((mode) => (
        <Button key={mode} {...args} mode={mode}>{mode}</Button>
      ))}
    </Row>
  ),
};
export const Sizes: Story = {
  name: '크기 (size)',
  render: (args) => (
    <Row>
      {SIZES.map((size) => (
        <Button key={size} {...args} size={size}>{size}</Button>
      ))}
    </Row>
  ),
};
export const Rounds: Story = {
  name: '모서리 (round)',
  render: (args) => (
    <Row>
      {(['rec', 'sm', 'full'] as const).map((round) => (
        <Button key={round} {...args} round={round}>{round}</Button>
      ))}
    </Row>
  ),
};
/** [public/icons 의 파일 이름, 클래스] */
export const WithIcon: Story = { name: '아이콘과 함께', args: { mode: 'tertiary', endIcon: ['icon_plus.svg', 'w-4'] } };
export const Disabled: Story = { name: '사용 안 함', args: { disabled: true } };

export default meta;
