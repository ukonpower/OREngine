import { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { trackPointerDrag } from '../../../lib/pointerDrag';
import { nextSelection, selectionModifiersOf } from '../../../lib/selection';
import { dropTargetOf, thumbnailGridLayoutOf, visibleRowRangeOf } from '../../../lib/thumbnailGridLayout';

import style from './index.module.scss';

import type { ListMove } from '../../../lib/listMove';
import type { ThumbnailGridDropTarget } from '../../../lib/thumbnailGridLayout';

// キャプションの行の高さ。Thumbnail の .captionRow の高さと同じ値にする
const CAPTION_ROW_HEIGHT = 16;

// キャプションの下の2行目の高さ。Thumbnail の .detailRow の高さと同じ値にする
const DETAIL_ROW_HEIGHT = 16;

// 差し込む位置の印の太さ（px）
const MARKER_WIDTH = 2;

// 並べ替えのドラッグ中の状態。動かしている項目と、今の差し込む位置
type DragState = {
	ids: string[];
	target: ThumbnailGridDropTarget;
};

export type ThumbnailGridItemState = {
	selected: boolean;
	active: boolean;
};

export type ThumbnailGridProps<T extends { id: string }> = {
	items: T[];
	// 1枚の最小の幅（px）。大きさの切り替えはこの値を変えて行う
	itemWidth: number;
	renderItem: ( item: T, state: ThumbnailGridItemState ) => React.ReactNode;
	selectedIds: ReadonlySet<string>;
	activeId?: string;
	onSelectionChange: ( selectedIds: ReadonlySet<string>, activeId: string | undefined ) => void;
	// 枚に2行目（Thumbnail の detail）があるとき true にし、行の高さにその分を足す
	detailRow?: boolean;
	// 渡すとドラッグで並べ替えられる。選んでいる枚を掴むと選んでいる全部を、選んでいない枚を掴むとその1枚を動かす。
	// 並びを持つのは使う側なので、moveListItems で新しい並びを作って items に渡し直す
	onMove?: ( move: ListMove ) => void;
};

// 幅に合わせて枚を並べるグリッド。親の高さいっぱいで自分でスクロールし、見えている行とその上下1行だけを描く。
// onMove を渡すと、ドラッグでの並べ替えと差し込む位置の印が付く
export const ThumbnailGrid = <T extends { id: string }>( props: ThumbnailGridProps<T> ) => {

	const rootRef = useRef<HTMLDivElement>( null );
	const contentRef = useRef<HTMLDivElement>( null );
	// ドラッグを終えた直後の click で選択が変わらないようにする印
	const suppressClickRef = useRef( false );
	const [ drag, setDrag ] = useState<DragState | null>( null );
	const [ viewport, setViewport ] = useState( { width: 0, height: 0 } );
	const [ scrollTop, setScrollTop ] = useState( 0 );

	// 幅は列の数、高さは描く行の範囲に使う。最初の描画の前に一度測り、以降は ResizeObserver で追う
	useLayoutEffect( () => {

		const root = rootRef.current;

		if ( ! root ) return;

		setViewport( { width: root.clientWidth, height: root.clientHeight } );

		const observer = new ResizeObserver( () => {

			setViewport( { width: root.clientWidth, height: root.clientHeight } );

		} );

		observer.observe( root );

		return () => {

			observer.disconnect();

		};

	}, [] );

	// 範囲選択は items の並びで決める
	const orderedIds = useMemo( () => {

		return props.items.map( ( item ) => item.id );

	}, [ props.items ] );

	let captionHeight = CAPTION_ROW_HEIGHT;

	if ( props.detailRow ) {

		captionHeight += DETAIL_ROW_HEIGHT;

	}

	const layout = thumbnailGridLayoutOf( viewport.width, props.itemWidth, captionHeight, props.items.length );

	let range = { start: 0, end: 0 };

	// 幅を測るまでは列の数が決まらないので描かない
	if ( viewport.width > 0 ) {

		range = visibleRowRangeOf( scrollTop, viewport.height, layout.rowHeight, layout.rowCount );

	}

	const onClickItem = ( id: string, event: React.MouseEvent ) => {

		if ( suppressClickRef.current ) {

			suppressClickRef.current = false;
			return;

		}

		const current = { selectedIds: props.selectedIds, activeId: props.activeId };
		const next = nextSelection( orderedIds, current, id, selectionModifiersOf( event ) );

		props.onSelectionChange( next.selectedIds, next.activeId );

	};

	// 掴んだ枚と一緒に動かす項目。選んでいる枚なら選んでいる全部（並びの順）、そうでなければその1枚
	const draggedIdsOf = ( id: string ) => {

		if ( ! props.selectedIds.has( id ) ) return [ id ];

		return orderedIds.filter( ( orderedId ) => props.selectedIds.has( orderedId ) );

	};

	const onPointerDownItem = ( id: string, event: React.PointerEvent ) => {

		// 前のドラッグを枚の外で終えたときは click が来ず、印が残っているので戻す
		suppressClickRef.current = false;

		const onMove = props.onMove;

		if ( ! onMove ) return;

		// タッチのドラッグはスクロールに使う
		if ( event.button !== 0 || event.pointerType === 'touch' ) return;

		const ids = draggedIdsOf( id );
		let target: ThumbnailGridDropTarget | null = null;

		trackPointerDrag( event, {
			onMove: ( _dx, _dy, moveEvent ) => {

				const content = contentRef.current;

				if ( ! content ) return;

				// 中身の枠はスクロールと一緒に動くので、その左上からの位置がそのままグリッドの中の位置になる
				const rect = content.getBoundingClientRect();

				target = dropTargetOf( moveEvent.clientX - rect.left, moveEvent.clientY - rect.top, layout, props.items.length );

				setDrag( { ids, target } );

			},
			onEnd: ( dragged ) => {

				setDrag( null );

				if ( ! dragged || ! target ) return;

				suppressClickRef.current = true;

				onMove( { ids, index: target.index } );

			},
			onCancel: () => {

				suppressClickRef.current = true;

				setDrag( null );

			},
		} );

	};

	let draggingIds: ReadonlySet<string> = new Set<string>();
	let markerElm: React.ReactNode = null;

	if ( drag ) {

		draggingIds = new Set( drag.ids );

		// 印は列の境目の中央に置き、両端では枠の内側に収める
		const centeredLeft = drag.target.column * layout.columnWidth - MARKER_WIDTH / 2;
		const maxLeft = viewport.width - MARKER_WIDTH;
		const upperLeft = Math.min( centeredLeft, maxLeft );
		const markerLeft = Math.max( 0, upperLeft );

		const markerStyle: React.CSSProperties = {
			left: markerLeft,
			top: drag.target.row * layout.rowHeight,
			width: MARKER_WIDTH,
			height: layout.rowHeight,
		};

		markerElm = <div className={style.marker} style={markerStyle} />;

	}

	const rowStyle: React.CSSProperties = {
		gridTemplateColumns: `repeat( ${layout.columnCount}, minmax( 0, 1fr ) )`,
		height: layout.rowHeight,
	};

	const rows: React.ReactNode[] = [];

	for ( let rowIndex = range.start; rowIndex < range.end; rowIndex ++ ) {

		const firstIndex = rowIndex * layout.columnCount;
		const rowItems = props.items.slice( firstIndex, firstIndex + layout.columnCount );

		const cells: React.ReactNode[] = [];

		for ( const item of rowItems ) {

			const state = {
				selected: props.selectedIds.has( item.id ),
				active: item.id === props.activeId,
			};

			cells.push( <div key={item.id} className={style.cell} data-dragging={draggingIds.has( item.id )} onPointerDown={( event ) => onPointerDownItem( item.id, event )} onClick={( event ) => onClickItem( item.id, event )}>
				{props.renderItem( item, state )}
			</div> );

		}

		rows.push( <div key={rowIndex} className={style.row} style={rowStyle}>{cells}</div> );

	}

	// 描かない行の分も高さを確保し、スクロールの長さを全体に合わせる
	return <div ref={rootRef} className={style.thumbnailGrid} onScroll={( event ) => setScrollTop( event.currentTarget.scrollTop )}>
		<div ref={contentRef} className={style.content} style={{ height: layout.rowCount * layout.rowHeight }}>
			<div className={style.rows} style={{ top: range.start * layout.rowHeight }}>
				{rows}
			</div>
			{markerElm}
		</div>
	</div>;

};
