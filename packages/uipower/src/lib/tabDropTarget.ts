import { findPane, moveTab, splitPane } from './layoutTree';

import type { LayoutNode, PaneNode, SplitEdge } from './layoutTree';

// タブのドラッグで、ポインタの下にあるドロップ先を DOM から求める処理と、ドロップ先に応じた木の組み替え。
// DOM の目印は2か所で付けている。data-pane-id は PanelLayout、
// data-panel-tab-header / data-panel-tab-id / data-panel-content は PanelContainer（データ駆動モード）

// 画面座標の矩形。ドラッグ中の重ね表示がそのまま fixed 配置に使う
export type DropRect = { left: number; top: number; width: number; height: number };

// ドロップ先の候補。tabs = タブヘッダーへの挿入（rect は挿入位置の縦線）、
// zone = コンテンツ領域への合流・分割（rect はハイライトする矩形）
export type DropTarget =
	| { kind: "tabs"; paneId: string; index: number; rect: DropRect }
	| { kind: "zone"; paneId: string; zone: "center" | SplitEdge; rect: DropRect };

// コンテンツ領域の各辺からこの割合より内側は「タブとして合流」、外側は最寄りの辺での分割になる
const CENTER_RATIO = 0.25;

// 分割先として、コンテンツ領域のうち新しい pane が入る半分を返す
const zoneRect = ( rect: DOMRect, zone: "center" | SplitEdge ): DropRect => {

	const r = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };

	if ( zone === "left" || zone === "right" ) r.width /= 2;
	if ( zone === "right" ) r.left += r.width;
	if ( zone === "top" || zone === "bottom" ) r.height /= 2;
	if ( zone === "bottom" ) r.top += r.height;

	return r;

};

// 領域の中心からのずれ（-0.5〜0.5）から、いちばん近い辺を選ぶ
const nearestEdge = ( dx: number, dy: number ): SplitEdge => {

	if ( Math.abs( dx ) >= Math.abs( dy ) ) {

		if ( dx < 0 ) return "left";

		return "right";

	}

	if ( dy < 0 ) return "top";

	return "bottom";

};

// タブヘッダー上の挿入位置を求める。index はポインタより中心が左にあるタブの数
const findTabsTarget = ( x: number, header: HTMLElement, pane: PaneNode, fromPaneId: string, tabId: string ): DropTarget | null => {

	// 既に同じタブを持つ pane へは挿し込めない（pane 内で重複させない）。自分の pane の並べ替えは可
	if ( pane.id !== fromPaneId && pane.tabs.includes( tabId ) ) return null;

	const tabNodes = header.querySelectorAll( '[data-panel-tab-id]' );
	const tabEls: HTMLElement[] = [];

	for ( const node of tabNodes ) {

		if ( node instanceof HTMLElement ) tabEls.push( node );

	}

	let index = tabEls.length;

	for ( let i = 0; i < tabEls.length; i ++ ) {

		const r = tabEls[ i ].getBoundingClientRect();

		if ( x < r.left + r.width / 2 ) {

			index = i;
			break;

		}

	}

	const headerRect = header.getBoundingClientRect();
	let lineX = headerRect.left;

	if ( index < tabEls.length ) {

		lineX = tabEls[ index ].getBoundingClientRect().left;

	} else if ( tabEls.length > 0 ) {

		lineX = tabEls[ tabEls.length - 1 ].getBoundingClientRect().right;

	}

	const rect = { left: lineX - 1, top: headerRect.top, width: 2, height: headerRect.height };

	return { kind: "tabs", paneId: pane.id, index, rect };

};

// 画面座標の直下にあるドロップ先を探す。ドロップできない場所（スプリッタ上・pane の外）や、
// 落としても何も変わらない場所は null
export function findDropTarget( x: number, y: number, layout: LayoutNode, fromPaneId: string, tabId: string ): DropTarget | null {

	const el = document.elementFromPoint( x, y );

	if ( ! el ) return null;

	const paneEl = el.closest( '[data-pane-id]' );

	if ( ! ( paneEl instanceof HTMLElement ) ) return null;

	const paneId = paneEl.dataset.paneId;

	if ( paneId === undefined ) return null;

	const pane = findPane( layout, paneId );

	if ( ! pane ) return null;

	const header = el.closest( '[data-panel-tab-header]' );

	if ( header instanceof HTMLElement ) return findTabsTarget( x, header, pane, fromPaneId, tabId );

	const content = paneEl.querySelector( '[data-panel-content]' );

	if ( ! ( content instanceof HTMLElement ) ) return null;

	const rect = content.getBoundingClientRect();

	if ( rect.width <= 0 || rect.height <= 0 ) return null;

	const rx = ( x - rect.left ) / rect.width;
	const ry = ( y - rect.top ) / rect.height;

	if ( rx < 0 || rx > 1 || ry < 0 || ry > 1 ) return null;

	const insideX = Math.min( rx, 1 - rx ) > CENTER_RATIO;
	const insideY = Math.min( ry, 1 - ry ) > CENTER_RATIO;

	if ( insideX && insideY ) {

		// 既にいる pane・同じタブを持つ pane への合流は何も起きないので候補にしない
		if ( pane.id === fromPaneId ) return null;
		if ( pane.tabs.includes( tabId ) ) return null;

		return { kind: "zone", paneId: pane.id, zone: "center", rect: zoneRect( rect, "center" ) };

	}

	// 唯一のタブで自分自身を分割しても元の形に戻るだけなので候補にしない
	if ( pane.id === fromPaneId && pane.tabs.length === 1 ) return null;

	const zone = nearestEdge( rx - 0.5, ry - 0.5 );

	return { kind: "zone", paneId: pane.id, zone, rect: zoneRect( rect, zone ) };

}

// 2つのドロップ先が同じ場所を指すか（ドラッグ中、変わったときだけ再描画するため）
export function sameDropTarget( a: DropTarget | null, b: DropTarget | null ): boolean {

	if ( a === null || b === null ) return a === b;
	if ( a.paneId !== b.paneId ) return false;
	if ( a.kind === "tabs" && b.kind === "tabs" ) return a.index === b.index;
	if ( a.kind === "zone" && b.kind === "zone" ) return a.zone === b.zone;

	return false;

}

// fromPane のタブを target に落としたあとの木を返す
export function dropTab( root: LayoutNode, fromPaneId: string, tabId: string, target: DropTarget ): LayoutNode {

	if ( target.kind === "tabs" ) return moveTab( root, fromPaneId, tabId, target.paneId, target.index );

	if ( target.zone === "center" ) return moveTab( root, fromPaneId, tabId, target.paneId );

	return splitPane( root, target.paneId, target.zone, fromPaneId, tabId );

}
