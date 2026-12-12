import { ListItem } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/ListItem',
	component: ListItem,
	// 行は親の幅いっぱいに広がるので、一覧に置いたときの幅を与える
	decorators: [ ( Story ) => <div style={{ width: '220px', padding: '10px' }}><Story /></div> ],
} satisfies Meta<typeof ListItem>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: { children: 'OREngineCube' },
};

export const Selected: Story = {
	args: { selected: true, children: 'OREngineCube' },
};

// 中身の並べ方は利用側が決める。ここでは名前を伸ばして右端にバッジを置く
export const WithBadge: Story = {
	args: {
		selected: true,
		children: <>
			<span style={{ flex: 1, minWidth: 0 }}>main</span>
			<span style={{ color: 'var(--or-fg-subtle)', fontSize: 'var(--or-font-xs)' }}>opened</span>
		</>,
	},
};

// 2行目。行の高さは中身なりになる
export const Description: Story = {
	args: { children: 'scene_01.png', description: 'assets/textures/scene_01.png' },
};

// 右端の欄は縮めず、はみ出す名前のほうを省略記号で切る
export const End: Story = {
	args: {
		children: 'OREngineCubeWithAVeryLongName',
		end: <span style={{ color: 'var(--or-fg-subtle)', fontSize: 'var(--or-font-xs)' }}>12</span>,
	},
};

// つまみは押したことを知らせるだけで、並べ替えは使う側が持つ
export const DragHandle: Story = {
	render: () => <>
		<ListItem onDragHandlePointerDown={() => {}}>main</ListItem>
		<ListItem onDragHandlePointerDown={() => {}} selected>intro</ListItem>
		<ListItem onDragHandlePointerDown={() => {}} description="00:12 - 00:30">title</ListItem>
	</>,
};

export const List: Story = {
	render: () => <>
		<ListItem>main</ListItem>
		<ListItem selected>intro</ListItem>
		<ListItem>title</ListItem>
	</>,
};
