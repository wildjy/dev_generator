import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts, Row } from '@/shared/ui/storybook/story';
import { NoData } from '../NoData';

const ICONS = ['default', 'info', 'lock', 'loading', 'delay'] as const;

/** 내용 없음 · 불러오는 중 안내 */
const meta = {
  title: 'sharedUI/NoData/NoData',
  component: NoData,
  args: { icon: 'info', message: '검색 결과가 없습니다.' },
  argTypes: { icon: opts(...ICONS), message: { control: 'text' }, children: { control: false } },
} satisfies Meta<typeof NoData>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
/** default 는 아이콘 없이 글만 */
export const Icons: Story = {
  name: '아이콘 (icon)',
  render: () => (
    <Row style={{ gap: 32 }}>
      {ICONS.map((icon) => (
        <NoData key={icon} icon={icon} message={icon} addClass="w-32" />
      ))}
    </Row>
  ),
};

export default meta;
