import { useRef, useState } from 'react';

import { useMobileDevice } from '../../../hooks/useMobileDevice';
import { trackPointerDrag } from '../../../lib/pointerDrag';
import { nextSelection, selectionModifiersOf } from '../../../lib/selection';
import { canDropInto, treeDragIds, treeDropPosition, treeDropTarget, treeMoveOf, visibleTreeRows } from '../../../lib/treeRows';
import { ArrowIcon } from '../ArrowIcon';
import { ListItem } from '../ListItem';

import style from './index.module.scss';

import type { TreeDropPosition, TreeMove, TreeNode, TreeRow } from '../../../lib/treeRows';

// 1段深くなるごとの字下げ。開閉の矢印の列幅（index.module.scss の .fold）と揃えて、子の矢印が親の名前の下に来るようにする
const INDENT_PX = 16;

export type TreeProps<T extends TreeNode<T>> = {
	nodes: T[];
	// 行の中身（アイコン・名前など）。字下げと開閉の矢印は Tree が描く
	renderItem: ( node: T ) => React.ReactNode;
	openIds: ReadonlySet<string>;
	onOpenChange: ( openIds: ReadonlySet<string> ) => void;
	selectedIds: ReadonlySet<string>;
	activeId?: string;
	onSelectionChange: ( selectedIds: ReadonlySet<string>, activeId: string | undefined ) => void;
	// 落としたときに呼ぶ。index は ids を木から抜いた後の、親の children の中での位置。木の書き換えは使う側が行う
	onMove: ( move: TreeMove ) => void;
	// false を返す親の下へは落とさせない。自分や自分の子孫の下へ落とせないことは Tree が判定する
	canDrop?: ( ids: string[], parentId: string | null ) => boolean;
};

// 落とそうとしている先。線や枠を出す行と、離したときに渡す操作
type TreeDrop = {
	rowId: string;
	position: TreeDropPosition;
	depth: number;
	move: TreeMove;
};

type TreeDrag = {
	ids: string[];
	drop: TreeDrop | null;
};

// 入れ子の木を、字下げ・開閉の矢印・子の縦線つきで並べる。ドラッグで並べ替えと親の付け替えができる。
// 開閉・選択・木の中身は使う側が持ち、Tree はドラッグ中の状態だけを持つ
export const Tree = <T extends TreeNode<T>>( props: TreeProps<T> ) => {

	const isMobile = useMobileDevice();

	const [ drag, setDrag ] = useState<TreeDrag | null>( null );

	// 行の要素。ドラッグ中にポインタの下の行を探すのに使う
	const rowElements = useRef( new Map<string, HTMLDivElement>() );

	// ドラッグを終えた直後に同じ行へ届くクリックで、選択を変えないため
	const suppressClick = useRef( false );

	const rows = visibleTreeRows( props.nodes, props.openIds );

	const orderedIds: string[] = [];

	for ( const row of rows ) {

		orderedIds.push( row.node.id );

	}

	/*-------------------------------
		Drag
	-------------------------------*/

	// ポインタの高さにある行から落とす先を決める。落とせない位置なら null
	const dropAt = ( clientY: number, ids: string[] ): TreeDrop | null => {

		for ( const row of rows ) {

			const element = rowElements.current.get( row.node.id );

			if ( element === undefined ) continue;

			const rect = element.getBoundingClientRect();

			if ( clientY < rect.top || clientY >= rect.bottom ) continue;

			const position = treeDropPosition( clientY - rect.top, rect.height );
			const target = treeDropTarget( row, position );

			if ( ! canDropInto( props.nodes, ids, target.parentId ) ) return null;

			if ( props.canDrop && ! props.canDrop( ids, target.parentId ) ) return null;

			const move = treeMoveOf( props.nodes, ids, target );

			return { rowId: row.node.id, position, depth: target.depth, move };

		}

		return null;

	};

	const startDrag = ( event: React.PointerEvent<HTMLElement>, grabbedId: string ) => {

		const ids = treeDragIds( props.nodes, props.selectedIds, grabbedId );

		let drop: TreeDrop | null = null;

		trackPointerDrag( event, {
			onMove: ( _dx, _dy, e ) => {

				drop = dropAt( e.clientY, ids );

				setDrag( { ids, drop } );

			},
			onEnd: ( dragged ) => {

				setDrag( null );

				if ( ! dragged ) return;

				suppressClick.current = true;

				if ( drop ) props.onMove( drop.move );

			},
			onCancel: () => {

				setDrag( null );

			},
		} );

	};

	// マウスは行を掴んで動かす。タッチはスクロールと取り合わないよう、つまみからだけ動かす
	const onRowPointerDown = ( event: React.PointerEvent<HTMLDivElement>, id: string ) => {

		suppressClick.current = false;

		if ( event.pointerType !== 'mouse' || event.button !== 0 ) return;

		startDrag( event, id );

	};

	const onHandlePointerDown = ( event: React.PointerEvent<HTMLElement>, id: string ) => {

		// 行の pointerdown でもう1つドラッグを始めないよう止める
		event.stopPropagation();

		suppressClick.current = false;

		startDrag( event, id );

	};

	/*-------------------------------
		Selection / Open
	-------------------------------*/

	const onRowClick = ( event: React.MouseEvent<HTMLDivElement>, id: string ) => {

		if ( suppressClick.current ) {

			suppressClick.current = false;

			return;

		}

		const current = { selectedIds: props.selectedIds, activeId: props.activeId };
		const next = nextSelection( orderedIds, current, id, selectionModifiersOf( event ) );

		props.onSelectionChange( next.selectedIds, next.activeId );

	};

	const toggleOpen = ( id: string ) => {

		const next = new Set( props.openIds );

		if ( next.has( id ) ) {

			next.delete( id );

		} else {

			next.add( id );

		}

		props.onOpenChange( next );

	};

	/*-------------------------------
		Render
	-------------------------------*/

	const draggingIds = new Set( drag?.ids ?? [] );

	let currentDrop: TreeDrop | null = null;

	if ( drag ) {

		currentDrop = drag.drop;

	}

	const renderRow = ( row: TreeRow<T> ) => {

		const id = row.node.id;

		const setRowElement = ( element: HTMLDivElement | null ) => {

			if ( element ) {

				rowElements.current.set( id, element );

			} else {

				rowElements.current.delete( id );

			}

		};

		let rowDrop: TreeDrop | null = null;

		if ( currentDrop && currentDrop.rowId === id ) {

			rowDrop = currentDrop;

		}

		let onDragHandlePointerDown: ( ( event: React.PointerEvent<HTMLElement> ) => void ) | undefined = undefined;

		if ( isMobile ) {

			onDragHandlePointerDown = ( event ) => onHandlePointerDown( event, id );

		}

		return <div
			key={id}
			ref={setRowElement}
			className={style.row}
			data-dragging={draggingIds.has( id )}
			data-drop={rowDrop?.position}
			onPointerDown={( event ) => onRowPointerDown( event, id )}
		>
			<ListItem
				className={style.item}
				selected={props.selectedIds.has( id )}
				active={props.activeId === id}
				onClick={( event ) => onRowClick( event, id )}
				onDragHandlePointerDown={onDragHandlePointerDown}
			>
				<TreeRowContent row={row} drop={rowDrop} onToggleOpen={toggleOpen}>
					{props.renderItem( row.node )}
				</TreeRowContent>
			</ListItem>
		</div>;

	};

	const rowElms = rows.map( renderRow );

	return <div className={style.tree}>{rowElms}</div>;

};

type TreeRowContentProps<T> = {
	row: TreeRow<T>;
	drop: TreeDrop | null;
	onToggleOpen: ( id: string ) => void;
	children: React.ReactNode;
};

// 1行の中身。字下げ・祖先の縦線・開閉の矢印・前後に落とす線を描き、残りに使う側の中身を置く
const TreeRowContent = <T extends TreeNode<T>>( props: TreeRowContentProps<T> ) => {

	const row = props.row;

	// 矢印のクリックは開閉だけにして、行の選択を動かさない
	const onClickFold = ( event: React.MouseEvent ) => {

		event.stopPropagation();

		props.onToggleOpen( row.node.id );

	};

	let foldButton = null;

	if ( row.hasChildren ) {

		foldButton = <button className={style.fold_button} onClick={onClickFold}><ArrowIcon open={row.open} /></button>;

	}

	// 祖先ごとに、その矢印の真下から縦線を引く。行が続けて並ぶので、親の子の範囲で1本の線に見える
	const guideElms: React.ReactNode[] = [];

	for ( let depth = 0; depth < row.depth; depth ++ ) {

		guideElms.push( <div key={depth} className={style.guide} style={{ left: depth * INDENT_PX + INDENT_PX / 2 }} /> );

	}

	// 前後に落とすときは、落とす先の字下げから線を引く。子に落とすときは行の枠（.row）で見せる
	let dropLineElm = null;

	if ( props.drop && props.drop.position !== 'inside' ) {

		dropLineElm = <div className={style.dropLine} data-position={props.drop.position} style={{ left: props.drop.depth * INDENT_PX }} />;

	}

	return <div className={style.content} style={{ paddingLeft: row.depth * INDENT_PX }}>
		{guideElms}
		<div className={style.fold}>{foldButton}</div>
		<div className={style.label}>{props.children}</div>
		{dropLineElm}
	</div>;

};
