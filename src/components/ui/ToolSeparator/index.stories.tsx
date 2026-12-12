import { CameraIcon } from '../CameraIcon';
import { LightIcon } from '../LightIcon';
import { Toolbar } from '../Toolbar';
import { ToolButton } from '../ToolButton';

import { ToolSeparator } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/ToolSeparator',
	component: ToolSeparator,
	// 道具の列の中で使う部品なので、タブの列の地と高さの枠に Toolbar ごと置く
	decorators: [ ( Story ) => <div style={{ display: 'flex', alignItems: 'center', height: 'var(--or-tab-height)', padding: '0 var(--or-space)', margin: '10px', backgroundColor: 'var(--or-surface-raised)' }}><Story /></div> ],
} satisfies Meta<typeof ToolSeparator>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	render: () => <Toolbar>
		<ToolButton icon={<CameraIcon />} title="Camera" onClick={() => {}} />
		<ToolSeparator />
		<ToolButton icon={<LightIcon />} title="Light" onClick={() => {}} />
	</Toolbar>,
};
