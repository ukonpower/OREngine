import { CameraIcon } from '../CameraIcon';
import { PlusIcon } from '../PlusIcon';

import { ToolButton } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/ToolButton',
	component: ToolButton,
	// タブの列の地（--or-surface-raised）の上に置く部品なので、その地と高さの枠を与える
	decorators: [ ( Story ) => <div style={{ display: 'flex', alignItems: 'center', height: 'var(--or-tab-height)', padding: '0 var(--or-space)', margin: '10px', backgroundColor: 'var(--or-surface-raised)' }}><Story /></div> ],
} satisfies Meta<typeof ToolButton>;

export default meta;

type Story = StoryObj<typeof meta>;

// アイコンだけの正方形
export const Default: Story = {
	args: { icon: <CameraIcon />, title: 'Camera', onClick: () => {} },
};

// アイコンの右に文字を出す
export const WithLabel: Story = {
	args: { icon: <PlusIcon />, label: 'Add', onClick: () => {} },
};

export const Disabled: Story = {
	args: { icon: <CameraIcon />, title: 'Camera', disabled: true, onClick: () => {} },
};

// 選んでいる道具の見た目（ToolGroup の中で使う）
export const Active: Story = {
	args: { icon: <CameraIcon />, title: 'Camera', active: true, onClick: () => {} },
};
