import { useState } from 'react';

import { createPane, createSplit } from '../../../lib/layoutTree';

import { PanelLayout } from '.';

import type { LayoutNode } from '../../../lib/layoutTree';
import type { Meta, StoryObj } from '@storybook/react-vite';

// PanelLayout は layout / onLayoutChange が必須で args では組めないので、component を渡さず render で state ごと立てる
const meta = {
	title: 'ui/PanelLayout',
	// 分割の比率は親の大きさに対して決まるので枠を与える
	decorators: [ ( Story ) => <div style={{ width: '560px', height: '320px' }}><Story /></div> ],
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const body = ( label: string ) => <div style={{ padding: '10px', color: '#777' }}>{label} の中身</div>;

const panels = [
	{ id: 'hierarchy', title: 'Hierarchy', content: body( 'Hierarchy' ) },
	{ id: 'scene', title: 'Scene', content: body( 'Scene' ) },
	{ id: 'property', title: 'Property', content: body( 'Property' ) },
	{ id: 'textures', title: 'Textures', content: body( 'Textures' ) },
	{ id: 'timeline', title: 'Timeline', content: body( 'Timeline' ) },
];

const initialLayout = (): LayoutNode => createSplit( 'vertical', [
	{ ratio: 0.7, node: createSplit( 'horizontal', [
		{ ratio: 0.5, node: createPane( [ 'hierarchy', 'scene' ] ) },
		{ ratio: 0.5, node: createPane( [ 'property', 'textures' ] ) },
	] ) },
	{ ratio: 0.3, node: createPane( [ 'timeline' ] ) },
] );

const Playground = () => {

	const [ layout, setLayout ] = useState( initialLayout );

	return <PanelLayout layout={layout} onLayoutChange={setLayout} panels={panels} />;

};

// タブをマウスでドラッグして、ヘッダー内の並べ替え・別の pane への移動・コンテンツの端に落としての分割を試せる
export const Default: Story = {
	render: () => <Playground />,
};

const panelsWithHeader = [
	{ id: 'hierarchy', title: 'Hierarchy', content: body( 'Hierarchy' ), header: <span style={{ color: '#777' }}>12 件</span> },
	{ id: 'scene', title: 'Scene', content: body( 'Scene' ) },
	{ id: 'property', title: 'Property', content: body( 'Property' ), header: <span style={{ color: '#777' }}>Mesh</span> },
	{ id: 'textures', title: 'Textures', content: body( 'Textures' ) },
	{ id: 'timeline', title: 'Timeline', content: body( 'Timeline' ) },
];

const PlaygroundWithHeader = () => {

	const [ layout, setLayout ] = useState( initialLayout );

	return <PanelLayout
		layout={layout}
		onLayoutChange={setLayout}
		panels={panelsWithHeader}
		onTabContextMenu={( _paneId, _tabId, event ) => event.preventDefault()}
		onTabLongPress={() => undefined}
		onAddClick={() => undefined}
	/>;

};

// 前に出ているパネルの header をタブ列の右端に出し、各 pane のタブ列の最後に「+」を出す
export const WithHeaderAndAdd: Story = {
	render: () => <PlaygroundWithHeader />,
};
