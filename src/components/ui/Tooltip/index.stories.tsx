import { Button } from '../Button';
import { InfoIcon } from '../InfoIcon';

import { Tooltip } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Tooltip',
	component: Tooltip,
	// 説明は対象の下に浮くので、その分の余白を与える
	decorators: [ ( Story ) => <div style={{ padding: '10px 10px 60px', color: 'var(--or-fg-subtle)' }}><Story /></div> ],
} satisfies Meta<typeof Tooltip>;

export default meta;

type Story = StoryObj<typeof meta>;

// ポインタを重ねるか、キーボードでフォーカスすると説明が出る
export const Default: Story = {
	args: {
		content: 'Saves the current scene.',
		children: <Button>Save</Button>,
	},
};

// 補足の印に付ける
export const WithInfoIcon: Story = {
	args: {
		content: 'Applies to every item in the list, including the hidden ones.',
		children: <InfoIcon />,
	},
};
