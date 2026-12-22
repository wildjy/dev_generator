import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts, Row } from '@/shared/ui/storybook/story';
import { Icon, ICON_NAMES } from '../Icon';

/** 공통 아이콘 — 글자색을 따른다. 새 아이콘은 Icon.tsx 의 ICON 에 더한다 */
const meta = {
  title: 'sharedUI/Icon/Icon',
  component: Icon,
  args: { name: 'arrow' },
  argTypes: { name: opts(...ICON_NAMES), size: opts('xs', 'sm', 'md', 'lg') },
} satisfies Meta<typeof Icon>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export const All: Story = {
  name: '아이콘 목록',
  render: ({ size }) => (
    <Row style={{ gap: 24 }}>
      {ICON_NAMES.map((name) => (
        <div key={name} style={{ display: 'grid', justifyItems: 'center', gap: 8, width: 64 }}>
          <Icon name={name} size={size ?? 'lg'} />
          <code>{name}</code>
        </div>
      ))}
    </Row>
  ),
};

export const Sizes: Story = {
  name: '크기',
  render: ({ name }) => (
    <Row>
      {(['xs', 'sm', 'md', 'lg'] as const).map((size) => (
        <Icon key={size} name={name} size={size} />
      ))}
    </Row>
  ),
};

export const Color: Story = {
  name: '글자색 따르기',
  render: ({ name }) => (
    <Row>
      <span className="text-blue-800"><Icon name={name} /></span>
      <span className="text-red-700"><Icon name={name} /></span>
    </Row>
  ),
};

export default meta;
