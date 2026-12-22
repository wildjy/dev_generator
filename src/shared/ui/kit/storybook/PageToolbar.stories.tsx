import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, framed } from '@/shared/ui/storybook/story';
import { SelectBox } from '../SelectBox';
import { ToolButton } from '../buttons';
import { PageToolbar } from '../layout';

const buttons = (
  <>
    <ToolButton>프리셋</ToolButton>
    <ToolButton>내보내기</ToolButton>
    <ToolButton>초기화</ToolButton>
  </>
);

/** 페이지 툴바 — 스크롤해도 앱 헤더 바로 아래(--app-header-h)에 붙어 있다. 스토리에는 헤더가 없어 0 으로 둔다 */
const meta = {
  title: 'kit/레이아웃/PageToolbar',
  component: PageToolbar,
  args: { children: buttons },
  argTypes: { children: { control: false }, lead: { control: false } },
  parameters: { layout: 'fullscreen', ...framed(280) },
  decorators: [
    (Story) => (
      <div style={{ '--app-header-h': '0px' } as React.CSSProperties}>
        <Story />
        <Box style={{ height: '200vh', margin: 16 }}>스크롤해도 툴바가 위에 남습니다.</Box>
      </div>
    ),
  ],
} satisfies Meta<typeof PageToolbar>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

const lead = <SelectBox name="sample" value="list" onChange={() => {}} options={[{ value: 'list', label: '상품 목록 조회' }]} />;
export const Lead: Story = { name: '늘 보이는 앞부분 (lead)', args: { lead } };
/** 모바일은 나머지 버튼을 "도구 ▾" 로 접는다 */
export const LeadMobile: Story = { name: 'lead · 모바일', args: { lead }, globals: { viewport: { value: 'mobile' } } };

export default meta;
