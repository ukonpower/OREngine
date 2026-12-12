import { InfoIcon } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/InfoIcon',
	component: InfoIcon,
	// 色は親の文字色を継ぐ
	decorators: [ ( Story ) => <div style={{ padding: '10px', color: 'var(--or-fg-subtle)' }}><Story /></div> ],
} satisfies Meta<typeof InfoIcon>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Large: Story = {
	args: { size: 24 },
};
