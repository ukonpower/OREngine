import { useState } from 'react';

import { CameraIcon, LightIcon, MeshIcon, moveTreeNodes, Panel, Tree } from '../src';

import style from './HierarchyPanel.module.scss';

import type { TreeMove } from '../src';

type EntityKind = 'empty' | 'camera' | 'light' | 'mesh';

type Entity = {
	// 名前をそのまま id に使う
	id: string;
	kind: EntityKind;
	children?: Entity[];
};

const INITIAL_NODES: Entity[] = [
	{
		id: 'Scene',
		kind: 'empty',
		children: [
			{ id: 'MainCamera', kind: 'camera' },
			{
				id: 'Lights',
				kind: 'empty',
				children: [
					{ id: 'DirectionalLight', kind: 'light' },
					{ id: 'PointLight', kind: 'light' },
				],
			},
			{
				id: 'Stage',
				kind: 'empty',
				children: [
					{ id: 'Floor', kind: 'mesh' },
					{
						id: 'OREngineCube',
						kind: 'mesh',
						children: [
							{ id: 'Child', kind: 'mesh' },
						],
					},
				],
			},
		],
	},
];

const ICON_SIZE = 14;

// 名前の左に出すアイコン。空のエンティティ（まとめるだけの親）には出さない
const EntityIcon = ( { kind }: { kind: EntityKind } ) => {

	if ( kind === 'camera' ) return <CameraIcon size={ICON_SIZE} />;
	if ( kind === 'light' ) return <LightIcon size={ICON_SIZE} />;
	if ( kind === 'mesh' ) return <MeshIcon size={ICON_SIZE} />;

	return null;

};

// 1行の中身。字下げと開閉の矢印は Tree が描く
const renderEntity = ( entity: Entity ) => {

	return <>
		<div className={style.icon}><EntityIcon kind={entity.kind} /></div>
		<span className={style.name}>{entity.id}</span>
	</>;

};

// Tree で組んだ、親子関係を字下げと折りたたみで見せるツリー。クリックで選び、ドラッグで並べ替えと親の付け替えができる
export const HierarchyPanel = () => {

	const [ nodes, setNodes ] = useState( INITIAL_NODES );

	// 選択中の OREngineCube が見えるよう、そこまでの親を開いておく
	const [ openIds, setOpenIds ] = useState<ReadonlySet<string>>( () => new Set( [ 'Scene', 'Lights', 'Stage' ] ) );

	const [ selectedIds, setSelectedIds ] = useState<ReadonlySet<string>>( () => new Set( [ 'OREngineCube' ] ) );
	const [ activeId, setActiveId ] = useState<string | undefined>( 'OREngineCube' );

	const onSelectionChange = ( nextSelectedIds: ReadonlySet<string>, nextActiveId: string | undefined ) => {

		setSelectedIds( nextSelectedIds );
		setActiveId( nextActiveId );

	};

	const onMove = ( move: TreeMove ) => {

		setNodes( moveTreeNodes( nodes, move ) );

	};

	return (
		<Panel>
			<Tree
				nodes={nodes}
				renderItem={renderEntity}
				openIds={openIds}
				onOpenChange={setOpenIds}
				selectedIds={selectedIds}
				activeId={activeId}
				onSelectionChange={onSelectionChange}
				onMove={onMove}
			/>
		</Panel>
	);

};
