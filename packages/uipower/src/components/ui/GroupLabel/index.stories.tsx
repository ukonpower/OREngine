import { GroupLabel } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/GroupLabel',
	component: GroupLabel,
	decorators: [ ( Story ) => <div style={{ width: '260px', padding: '10px' }}><Story /></div> ],
} satisfies Meta<typeof GroupLabel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: { label: 'Lighting' },
};

export const WithEnd: Story = {
	args: { label: 'Lighting', end: '0.99 ms' },
};
