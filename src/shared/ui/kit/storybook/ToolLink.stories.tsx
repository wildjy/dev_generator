import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { IconLabel } from '../../sharedUI/Icon/Icon';
import { ToolLink } from '../buttons';

/** 보조 버튼 모양의 화면 이동 링크 (`<a>`). 이동만 하는 버튼은 이것으로 만든다 */
const meta = {
  title: 'kit/버튼/ToolLink',
  component: ToolLink,
  args: { href: '#/', children: '설명서' },
  argTypes: { mode: opts('quarter', 'primary', 'tertiary', 'text') },
} satisfies Meta<typeof ToolLink>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export const WithIcon: Story = { name: '진행 아이콘', args: { children: <IconLabel icon="arrow" size="sm">실행 테스트</IconLabel> } };

export const NewTab: Story = { name: '새 탭으로 열기', args: { blank: true, href: 'https://example.com', children: '새 탭' } };

export default meta;
