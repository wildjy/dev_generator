import type { Meta, StoryObj } from '@storybook/react-vite';
import { StructurePicker } from '../StructurePicker';

/** 폴더 구조 고르기 칩. 고른 값은 브라우저 저장소의 프레임 공통 설정에 저장된다 (이 스토리끼리도 같은 값을 쓴다) */
const meta = {
  title: '공통/StructurePicker',
  component: StructurePicker,
  args: { compact: false },
} satisfies Meta<typeof StructurePicker>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본 (설명 두 줄)' };

/** 출력 패널 "생성 파일" 머리에 쓰는 모양 (StructurePickerCompact) */
export const Compact: Story = { name: '좁은 자리용', args: { compact: true } };

export default meta;
