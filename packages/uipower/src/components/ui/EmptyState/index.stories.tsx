import { Button } from '../Button';

import { EmptyState } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/EmptyState',
	component: EmptyState,
	// 親の幅と高さいっぱいの中央に置かれるので、欄の大きさの枠を与える
	decorators: [ ( Story ) => <div style={{ width: '360px', height: '180px', padding: '10px', backgroundColor: 'var(--or-surface-panel)' }}><Story /></div> ],
} satisfies Meta<typeof EmptyState>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: { title: 'No assets yet' },
};

// 一覧が空のときは、その場所で次の操作を始められるようにする
export const WithAction: Story = {
	args: {
		title: 'No assets yet',
		description: 'Import images to start.',
		action: <Button>Import</Button>,
		frame: true,
	},
};

// 読み込めなかったときは、その欄の中に出す
export const Danger: Story = {
	args: {
		title: 'Failed to load assets',
		description: 'The server did not respond.',
		action: <Button>Reload</Button>,
		tone: 'danger',
	},
};
