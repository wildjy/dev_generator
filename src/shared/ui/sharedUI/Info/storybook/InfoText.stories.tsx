import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts, Stack } from '@/shared/ui/storybook/story';
import { InfoText } from '../InfoText';

const ICONS = ['bar', 'star', 'dot', 'number', 'none'] as const;

/** 안내 문구 목록 — 앞머리 기호를 고른다 */
const meta = {
  title: 'sharedUI/Info/InfoText',
  component: InfoText,
  args: { icon: 'bar', texts: [{ text: '배송은 2~3일 걸립니다.' }, { text: '주말에는 배송하지 않습니다.' }] },
  argTypes: { icon: opts(...ICONS), children: { control: false } },
} satisfies Meta<typeof InfoText>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
/** number · none 은 기호를 붙이지 않는다 */
export const Icons: Story = {
  name: '앞머리 기호 (icon)',
  render: () => (
    <Stack>
      {ICONS.map((icon) => (
        <InfoText key={icon} icon={icon} texts={[{ text: icon }]} />
      ))}
    </Stack>
  ),
};
/** isHTML 은 글을 HTML 로 그대로 넣는다 — 믿을 수 있는 글에만 쓴다 */
export const Html: Story = { name: 'HTML 글', args: { texts: [{ isHTML: true, text: '<b>굵은 글씨</b>가 들어간 안내' }] } };

export default meta;
