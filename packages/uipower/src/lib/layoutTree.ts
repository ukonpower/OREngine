// パネルレイアウトの木（split と pane）の型と、木を組み替える純粋関数。
// 木の持ち主は利用側（PanelLayout は描くだけ）なので、組み替えは元の木を書き換えず新しい木を返す。
// 何も変わらない操作は元の木をそのまま返す（呼び出し側が変化の有無を参照比較で判定できるようにするため）

// LayoutSplit の direction と同じ意味（horizontal = 子が横並び）
export type SplitDirection = "horizontal" | "vertical";

export type LayoutNode = SplitNode | PaneNode;

// 領域を direction 方向に n 分割する内部ノード。LayoutSplit 1つに対応する
export interface SplitNode {
	type: "split";
	id: string;
	direction: SplitDirection;
	// 常に2個以上。直下に同方向の split は置かない
	children: SplitItem[];
}

// split の1区画。ratio は兄弟間の配分で、合計が1
export interface SplitItem {
	ratio: number;
	node: LayoutNode;
}

// タブを束ねる末端ノード。PanelContainer 1つに対応する
export interface PaneNode {
	type: "pane";
	id: string;
	// 1個以上・pane 内で重複なし。値は PanelLayout に渡す panels の id
	tabs: string[];
	// 必ず tabs に含まれる
	active: string;
}

// 分割で新しい pane を置く側
export type SplitEdge = "left" | "right" | "top" | "bottom";

// 保存した木を読み戻したとき、その木のノードと新しく作るノードの id がぶつからないよう、読み込み時刻を前に付ける
const idPrefix = Date.now().toString( 36 );
let idCount = 0;

const genId = () => {

	idCount += 1;

	return `${ idPrefix }-${ idCount }`;

};

// split ノードを作る。children の ratio は合計1になるよう利用側で決める
export function createSplit( direction: SplitDirection, children: SplitItem[] ): SplitNode {

	return { type: "split", id: genId(), direction, children };

}

// pane ノードを作る。active を省略すると先頭のタブを前に出す
export function createPane( tabs: string[], active?: string ): PaneNode {

	return { type: "pane", id: genId(), tabs, active: active ?? tabs[ 0 ] };

}

// 木の pane を出現順に列挙する
export function collectPanes( root: LayoutNode ): PaneNode[] {

	if ( root.type === "pane" ) return [ root ];

	const panes: PaneNode[] = [];

	for ( const item of root.children ) {

		const childPanes = collectPanes( item.node );

		panes.push( ...childPanes );

	}

	return panes;

}

// id が一致する pane を探す
export function findPane( root: LayoutNode, paneId: string ): PaneNode | undefined {

	const panes = collectPanes( root );

	for ( const pane of panes ) {

		if ( pane.id === paneId ) return pane;

	}

	return undefined;

}

const sameItems = ( a: SplitItem[], b: SplitItem[] ) => {

	if ( a.length !== b.length ) return false;

	for ( let i = 0; i < a.length; i ++ ) {

		if ( a[ i ] !== b[ i ] ) return false;

	}

	return true;

};

// 不変条件（空 pane なし・split は2子以上・同方向の入れ子なし・ratio 合計1）へ木を畳み直す。
// すべて畳まれて消えたら null
const normalize = ( node: LayoutNode ): LayoutNode | null => {

	if ( node.type === "pane" ) {

		if ( node.tabs.length === 0 ) return null;

		return node;

	}

	const flat: SplitItem[] = [];

	for ( const item of node.children ) {

		const child = normalize( item.node );

		if ( child === null ) continue;

		if ( child.type === "split" && child.direction === node.direction ) {

			// 同方向の入れ子は親に吸収する。子の取り分は元の区画の ratio で按分
			for ( const grandChild of child.children ) {

				flat.push( { ratio: item.ratio * grandChild.ratio, node: grandChild.node } );

			}

			continue;

		}

		if ( child === item.node ) {

			flat.push( item );

		} else {

			flat.push( { ratio: item.ratio, node: child } );

		}

	}

	if ( flat.length === 0 ) return null;
	if ( flat.length === 1 ) return flat[ 0 ].node;

	let sum = 0;

	for ( const item of flat ) {

		sum += item.ratio;

	}

	// 区画が消えた分の取り分を残りの区画へ按分し直す
	if ( Math.abs( sum - 1 ) > 1e-6 ) {

		const rescaled: SplitItem[] = [];

		for ( const item of flat ) {

			rescaled.push( { ratio: item.ratio / sum, node: item.node } );

		}

		return { ...node, children: rescaled };

	}

	if ( sameItems( flat, node.children ) ) return node;

	return { ...node, children: flat };

};

// 木を辿って id が一致するノードを replace の結果で差し替える。見つからなければ同一参照を返す
const replaceNode = ( node: LayoutNode, targetId: string, replace: ( node: LayoutNode ) => LayoutNode ): LayoutNode => {

	if ( node.id === targetId ) return replace( node );

	if ( node.type === "pane" ) return node;

	let changed = false;
	const children: SplitItem[] = [];

	for ( const item of node.children ) {

		const next = replaceNode( item.node, targetId, replace );

		if ( next === item.node ) {

			children.push( item );

		} else {

			changed = true;
			children.push( { ...item, node: next } );

		}

	}

	if ( ! changed ) return node;

	return { ...node, children };

};

// pane のアクティブタブを切り替える。pane に無いタブの指定は何もしない
export function selectTab( root: LayoutNode, paneId: string, tabId: string ): LayoutNode {

	return replaceNode( root, paneId, ( node ) => {

		if ( node.type !== "pane" ) return node;
		if ( ! node.tabs.includes( tabId ) ) return node;
		if ( node.active === tabId ) return node;

		return { ...node, active: tabId };

	} );

}

// split の比率一式を差し替える（LayoutSplit のドラッグ終了時に呼ぶ）。個数が合わない指定は何もしない
export function setRatios( root: LayoutNode, splitId: string, ratios: number[] ): LayoutNode {

	return replaceNode( root, splitId, ( node ) => {

		if ( node.type !== "split" ) return node;
		if ( node.children.length !== ratios.length ) return node;

		const children: SplitItem[] = [];

		for ( let i = 0; i < node.children.length; i ++ ) {

			children.push( { ...node.children[ i ], ratio: ratios[ i ] } );

		}

		return { ...node, children };

	} );

}

// pane の index 位置へタブを挿してアクティブにする（省略時は末尾）。既に同じタブがある pane へは何もしない
const insertTab = ( root: LayoutNode, paneId: string, tabId: string, index?: number ): LayoutNode => {

	return replaceNode( root, paneId, ( node ) => {

		if ( node.type !== "pane" ) return node;
		if ( node.tabs.includes( tabId ) ) return node;

		const tabs = [ ...node.tabs ];
		const requested = index ?? tabs.length;
		const insertAt = Math.max( 0, Math.min( requested, tabs.length ) );

		tabs.splice( insertAt, 0, tabId );

		return { ...node, tabs, active: tabId };

	} );

};

// pane からタブを取り除く。空になった pane は消え、split が畳まれて隣に結合される。
// 木ごと消える操作（最後の1枚を抜く）は無効で、root をそのまま返す
const removeTab = ( root: LayoutNode, paneId: string, tabId: string ): LayoutNode => {

	const removed = replaceNode( root, paneId, ( node ) => {

		if ( node.type !== "pane" ) return node;

		const index = node.tabs.indexOf( tabId );

		if ( index === - 1 ) return node;

		const tabs = [ ...node.tabs ];

		tabs.splice( index, 1 );

		let active = node.active;

		// 前に出ていたタブを抜いたら、その位置に来たタブ（末尾だったなら1つ前）を前に出す
		if ( node.active === tabId && tabs.length > 0 ) {

			active = tabs[ Math.min( index, tabs.length - 1 ) ];

		}

		return { ...node, tabs, active };

	} );

	if ( removed === root ) return root;

	return normalize( removed ) ?? root;

};

// 同じ pane の中でタブの並びを変える。index は自分を含む移動前の並びで数えた挿入位置（省略時は末尾）
const reorderTab = ( root: LayoutNode, paneId: string, tabId: string, index?: number ): LayoutNode => {

	return replaceNode( root, paneId, ( node ) => {

		if ( node.type !== "pane" ) return node;

		const from = node.tabs.indexOf( tabId );

		if ( from === - 1 ) return node;

		const tabs = [ ...node.tabs ];

		tabs.splice( from, 1 );

		// 自分より後ろへの挿入は、自分を抜いた分だけ1つ詰める
		let insertAt = index ?? node.tabs.length;

		if ( from < insertAt ) {

			insertAt -= 1;

		}

		insertAt = Math.max( 0, Math.min( insertAt, tabs.length ) );

		if ( insertAt === from ) return node;

		tabs.splice( insertAt, 0, tabId );

		return { ...node, tabs, active: tabId };

	} );

};

// タブを toPane の index 位置へ移してアクティブにする（index は移動前のタブ列で数える・省略時は末尾）。
// 並びが変わらない指定や、移動先に同じタブが既にある指定は何もしない
export function moveTab( root: LayoutNode, fromPaneId: string, tabId: string, toPaneId: string, index?: number ): LayoutNode {

	if ( fromPaneId === toPaneId ) return reorderTab( root, fromPaneId, tabId, index );

	const from = findPane( root, fromPaneId );
	const to = findPane( root, toPaneId );

	// 移動先に挿せない状態で取り除きだけ通るとタブが消えてしまうので、先にまとめて弾く
	if ( ! from || ! to ) return root;
	if ( ! from.tabs.includes( tabId ) ) return root;
	if ( to.tabs.includes( tabId ) ) return root;

	const removed = removeTab( root, fromPaneId, tabId );

	return insertTab( removed, toPaneId, tabId, index );

}

// targetPane の領域を edge 側で50:50に分け、fromPane から抜いたタブだけの新しい pane をそこへ入れる。
// 親 split が同方向なら normalize が平坦化する（見た目は半々のまま）。何も変わらない指定は root をそのまま返す
export function splitPane( root: LayoutNode, targetPaneId: string, edge: SplitEdge, fromPaneId: string, tabId: string ): LayoutNode {

	const from = findPane( root, fromPaneId );
	const target = findPane( root, targetPaneId );

	if ( ! from || ! target ) return root;
	if ( ! from.tabs.includes( tabId ) ) return root;

	// 唯一のタブで自分自身を分割しても元の形に戻るだけ
	if ( fromPaneId === targetPaneId && from.tabs.length === 1 ) return root;

	const removed = removeTab( root, fromPaneId, tabId );
	const newPane = createPane( [ tabId ] );

	let direction: SplitDirection = "vertical";

	if ( edge === "left" || edge === "right" ) {

		direction = "horizontal";

	}

	const replaced = replaceNode( removed, targetPaneId, ( node ) => {

		let children: SplitItem[];

		if ( edge === "left" || edge === "top" ) {

			children = [ { ratio: 0.5, node: newPane }, { ratio: 0.5, node } ];

		} else {

			children = [ { ratio: 0.5, node }, { ratio: 0.5, node: newPane } ];

		}

		return createSplit( direction, children );

	} );

	if ( replaced === removed ) return root;

	return normalize( replaced ) ?? root;

}
