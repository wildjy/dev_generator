import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { opts, Stateful } from '@/shared/ui/storybook/story';
import { CascadeDropDown, type CascadeDropDownValues } from '../CascadeDropDown';

const TREE: Record<string, Record<string, string[]>> = {
  전자제품: { 입력기기: ['키보드', '마우스'], 화면: ['모니터'] },
  가구: { 의자: ['사무용 의자', '식탁 의자'], 책상: ['높이 조절 책상'] },
};
const toOptions = (names: string[] = []) => names.map((n) => ({ value: n, label: n }));

/** 위 단계 선택에 따라 아래 단계 항목이 바뀌는 드롭다운. 위를 바꾸면 아래 값은 비워진다 */
const meta = {
  title: 'sharedUI/DropDown/CascadeDropDown',
  component: CascadeDropDown,
  args: { levels: [], values: [null, null, null], onChange: fn(), direction: 'row', disabled: { active: true } },
  argTypes: { direction: opts('row', 'column'), size: opts('sm', 'md', 'lg'), type: opts('base', 'shadow', 'ghost', 'ghostShadow', 'check'), levels: { control: false }, values: { control: false } },
  decorators: [
    (Story) => (
      <div style={{ minHeight: 280 }}>
        <Story />
      </div>
    ),
  ],
  render: (args) => (
    <Stateful<CascadeDropDownValues> init={args.values}>
      {(values, set) => {
        const [a, b] = values;
        return (
          <CascadeDropDown
            {...args}
            values={values}
            levels={[
              { title: '대분류', label: '대분류 선택', options: toOptions(Object.keys(TREE)) },
              { title: '중분류', label: '중분류 선택', options: toOptions(a ? Object.keys(TREE[a]) : []) },
              { title: '상품', label: '상품 선택', options: toOptions(a && b ? TREE[a][b] : []) },
            ]}
            onChange={(next, change) => {
              set(next);
              args.onChange(next, change);
            }}
          />
        );
      }}
    </Stateful>
  ),
} satisfies Meta<typeof CascadeDropDown>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '가로' };
export const Column: Story = { name: '세로', args: { direction: 'column' } };
export const Selected: Story = { name: '고른 상태', args: { values: ['전자제품', '입력기기', '키보드'] } };
export const Disabled: Story = { name: '모두 잠금', args: { disabled: { disabled: true } } };

export default meta;
