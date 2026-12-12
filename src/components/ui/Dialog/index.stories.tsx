import { ProgressBar } from '../ProgressBar';

import { Dialog } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Dialog',
	component: Dialog,
	// 窓は画面の中央に fixed で出るので、撮る範囲の高さを与える
	decorators: [ ( Story ) => <div style={{ height: '260px' }}><Story /></div> ],
} satisfies Meta<typeof Dialog>;

export default meta;

type Story = StoryObj<typeof meta>;

const noop = () => {};

// 取り消せない操作の前の確認。確定のボタンだけ赤で塗る
export const Confirm: Story = {
	args: {
		title: 'Delete "noise.png"',
		children: 'This file will be removed from the project.',
		detail: <>
			<div>3 materials use this file.</div>
			<div>This cannot be undone.</div>
		</>,
		actions: [
			{ label: 'Cancel', onClick: noop },
			{ label: 'Delete', variant: 'dangerSolid', onClick: noop },
		],
		width: 320,
		onClose: noop,
	},
};

// 処理中。題の右に進み具合を添え、背面を押しても閉じない
export const Progress: Story = {
	args: {
		title: 'Exporting',
		status: '72 / 186',
		children: <ProgressBar value={72 / 186} />,
		actions: [ { label: 'Cancel', onClick: noop } ],
		width: 320,
	},
};

export const Done: Story = {
	args: {
		title: 'Export finished',
		actions: [ { label: 'Close', variant: 'primary', onClick: noop } ],
		width: 320,
		onClose: noop,
	},
};

// 失敗は題を赤くし、やり直す操作を主のボタンにする
export const Failed: Story = {
	args: {
		title: 'Export failed',
		tone: 'danger',
		children: 'The disk is full.',
		actions: [
			{ label: 'Close', onClick: noop },
			{ label: 'Retry', variant: 'primary', onClick: noop },
		],
		width: 320,
		onClose: noop,
	},
};
