import { ArrowIcon, CheckIcon, CrossIcon, CursorIcon, EyeIcon, LinkIcon, PauseIcon, PlayIcon, PlusIcon } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Icons',
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

// CrossIcon / CheckIcon は親の大きさいっぱいに描かれるので、一覧では枠側で寸法を決める
const ICON_BOX = 24;

const icons: { label: string, node: React.ReactNode }[] = [
	{ label: 'ArrowIcon', node: <ArrowIcon /> },
	{ label: 'ArrowIcon（open）', node: <ArrowIcon open={true} /> },
	{ label: 'ArrowIcon（left）', node: <ArrowIcon direction="left" /> },
	{ label: 'ArrowIcon（up）', node: <ArrowIcon direction="up" /> },
	{ label: 'ArrowIcon（down）', node: <ArrowIcon direction="down" /> },
	{ label: 'CheckIcon', node: <CheckIcon /> },
	{ label: 'CrossIcon', node: <CrossIcon /> },
	{ label: 'CursorIcon', node: <CursorIcon /> },
	{ label: 'CursorIcon（selectable false）', node: <CursorIcon selectable={false} /> },
	{ label: 'EyeIcon', node: <EyeIcon /> },
	{ label: 'EyeIcon（visible false）', node: <EyeIcon visible={false} /> },
	{ label: 'LinkIcon', node: <LinkIcon /> },
	{ label: 'PauseIcon', node: <PauseIcon /> },
	{ label: 'PlayIcon', node: <PlayIcon /> },
	{ label: 'PlusIcon', node: <PlusIcon /> },
];

export const AllIcons: Story = {
	render: () => (
		<div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '12px', padding: '16px', color: '#ccc' }}>
			{icons.map( ( { label, node } ) => (
				<div key={label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
					<div style={{ width: `${ ICON_BOX }px`, height: `${ ICON_BOX }px`, flexShrink: 0 }}>{node}</div>
					<div style={{ fontSize: '11px', color: '#777' }}>{label}</div>
				</div>
			) )}
		</div>
	),
};
