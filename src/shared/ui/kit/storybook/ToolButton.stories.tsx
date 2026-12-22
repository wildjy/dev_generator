import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Row } from '@/shared/ui/storybook/story';
import { IconLabel } from '../../sharedUI/Icon/Icon';
import { ToolButton } from '../buttons';

/** 보조 버튼 (sharedUI Button · size auto). 화면 이동만 하는 버튼은 ToolLink 를 쓴다 */
const meta = {
  title: 'kit/버튼/ToolButton',
  component: ToolButton,
  args: { children: '불러오기', onClick: fn() },
  argTypes: { mode: opts('quarter', 'primary', 'tertiary', 'text'), scale: opts('auto', 'lg') },
} satisfies Meta<typeof ToolButton>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export const Modes: Story = {
  name: '모양 (mode)',
  render: (args) => (
    <Row>
      {(['quarter', 'primary', 'tertiary', 'text'] as const).map((mode) => (
        <ToolButton key={mode} {...args} mode={mode}>
          {mode}
        </ToolButton>
      ))}
    </Row>
  ),
};

/** lg = 화면 아래 고정 실행 줄용 — 모바일에서 40px */
export const Scale: Story = {
  name: '크기 (scale)',
  render: (args) => (
    <Row>
      <ToolButton {...args} scale="auto">auto</ToolButton>
      <ToolButton {...args} scale="lg">lg</ToolButton>
    </Row>
  ),
};

export const WithIcon: Story = { name: '아이콘과 함께', args: { children: <IconLabel icon="arrow" size="sm">다음</IconLabel> } };

export const Disabled: Story = { name: '사용 안 함', args: { disabled: true } };

export default meta;
