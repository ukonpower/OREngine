import { useState } from 'react';

import { moveListItems } from '../../../lib/listMove';
import { SegmentedControl } from '../SegmentedControl';
import { Thumbnail } from '../Thumbnail';

import { ThumbnailGrid } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

type Asset = {
	id: string;
	name: string;
	src: string;
	isNew: boolean;
};

// 外部の画像に頼らず、その場で作る見本の画像（縦横比を変えて object-fit: contain の収まり方を見せる）
const sampleImage = ( width: number, height: number, hue: number ) => {

	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
		+ `<rect width="${width}" height="${height}" fill="hsl(${hue} 45% 40%)"/>`
		+ `<circle cx="${width / 2}" cy="${height / 2}" r="${Math.min( width, height ) / 3}" fill="hsl(${hue} 60% 70%)"/>`
		+ '</svg>';

	return `data:image/svg+xml,${encodeURIComponent( svg )}`;

};

// 縦横比の種類。番号ごとに順に使う
const SHAPES = [[ 64, 64 ], [ 128, 48 ], [ 48, 96 ]];

const createAssets = ( count: number ) => {

	const assets: Asset[] = [];

	for ( let index = 0; index < count; index ++ ) {

		const shape = SHAPES[ index % SHAPES.length ];
		const hue = ( index * 37 ) % 360;

		assets.push( {
			id: `asset-${index}`,
			name: `texture_${String( index ).padStart( 4, '0' )}.png`,
			src: sampleImage( shape[ 0 ], shape[ 1 ], hue ),
			isNew: index % 7 === 0,
		} );

	}

	return assets;

};

const BASIC_ASSETS = createAssets( 40 );
const MANY_ASSETS = createAssets( 5000 );

// 札は Badge の代わりに文字で置く
const renderAsset = ( asset: Asset, state: { selected: boolean; active: boolean } ) => {

	let badge: React.ReactNode = undefined;

	if ( asset.isNew ) {

		badge = <span style={{ color: 'var(--or-status-new)', fontSize: 'var(--or-font-xs)' }}>NEW</span>;

	}

	return <Thumbnail src={asset.src} caption={asset.name} badge={badge} selected={state.selected} active={state.active} />;

};

// 選択を持つのは親なので、ストーリーでも state で持つ
const Stateful = ( props: { assets: Asset[]; itemWidth: number } ) => {

	const [ selectedIds, setSelectedIds ] = useState<ReadonlySet<string>>( new Set( [ 'asset-1', 'asset-2' ] ) );
	const [ activeId, setActiveId ] = useState<string | undefined>( 'asset-2' );

	return <ThumbnailGrid
		items={props.assets}
		itemWidth={props.itemWidth}
		renderItem={renderAsset}
		selectedIds={selectedIds}
		activeId={activeId}
		onSelectionChange={( nextSelectedIds, nextActiveId ) => {

			setSelectedIds( nextSelectedIds );
			setActiveId( nextActiveId );

		}}
	/>;

};

// 並びを持つのも親。onMove で受けた動きを moveListItems に渡して並べ直す
const Reorderable = () => {

	const [ assets, setAssets ] = useState( BASIC_ASSETS );
	const [ selectedIds, setSelectedIds ] = useState<ReadonlySet<string>>( new Set( [ 'asset-1', 'asset-2' ] ) );
	const [ activeId, setActiveId ] = useState<string | undefined>( 'asset-2' );

	return <ThumbnailGrid
		items={assets}
		itemWidth={96}
		renderItem={renderAsset}
		selectedIds={selectedIds}
		activeId={activeId}
		onSelectionChange={( nextSelectedIds, nextActiveId ) => {

			setSelectedIds( nextSelectedIds );
			setActiveId( nextActiveId );

		}}
		onMove={( move ) => setAssets( moveListItems( assets, move ) )}
	/>;

};

// 2行目のある枚。グリッドにも detailRow を渡して行の高さを合わせる
const renderAssetWithDetail = ( asset: Asset, state: { selected: boolean; active: boolean } ) => {

	return <Thumbnail src={asset.src} caption={asset.name} detail={<span>512 × 512</span>} selected={state.selected} active={state.active} />;

};

const WithDetailRow = () => {

	const [ selectedIds, setSelectedIds ] = useState<ReadonlySet<string>>( new Set<string>() );
	const [ activeId, setActiveId ] = useState<string | undefined>( undefined );

	return <ThumbnailGrid
		items={BASIC_ASSETS}
		itemWidth={96}
		renderItem={renderAssetWithDetail}
		selectedIds={selectedIds}
		activeId={activeId}
		detailRow
		onSelectionChange={( nextSelectedIds, nextActiveId ) => {

			setSelectedIds( nextSelectedIds );
			setActiveId( nextActiveId );

		}}
	/>;

};

type SizeValue = 'small' | 'medium' | 'large';

const SIZE_WIDTHS: Record<SizeValue, number> = { small: 64, medium: 96, large: 144 };

// 大きさの切り替えの操作は使う側が置き、itemWidth を変えるだけで並べ直す
const Resizable = () => {

	const [ size, setSize ] = useState<SizeValue>( 'medium' );

	return <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 'var(--or-space)' }}>
		<div style={{ width: '180px', height: 'var(--or-list-row-height)', flexShrink: 0 }}>
			<SegmentedControl
				options={[ { value: 'small', label: 'S' }, { value: 'medium', label: 'M' }, { value: 'large', label: 'L' } ]}
				value={size}
				onChange={setSize}
			/>
		</div>
		<div style={{ flex: 1, minHeight: 0 }}>
			<Stateful assets={BASIC_ASSETS} itemWidth={SIZE_WIDTHS[ size ]} />
		</div>
	</div>;

};

const meta = {
	title: 'ui/ThumbnailGrid',
	component: ThumbnailGrid,
	// 親の高さいっぱいで自分でスクロールするので、パネルの大きさの枠を与える
	decorators: [ ( Story ) => <div style={{ width: '460px', height: '360px', padding: '10px', backgroundColor: 'var(--or-surface-panel)' }}><Story /></div> ],
} satisfies Meta<typeof ThumbnailGrid>;

export default meta;

type Story = StoryObj<typeof meta>;

const EMPTY_ARGS = { items: [], itemWidth: 96, renderItem: () => null, selectedIds: new Set<string>(), onSelectionChange: () => {} };

export const Basic: Story = {
	args: EMPTY_ARGS,
	render: () => <Stateful assets={BASIC_ASSETS} itemWidth={96} />,
};

// 数千枚でも見えている行とその上下1行だけを描く
export const Many: Story = {
	args: EMPTY_ARGS,
	render: () => <Stateful assets={MANY_ASSETS} itemWidth={96} />,
};

export const Size: Story = {
	args: EMPTY_ARGS,
	render: () => <Resizable />,
};

// 枚をドラッグして並べ替える。選んでいる枚を掴むと、選んでいる全部がまとめて動く
export const Reorder: Story = {
	args: EMPTY_ARGS,
	render: () => <Reorderable />,
};

export const DetailRow: Story = {
	args: EMPTY_ARGS,
	render: () => <WithDetailRow />,
};
