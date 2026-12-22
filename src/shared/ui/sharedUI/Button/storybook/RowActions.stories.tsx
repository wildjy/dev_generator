import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { opts, Stack } from '@/shared/ui/storybook/story';
import { IconButton } from '../IconButton';
import { RowActions } from '../RowActions';

/** 편집 행의 순서 · 삭제 버튼 묶음 (↑ ↓ ✕) */
const meta = {
  title: 'sharedUI/Button/RowActions',
  component: RowActions,
  args: { first: false, last: false, name: '상품 이름', onMove: fn(), onRemove: fn() },
  argTypes: { size: opts('sm', 'md') },
} satisfies Meta<typeof RowActions>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

/** first 면 위로, last 면 아래로 를 끈다 */
export const First: Story = { name: '첫 행', args: { first: true } };

export const RemoveOnly: Story = { name: '삭제만', args: { onMove: undefined, removeTitle: '빼기' } };

export const WithChildren: Story = { name: '앞에 버튼 더하기', args: { children: <IconButton icon="book" label="사용 가이드" /> } };

function EditableList() {
  const [rows, setRows] = useState(['상품 이름', '가격', '재고']);
  const move = (i: number, d: -1 | 1) => {
    const next = [...rows];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setRows(next);
  };
  return (
    <Stack style={{ maxWidth: 320, gap: 4 }}>
      {rows.map((name, i) => (
        <div key={name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{name}</span>
          <RowActions name={name} first={i === 0} last={i === rows.length - 1} onMove={(d) => move(i, d)} onRemove={() => setRows(rows.filter((r) => r !== name))} />
        </div>
      ))}
    </Stack>
  );
}
export const InList: Story = { name: '목록에서 써 보기', render: () => <EditableList /> };

export default meta;
