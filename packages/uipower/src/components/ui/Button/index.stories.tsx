import { ArrowIcon } from '../ArrowIcon';

import { Button } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Button',
	component: Button,
	// ボタンは内容幅なので、パネル内に置いたときの周りの余白が分かる枠を与える
	decorators: [ ( Story ) => <div style={{ width: '200px', padding: '10px' }}><Story /></div> ],
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: { children: 'Save' },
};

export const LongLabel: Story = {
	args: { children: 'Save the current scene to scene.json' },
};

export const Submit: Story = {
	args: { children: 'Submit', type: 'submit' },
};

// 全幅にしたいときは親を grid / flex にして伸ばす
export const FullWidth: Story = {
	args: { children: 'Save' },
	decorators: [ ( Story ) => <div style={{ display: 'grid' }}><Story /></div> ],
};

// 決める操作（モーダルの OK など）
export const Primary: Story = {
	args: { children: 'Save', variant: 'primary' },
};

// 消すなど取り消しにくい操作
export const Danger: Story = {
	args: { children: 'Delete', variant: 'danger' },
};

// 確認の窓の中で、取り消しにくい操作を確定する
export const DangerSolid: Story = {
	args: { children: 'Delete', variant: 'dangerSolid' },
};

// 無効のときは種類によらず同じ見た目になる
export const PrimaryDisabled: Story = {
	args: { children: 'Save', variant: 'primary', disabled: true },
};

// トグルや選択肢で選ばれている状態
export const Active: Story = {
	args: { children: 'Order', active: true },
};

// アイコンだけの正方形ボタン
export const Square: Story = {
	args: { children: <ArrowIcon direction="left" />, square: true, title: 'Previous' },
};
