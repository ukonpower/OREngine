import { useState } from 'react';

import { moveTreeNodes } from '../../../lib/treeRows';

import { Tree } from '.';

import type { TreeMove } from '../../../lib/treeRows';
import type { Meta, StoryObj } from '@storybook/react-vite';

// Tree は開閉・選択・木の中身を使う側が持つので、component を渡さず render で state ごと立てる
const meta = {
	title: 'ui/Tree',
	// 行は親の幅いっぱいに広がるので、一覧に置いたときの幅を与える
	decorators: [ ( Story ) => <div style={{ width: '240px', padding: '10px' }}><Story /></div> ],
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

type Item = {
	id: string;
	// フォルダは子を持てる。CanDrop で、フォルダでない行の下へ落とさせないのに使う
	folder?: boolean;
	children?: Item[];
};

const initialNodes = (): Item[] => [
	{ id: 'Scene', folder: true, children: [
		{ id: 'MainCamera' },
		{ id: 'Lights', folder: true, children: [
			{ id: 'DirectionalLight' },
			{ id: 'PointLight' },
		] },
		{ id: 'Stage', folder: true, children: [
			{ id: 'Floor' },
			{ id: 'OREngineCube' },
		] },
	] },
	{ id: 'Assets', folder: true, children: [
		{ id: 'Textures', folder: true },
	] },
];

const renderItem = ( item: Item ) => <span>{item.id}</span>;

// id から節を探す。CanDrop で落とす先がフォルダかを調べるのに使う
const findItem = ( nodes: Item[], id: string ): Item | undefined => {

	for ( const node of nodes ) {

		if ( node.id === id ) return node;

		const found = findItem( node.children ?? [], id );

		if ( found ) return found;

	}

	return undefined;

};

type PlaygroundProps = {
	initialSelectedIds?: string[];
	initialActiveId?: string;
	foldersOnly?: boolean;
};

const Playground = ( props: PlaygroundProps ) => {

	const [ nodes, setNodes ] = useState( initialNodes );
	const [ openIds, setOpenIds ] = useState<ReadonlySet<string>>( () => new Set( [ 'Scene', 'Lights', 'Stage', 'Assets' ] ) );
	const [ selectedIds, setSelectedIds ] = useState<ReadonlySet<string>>( () => new Set( props.initialSelectedIds ?? [] ) );
	const [ activeId, setActiveId ] = useState( props.initialActiveId );

	const onSelectionChange = ( nextSelectedIds: ReadonlySet<string>, nextActiveId: string | undefined ) => {

		setSelectedIds( nextSelectedIds );
		setActiveId( nextActiveId );

	};

	const onMove = ( move: TreeMove ) => {

		setNodes( moveTreeNodes( nodes, move ) );

	};

	// フォルダでない行の下へは落とさせない。根の並びへは落とせる
	const canDropIntoFolder = ( _ids: string[], parentId: string | null ) => {

		if ( parentId === null ) return true;

		const parent = findItem( nodes, parentId );

		return parent?.folder === true;

	};

	let canDrop: ( ( ids: string[], parentId: string | null ) => boolean ) | undefined = undefined;

	if ( props.foldersOnly ) {

		canDrop = canDropIntoFolder;

	}

	return <Tree
		nodes={nodes}
		renderItem={renderItem}
		openIds={openIds}
		onOpenChange={setOpenIds}
		selectedIds={selectedIds}
		activeId={activeId}
		onSelectionChange={onSelectionChange}
		onMove={onMove}
		canDrop={canDrop}
	/>;

};

// 矢印で開閉し、クリックで1件を選ぶ
export const Basic: Story = {
	render: () => <Playground initialSelectedIds={[ 'OREngineCube' ]} initialActiveId="OREngineCube" />,
};

// Ctrl / Cmd で足し引き、Shift でアクティブから見えている行の範囲を選ぶ
export const MultiSelect: Story = {
	render: () => <Playground initialSelectedIds={[ 'MainCamera', 'PointLight', 'Floor' ]} initialActiveId="Floor" />,
};

// 行を掴んで動かす。上 1/4 で前、下 1/4 で後、真ん中で子。選択中の行を掴むと選択中のものをまとめて動かす
export const Reorder: Story = {
	render: () => <Playground initialSelectedIds={[ 'DirectionalLight', 'PointLight' ]} initialActiveId="PointLight" />,
};

// フォルダでない行の下へは落とせず、線も枠も出ない
export const CanDrop: Story = {
	render: () => <Playground foldersOnly />,
};
