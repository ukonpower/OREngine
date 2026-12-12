import { useEffect, useRef, useState } from 'react';

import { dropTab, findDropTarget, sameDropTarget } from '../lib/tabDropTarget';

import type { LayoutNode } from '../lib/layoutTree';
import type { DropTarget } from '../lib/tabDropTarget';

export type TabDragState = {
	tabId: string;
	title: string;
	// ゴーストの初期位置。以降の追従は重ね表示の側が pointermove で行う
	startX: number;
	startY: number;
	target: DropTarget | null;
};

// クリック（タブの選択）とドラッグを分ける移動量（px）
const DRAG_THRESHOLD = 4;

// タブの掴み上げからドロップ確定までを持つ。ドラッグ中は木を触らず（プレビューは重ね表示だけ）、
// ドロップを確定したときに1回だけ onLayoutChange を呼ぶ
export function useTabDrag( layout: LayoutNode, onLayoutChange: ( next: LayoutNode ) => void, titleOf: ( tabId: string ) => string ) {

	const [ dragState, setDragState ] = useState<TabDragState | null>( null );

	// window のリスナー（ドラッグ中は固定の closure）から常に最新を読むための ref
	const layoutRef = useRef( layout );
	layoutRef.current = layout;
	const onLayoutChangeRef = useRef( onLayoutChange );
	onLayoutChangeRef.current = onLayoutChange;

	const cleanupRef = useRef<( () => void ) | null>( null );

	// ドラッグ中にアンマウントされたときの window リスナーの掃除
	useEffect( () => {

		return () => {

			const cleanup = cleanupRef.current;

			if ( cleanup ) cleanup();

		};

	}, [] );

	const onTabPointerDown = ( paneId: string, tabId: string, e: React.PointerEvent ) => {

		// タッチではタブを動かさない。タブヘッダーの横スクロールと指の動きを取り合うため
		if ( e.pointerType === "touch" ) return;
		if ( e.button !== 0 ) return;
		if ( cleanupRef.current ) return;

		const startX = e.clientX;
		const startY = e.clientY;
		let started = false;
		let target: DropTarget | null = null;

		const onMove = ( ev: PointerEvent ) => {

			// ウィンドウの外で離されると pointerup を取り逃すので、戻ってきた move で気づいて破棄する
			if ( ev.buttons === 0 ) {

				finish( false );

				return;

			}

			if ( ! started ) {

				const distance = Math.hypot( ev.clientX - startX, ev.clientY - startY );

				if ( distance < DRAG_THRESHOLD ) return;

				started = true;
				setDragState( { tabId, title: titleOf( tabId ), startX: ev.clientX, startY: ev.clientY, target: null } );

			}

			const next = findDropTarget( ev.clientX, ev.clientY, layoutRef.current, paneId, tabId );

			if ( sameDropTarget( next, target ) ) return;

			target = next;

			setDragState( ( prev ) => {

				if ( prev === null ) return prev;

				return { ...prev, target: next };

			} );

		};

		const finish = ( drop: boolean ) => {

			cleanup();

			if ( ! started ) return;

			setDragState( null );

			if ( ! drop || target === null ) return;

			const current = layoutRef.current;
			const next = dropTab( current, paneId, tabId, target );

			if ( next !== current ) onLayoutChangeRef.current( next );

		};

		const onUp = () => finish( true );
		const onCancel = () => finish( false );

		const cleanup = () => {

			window.removeEventListener( 'pointermove', onMove );
			window.removeEventListener( 'pointerup', onUp );
			window.removeEventListener( 'pointercancel', onCancel );
			cleanupRef.current = null;

		};

		cleanupRef.current = cleanup;
		window.addEventListener( 'pointermove', onMove );
		window.addEventListener( 'pointerup', onUp );
		window.addEventListener( 'pointercancel', onCancel );

	};

	return { dragState, onTabPointerDown };

}
