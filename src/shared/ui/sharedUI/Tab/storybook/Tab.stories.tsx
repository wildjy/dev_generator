import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import Tab from '../Tab';

const TABS = ['상품 정보', '후기', '문의'];

/** 탭 — List 안의 Button 과 ContentView 안의 Contents 가 순서대로 짝이 된다 */
const meta = {
  title: 'sharedUI/Tab/Tab',
  component: Tab,
  args: { initTab: 0, modeType: 'type1', sizeType: 'default', slider: false },
  argTypes: { modeType: opts('type1', 'type2', 'type3', 'type4', 'type5'), sizeType: opts('default', 'report'), children: { control: false } },
  render: (args) => (
    <Tab {...args}>
      <Tab.List>
        {TABS.map((t) => (
          <Tab.Button key={t}>{t}</Tab.Button>
        ))}
      </Tab.List>
      <Tab.ContentView>
        {TABS.map((t) => (
          <Tab.Contents key={t}>
            <p style={{ padding: 16 }}>{t} 내용</p>
          </Tab.Contents>
        ))}
      </Tab.ContentView>
    </Tab>
  ),
} satisfies Meta<typeof Tab>;
type Story = StoryObj<typeof meta>;

export const Type1: Story = { name: '떨어진 버튼 (type1)' };
export const Type2: Story = { name: '작은 전환 (type2)', args: { modeType: 'type2' } };
export const Type3: Story = { name: '채운 버튼 (type3)', args: { modeType: 'type3' } };
export const Type4: Story = { name: '밑줄 (type4)', args: { modeType: 'type4' } };
export const Type5: Story = { name: '붙은 버튼 (type5)', args: { modeType: 'type5' } };
export const Slider: Story = { name: '좌우 넘기기 (slider)', args: { modeType: 'type4', slider: true }, globals: { viewport: { value: 'mobile' } } };
/** link 면 내용을 바꾸지 않고 주소로 이동한다 */
export const Links: Story = {
  name: '링크 탭',
  render: (args) => (
    <Tab {...args}>
      <Tab.List>
        {TABS.map((t) => (
          <Tab.Button key={t} link href="#/">{t}</Tab.Button>
        ))}
      </Tab.List>
    </Tab>
  ),
};

export default meta;
