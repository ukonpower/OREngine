import { useState } from 'react';

import { createPane, createSplit } from '../../../lib/layoutTree';
import { CameraIcon } from '../CameraIcon';
import { CursorIcon } from '../CursorIcon';
import { EyeIcon } from '../EyeIcon';
import { LightIcon } from '../LightIcon';
import { PanelLayout } from '../PanelLayout';
import { PlusIcon } from '../PlusIcon';
import { ToolButton } from '../ToolButton';
import { ToolGroup } from '../ToolGroup';
import { ToolSeparator } from '../ToolSeparator';

import { Toolbar } from '.';

import type { LayoutNode } from '../../../lib/layoutTree';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Toolbar',
	component: Toolbar,
} satisfies Meta<typeof Toolbar>;

export default meta;

type Story = StoryObj<typeof meta>;

// ビューポートに置く道具の列。選んだ道具を持つのは親なので state で持つ
const ViewportTools = () => {

	const [ tool, setTool ] = useState<"select" | "draw">( "select" );

	return <Toolbar>
		<ToolGroup
			options={[
				{ value: "select", icon: <CursorIcon />, title: "Select" },
				{ value: "draw", icon: <PlusIcon />, title: "Draw" },
			]}
			value={tool}
			onChange={setTool}
		/>
		<ToolSeparator />
		<ToolButton icon={<EyeIcon />} title="Visibility" onClick={() => {}} />
		<ToolButton icon={<LightIcon />} title="Light" disabled onClick={() => {}} />
		<ToolButton icon={<CameraIcon />} label="Camera" onClick={() => {}} />
	</Toolbar>;

};

// タブの列の地（--or-surface-raised）と高さの枠に置き、右端へ寄せる
export const Default: Story = {
	render: () => <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', width: '280px', height: 'var(--or-tab-height)', padding: '0 var(--or-space)', margin: '10px', backgroundColor: 'var(--or-surface-raised)' }}>
		<ViewportTools />
	</div>,
};

const body = ( label: string ) => <div style={{ padding: '10px', color: '#777' }}>{label} の中身</div>;

const panels = [
	{ id: 'scene', title: 'Scene', content: body( 'Scene' ), header: <ViewportTools /> },
	{ id: 'hierarchy', title: 'Hierarchy', content: body( 'Hierarchy' ) },
	{ id: 'property', title: 'Property', content: body( 'Property' ) },
];

const initialLayout = (): LayoutNode => createSplit( 'horizontal', [
	{ ratio: 0.6, node: createPane( [ 'scene', 'hierarchy' ] ) },
	{ ratio: 0.4, node: createPane( [ 'property' ] ) },
] );

const PlaygroundInPanelLayout = () => {

	const [ layout, setLayout ] = useState( initialLayout );

	return <PanelLayout layout={layout} onLayoutChange={setLayout} panels={panels} />;

};

// PanelLayout の panels[].header に置き、前に出ているパネルのタブの列の右端に出す。
// pane の幅を狭めると、Toolbar は縮まずタブの列ごと横にスクロールする
export const InPanelLayout: Story = {
	decorators: [ ( Story ) => <div style={{ width: '560px', height: '320px' }}><Story /></div> ],
	render: () => <PlaygroundInPanelLayout />,
};
