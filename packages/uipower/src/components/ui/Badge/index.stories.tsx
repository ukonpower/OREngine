import { useState } from 'react';

import { createPane, createSplit } from '../../../lib/layoutTree';
import { ListItem } from '../ListItem';
import { PanelLayout } from '../PanelLayout';
import { PlayIcon } from '../PlayIcon';

import { Badge } from '.';

import type { LayoutNode } from '../../../lib/layoutTree';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
	title: 'ui/Badge',
	component: Badge,
	decorators: [ ( Story ) => <div style={{ padding: '10px' }}><Story /></div> ],
} satisfies Meta<typeof Badge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: { children: 'ja' },
};

// tone ごとの色。文字はその色、地はその色を薄めたもの
export const Tones: Story = {
	render: () => <div style={{ display: 'flex', gap: '5px' }}>
		<Badge>neutral</Badge>
		<Badge tone="danger">danger</Badge>
		<Badge tone="waiting">waiting</Badge>
		<Badge tone="running">running</Badge>
		<Badge tone="new">new</Badge>
	</div>,
};

// アイコンは文字の左の 10px の箱に収まり、tone の色になる
export const WithIcon: Story = {
	args: { tone: 'running', icon: <PlayIcon />, children: 'Rendering' },
};

// 一覧の行の右端に添える。名前を伸ばして札を右へ寄せる
export const InListItem: Story = {
	decorators: [ ( Story ) => <div style={{ width: '220px' }}><Story /></div> ],
	render: () => <>
		<ListItem>
			<span style={{ flex: 1, minWidth: 0, padding: '0 5px' }}>page_01.png</span>
			<Badge tone="danger">Error</Badge>
		</ListItem>
		<ListItem selected>
			<span style={{ flex: 1, minWidth: 0, padding: '0 5px' }}>page_02.png</span>
			<Badge tone="waiting">要確認</Badge>
		</ListItem>
		<ListItem>
			<span style={{ flex: 1, minWidth: 0, padding: '0 5px' }}>page_03.png</span>
			<Badge>ja</Badge>
		</ListItem>
	</>,
};

const body = ( label: string ) => <div style={{ padding: '10px', color: 'var(--or-fg-subtle)' }}>{label} の中身</div>;

const panels = [
	{ id: 'pages', title: 'Pages', content: body( 'Pages' ), header: <Badge>12</Badge> },
	{ id: 'jobs', title: 'Jobs', content: body( 'Jobs' ), header: <Badge tone="new">3 new</Badge> },
];

const initialLayout = (): LayoutNode => createSplit( 'horizontal', [
	{ ratio: 0.5, node: createPane( [ 'pages' ] ) },
	{ ratio: 0.5, node: createPane( [ 'jobs' ] ) },
] );

const PanelHeaderPlayground = () => {

	const [ layout, setLayout ] = useState( initialLayout );

	return <PanelLayout layout={layout} onLayoutChange={setLayout} panels={panels} />;

};

// PanelLayout の panels[].header に置くと、前に出ているパネルのタブ列の右端に出る
export const InPanelHeader: Story = {
	decorators: [ ( Story ) => <div style={{ width: '480px', height: '200px' }}><Story /></div> ],
	render: () => <PanelHeaderPlayground />,
};
