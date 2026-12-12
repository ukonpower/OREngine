import { ProgressBar } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/ProgressBar',
	component: ProgressBar,
	decorators: [ ( Story ) => <div style={{ width: '240px', padding: '10px', backgroundColor: 'var(--or-surface-panel)' }}><Story /></div> ],
} satisfies Meta<typeof ProgressBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: { value: 0.4 },
};

export const Empty: Story = {
	args: { value: 0 },
};

export const Full: Story = {
	args: { value: 1 },
};

// value を省くと、どこまで進んだか分からない処理として帯が流れる
export const Indeterminate: Story = {};
