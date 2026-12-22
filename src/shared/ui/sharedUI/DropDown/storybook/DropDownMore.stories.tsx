import type { Meta, StoryObj } from '@storybook/react-vite';
import { DropDownMore } from '../DropDownMore';

/** 더보기(⋮) 버튼 — 누르면 children 을 띄운다. 바깥을 누르면 닫힌다 */
const meta = {
  title: 'sharedUI/DropDown/DropDownMore',
  component: DropDownMore,
  args: {
    children: (
      <ul style={{ padding: 8 }}>
        {['수정', '복사', '삭제'].map((t) => (
          <li key={t}>
            <button type="button" style={{ padding: '8px 16px' }}>{t}</button>
          </li>
        ))}
      </ul>
    ),
  },
  argTypes: { children: { control: false } },
  decorators: [
    (Story) => (
      <div style={{ minHeight: 180 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DropDownMore>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
