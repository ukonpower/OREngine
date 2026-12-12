import { CameraIcon } from '../CameraIcon';
import { FolderIcon } from '../FolderIcon';
import { LightIcon } from '../LightIcon';

import { Menu } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Menu',
	component: Menu,
} satisfies Meta<typeof Menu>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: {
		title: 'OREngineCube',
		items: [
			{ label: 'Add Entity' },
			{ label: 'Delete Entity' },
		],
	},
};

// 枝は右端に印が付く。サブメニューは hover で開く
export const Branches: Story = {
	args: {
		items: [
			{ label: 'General', children: [ { label: 'Hierarchy' }, { label: 'Property' } ] },
			{ label: 'Rendering', children: [ { label: 'Timer' }, { label: 'Textures' } ] },
			{ label: 'Timeline' },
		],
	},
};

// 検索欄に入力すると、階層を無視して名前が一致する葉だけをグループ名つきで並べる。Enter で先頭を確定する
export const Search: Story = {
	args: {
		title: 'Add Entity',
		items: [
			{ label: 'Empty' },
			{ label: 'Built-in', children: [ { label: 'Light' }, { label: 'Camera' } ] },
			{ label: 'Camera', children: [ { label: 'LookAt' }, { label: 'OrbitControls' } ] },
			{ label: 'Samples', children: [ { label: 'Lines', children: [ { label: 'SpiralLine' } ] } ] },
		],
	},
	play: async ( { canvas, userEvent } ) => {

		await userEvent.type( canvas.getByPlaceholderText( 'Search' ), 'li' );

	},
};

// searchable を false にすると検索欄を出さない
export const WithoutSearch: Story = {
	args: {
		title: 'Insert',
		searchable: false,
		items: [
			{ label: 'Blank' },
			{ label: 'From File' },
			{ label: 'From Clipboard' },
		],
	},
};

// 項目ごとに icon を渡すとラベルの左に出る。検索の結果にも引き継がれる
export const WithIcons: Story = {
	args: {
		title: 'Add Entity',
		items: [
			{ label: 'Camera', icon: <CameraIcon /> },
			{ label: 'Light', icon: <LightIcon /> },
			{ label: 'Group', icon: <FolderIcon />, children: [ { label: 'Empty Group' } ] },
		],
	},
};

// separator で項目の間に線を引く。先頭・末尾の線は描かず、続けて並んだ線は 1 本にする
export const Separator: Story = {
	args: {
		title: 'Entity',
		items: [
			{ separator: true },
			{ label: 'Copy' },
			{ label: 'Paste' },
			{ separator: true },
			{ separator: true },
			{ label: 'Rename' },
			{ label: 'Delete' },
			{ separator: true },
		],
	},
};

// disabled の項目は押せない見た目になり、ホバーの地も出ない。検索の結果でも押せないまま並ぶ
export const Disabled: Story = {
	args: {
		title: 'Edit',
		items: [
			{ label: 'Undo' },
			{ label: 'Redo', disabled: true },
			{ label: 'Paste', icon: <FolderIcon />, disabled: true },
		],
	},
};

// danger の項目は取り消しにくい操作の色になる。区切り線で分けて末尾に置く
export const Danger: Story = {
	args: {
		title: 'noise.png',
		items: [
			{ label: 'Rename' },
			{ label: 'Duplicate', shortcut: 'Shift+D' },
			{ separator: true },
			{ label: 'Delete', shortcut: 'X', danger: true },
		],
	},
};

// shortcut はラベルの右端に表示だけする
export const Shortcut: Story = {
	args: {
		title: 'Edit',
		items: [
			{ label: 'Undo', shortcut: 'Ctrl+Z' },
			{ label: 'Redo', shortcut: 'Ctrl+Shift+Z' },
			{ separator: true },
			{ label: 'Duplicate', shortcut: 'Shift+D' },
			{ label: 'Delete', shortcut: 'X', disabled: true },
		],
	},
};

// checked を指定した葉があると、箱の全項目の左端にチェックの欄を取る。アイコンはその右に置く
export const Checked: Story = {
	args: {
		title: 'View',
		items: [
			{ label: 'Grid', checked: true },
			{ label: 'Axis', checked: false },
			{ label: 'Lights', icon: <LightIcon />, checked: true },
			{ label: 'Cameras', icon: <CameraIcon />, checked: false, disabled: true },
			{ separator: true },
			{ label: 'Overlays', children: [ { label: 'Wireframe', checked: false }, { label: 'Bounds', checked: true } ] },
		],
	},
};
