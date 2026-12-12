import React, { useEffect, useMemo, useRef } from 'react';

import { useTabDrag } from '../../../hooks/useTabDrag';
import { selectTab, setRatios } from '../../../lib/layoutTree';
import { LayoutSplit } from '../LayoutSplit';
import { PanelContainer } from '../PanelContainer';

import style from './index.module.scss';

import type { TabDragState } from '../../../hooks/useTabDrag';
import type { LayoutNode } from '../../../lib/layoutTree';
import type { PanelContainerTab } from '../PanelContainer';

// レイアウトに置けるパネル1つ。id は木の pane の tabs に入れる値
export type PanelLayoutPanel = {
	id: string;
	title: string;
	content: React.ReactNode;
	// このパネルが前に出ている間だけタブ列の右端に置くもの（PanelContainerTab の header と同じ）
	header?: React.ReactNode;
};

// カーソルの直下の要素の判定（elementFromPoint）と見やすさを邪魔しないよう、ゴーストは少し右下へずらす
const GHOST_OFFSET = 12;

// ドラッグ中だけ重ねる層。ドロップ先のハイライトは props で、
// ゴーストの追従は pointermove で style を直接書く（ポインタが動くたびに再描画しないため）
const TabDragOverlay = ( props: { drag: TabDragState } ) => {

	const ghostRef = useRef<HTMLDivElement>( null );

	const startX = props.drag.startX;
	const startY = props.drag.startY;

	useEffect( () => {

		const move = ( x: number, y: number ) => {

			const el = ghostRef.current;

			if ( ! el ) return;

			el.style.transform = `translate(${ x + GHOST_OFFSET }px, ${ y + GHOST_OFFSET }px)`;

		};

		move( startX, startY );

		const onMove = ( e: PointerEvent ) => move( e.clientX, e.clientY );

		window.addEventListener( 'pointermove', onMove );

		// ドラッグで通り過ぎる要素の文字が選択されないよう、掴んでいる間だけ選択を切る
		const prevUserSelect = document.body.style.userSelect;
		document.body.style.userSelect = 'none';

		return () => {

			window.removeEventListener( 'pointermove', onMove );
			document.body.style.userSelect = prevUserSelect;

		};

	}, [ startX, startY ] );

	const target = props.drag.target;
	let highlight: React.ReactNode = null;

	if ( target ) {

		let className = style.zone;

		if ( target.kind === "tabs" ) {

			className = style.insert;

		}

		const rectStyle: React.CSSProperties = {
			left: `${ target.rect.left }px`,
			top: `${ target.rect.top }px`,
			width: `${ target.rect.width }px`,
			height: `${ target.rect.height }px`,
		};

		highlight = <div className={className} style={rectStyle} />;

	}

	return <div className={style.overlay}>
		{highlight}
		<div className={style.ghost} ref={ghostRef}>{props.drag.title}</div>
	</div>;

};

type LayoutNodeViewProps = {
	node: LayoutNode;
	panels: ReadonlyMap<string, PanelLayoutPanel>;
	onSelectTab: ( paneId: string, tabId: string ) => void;
	onRatiosChange: ( splitId: string, ratios: number[] ) => void;
	onTabPointerDown: ( paneId: string, tabId: string, event: React.PointerEvent ) => void;
	onTabContextMenu?: ( paneId: string, tabId: string, event: React.MouseEvent ) => void;
	onTabLongPress?: ( paneId: string, tabId: string, x: number, y: number ) => void;
	onAddClick?: ( paneId: string, event: React.MouseEvent ) => void;
};

// レイアウトの木を LayoutSplit / PanelContainer に展開する再帰レンダラー
const LayoutNodeView = ( props: LayoutNodeViewProps ) => {

	const node = props.node;

	if ( node.type === "split" ) {

		const ratios: number[] = [];

		for ( const item of node.children ) {

			ratios.push( item.ratio );

		}

		return <LayoutSplit
			direction={node.direction}
			ratios={ratios}
			onRatiosChange={( next ) => props.onRatiosChange( node.id, next )}
		>
			{node.children.map( ( item ) => (
				<LayoutSplit.Item key={item.node.id}>
					<LayoutNodeView {...props} node={item.node} />
				</LayoutSplit.Item>
			) )}
		</LayoutSplit>;

	}

	// panels に無い id のタブは描かない
	const tabs: PanelContainerTab[] = [];

	for ( const tabId of node.tabs ) {

		const panel = props.panels.get( tabId );

		if ( ! panel ) continue;

		tabs.push( { id: tabId, title: panel.title, content: panel.content, header: panel.header } );

	}

	if ( tabs.length === 0 ) return null;

	// 渡されていないときは PanelContainer にも渡さない（「+」は onAddClick があるときだけ出るため）
	let onTabContextMenu: ( ( tabId: string, event: React.MouseEvent ) => void ) | undefined = undefined;
	const tabContextMenu = props.onTabContextMenu;
	if ( tabContextMenu ) {

		onTabContextMenu = ( tabId, event ) => tabContextMenu( node.id, tabId, event );

	}

	let onTabLongPress: ( ( tabId: string, x: number, y: number ) => void ) | undefined = undefined;
	const tabLongPress = props.onTabLongPress;
	if ( tabLongPress ) {

		onTabLongPress = ( tabId, x, y ) => tabLongPress( node.id, tabId, x, y );

	}

	let onAddClick: ( ( event: React.MouseEvent ) => void ) | undefined = undefined;
	const addClick = props.onAddClick;
	if ( addClick ) {

		onAddClick = ( event ) => addClick( node.id, event );

	}

	return <div className={style.pane} data-pane-id={node.id}>
		<PanelContainer
			tabs={tabs}
			active={node.active}
			onSelect={( tabId ) => props.onSelectTab( node.id, tabId )}
			onTabPointerDown={( tabId, e ) => props.onTabPointerDown( node.id, tabId, e )}
			onTabContextMenu={onTabContextMenu}
			onTabLongPress={onTabLongPress}
			onAddClick={onAddClick}
		/>
	</div>;

};

type PanelLayoutProps = {
	// 配置・比率・前に出ているタブを持つ木。持ち主は利用側で、操作のたびに onLayoutChange で新しい木を受け取る
	layout: LayoutNode;
	onLayoutChange: ( next: LayoutNode ) => void;
	panels: PanelLayoutPanel[];
	// タブの右クリック（閉じるメニューなど）。木の組み替えは利用側が行い onLayoutChange と同じく新しい木を持つ
	onTabContextMenu?: ( paneId: string, tabId: string, event: React.MouseEvent ) => void;
	// タッチでのタブの長押し（押した位置を渡す）。iOS は長押しで contextmenu を出さないので、
	// タッチでも同じメニューを開けるようにするには onTabContextMenu とあわせて渡す
	onTabLongPress?: ( paneId: string, tabId: string, x: number, y: number ) => void;
	// 指定すると各 pane のタブ列の最後に「+」を出す（閉じたパネルを戻すメニューなど）
	onAddClick?: ( paneId: string, event: React.MouseEvent ) => void;
};

// タブの付いたパネルを木のとおりに並べるレイアウト。マウス・ペンでタブをドラッグすると、
// 同じヘッダー内の並べ替え・別の pane への移動・落とした辺での分割ができる
export const PanelLayout = ( props: PanelLayoutProps ) => {

	const panels = useMemo( () => {

		const map = new Map<string, PanelLayoutPanel>();

		for ( const panel of props.panels ) {

			map.set( panel.id, panel );

		}

		return map;

	}, [ props.panels ] );

	const layout = props.layout;
	const onLayoutChange = props.onLayoutChange;

	const apply = ( next: LayoutNode ) => {

		if ( next === layout ) return;

		onLayoutChange( next );

	};

	const titleOf = ( tabId: string ) => {

		const panel = panels.get( tabId );

		if ( ! panel ) return tabId;

		return panel.title;

	};

	const { dragState, onTabPointerDown } = useTabDrag( layout, onLayoutChange, titleOf );

	const onSelectTab = ( paneId: string, tabId: string ) => apply( selectTab( layout, paneId, tabId ) );
	const onRatiosChange = ( splitId: string, ratios: number[] ) => apply( setRatios( layout, splitId, ratios ) );

	let overlay: React.ReactNode = null;

	if ( dragState ) {

		overlay = <TabDragOverlay drag={dragState} />;

	}

	return <>
		<LayoutNodeView
			node={layout}
			panels={panels}
			onSelectTab={onSelectTab}
			onRatiosChange={onRatiosChange}
			onTabPointerDown={onTabPointerDown}
			onTabContextMenu={props.onTabContextMenu}
			onTabLongPress={props.onTabLongPress}
			onAddClick={props.onAddClick}
		/>
		{overlay}
	</>;

};
