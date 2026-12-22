import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts, Row } from '@/shared/ui/storybook/story';
import { ButtonLink } from '../Link';

const MODES = ['primary', 'secondary', 'tertiary', 'quarter', 'text'] as const;
const SIZES = ['auto', 'xs', 'sm', 'md', 'lg'] as const;

/** 버튼 모양의 링크. tag="a" 면 그대로 a 태그로 그린다 */
const meta = {
  title: 'sharedUI/Button/ButtonLink',
  component: ButtonLink,
  args: { children: '확인', size: 'md', mode: 'primary', href: '#/' },
  argTypes: { mode: opts(...MODES), size: opts(...SIZES), round: opts('rec', 'sm', 'full'), startIcon: { control: false }, endIcon: { control: false } },
} satisfies Meta<typeof ButtonLink>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Modes: Story = {
  name: '모양 (mode)',
  render: (args) => (
    <Row>
      {MODES.map((mode) => (
        <ButtonLink key={mode} {...args} mode={mode}>{mode}</ButtonLink>
      ))}
    </Row>
  ),
};
export const Sizes: Story = {
  name: '크기 (size)',
  render: (args) => (
    <Row>
      {SIZES.map((size) => (
        <ButtonLink key={size} {...args} size={size}>{size}</ButtonLink>
      ))}
    </Row>
  ),
};
export const Rounds: Story = {
  name: '모서리 (round)',
  render: (args) => (
    <Row>
      {(['rec', 'sm', 'full'] as const).map((round) => (
        <ButtonLink key={round} {...args} round={round}>{round}</ButtonLink>
      ))}
    </Row>
  ),
};
/** [public/icons 의 파일 이름, 클래스] */
export const WithIcon: Story = { name: '아이콘과 함께', args: { mode: 'tertiary', endIcon: ['icon_plus.svg', 'w-4'] } };
export const Disabled: Story = { name: '사용 안 함', args: { disabled: true } };

export default meta;
