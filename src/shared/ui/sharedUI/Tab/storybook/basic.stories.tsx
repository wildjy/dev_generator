import type { Meta, StoryObj } from '@storybook/react-vite';
import Tab from '../basic';

/** 가장 단순한 탭 예제 — 내용이 "00" · "11" 로 고정돼 있어 실제 화면에는 Tab 을 쓴다 */
const meta = {
  title: 'sharedUI/Tab/basic',
  component: Tab,
  args: { TabProps: [{ label: '첫째', value: '0' }, { label: '둘째', value: '1' }], content: null },
  argTypes: { content: { control: false } },
} satisfies Meta<typeof Tab>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

export default meta;
