// 入れ子の木の1つの節。children を持つものが親になる
export type TreeNode<T> = {
	id: string;
	children?: T[];
};

// 画面に見えている1行
export type TreeRow<T> = {
	node: T;
	// 根を 0 とする深さ
	depth: number;
	// 親の id。根の並びにあるものは null
	parentId: string | null;
	// 親の children の中での位置
	index: number;
	hasChildren: boolean;
	open: boolean;
};

// 行のどこに落とすか。上 1/4 で前、下 1/4 で後、真ん中で子
export type TreeDropPosition = 'before' | 'after' | 'inside';

// 落とす先。index は今の children の中での位置（動かすものを抜く前）
export type TreeDropTarget = {
	parentId: string | null;
	index: number;
	// 前後の線を引き始める字下げの段
	depth: number;
};

// 動かす操作。index は動かすものを木から抜いた後の、親の children の中での位置
export type TreeMove = {
	ids: string[];
	parentId: string | null;
	index: number;
};

/*-------------------------------
	探す
-------------------------------*/

// id の節を木の中から探す
const findNode = <T extends TreeNode<T>>( nodes: readonly T[], id: string ): T | undefined => {

	for ( const node of nodes ) {

		if ( node.id === id ) return node;

		const found = findNode( node.children ?? [], id );

		if ( found ) return found;

	}

	return undefined;

};

// 親の id から children を返す。null は根の並び。見つからなければ undefined
const childrenOf = <T extends TreeNode<T>>( nodes: readonly T[], parentId: string | null ): readonly T[] | undefined => {

	if ( parentId === null ) return nodes;

	const parent = findNode( nodes, parentId );

	if ( parent === undefined ) return undefined;

	return parent.children ?? [];

};

// 木の上からの順（親を先に、子を後に）で全部の id を並べる
export const treeOrderIds = <T extends TreeNode<T>>( nodes: readonly T[] ): string[] => {

	const ids: string[] = [];

	for ( const node of nodes ) {

		ids.push( node.id );

		const childIds = treeOrderIds( node.children ?? [] );

		for ( const childId of childIds ) {

			ids.push( childId );

		}

	}

	return ids;

};

// id が ancestorId そのものか、その子孫か
export const isSelfOrDescendant = <T extends TreeNode<T>>( nodes: readonly T[], ancestorId: string, id: string ): boolean => {

	if ( ancestorId === id ) return true;

	const ancestor = findNode( nodes, ancestorId );

	if ( ancestor === undefined ) return false;

	const found = findNode( ancestor.children ?? [], id );

	return found !== undefined;

};

/*-------------------------------
	見えている行
-------------------------------*/

// 開いている親の子だけを辿り、画面に見えている行を上から並べる
export const visibleTreeRows = <T extends TreeNode<T>>( nodes: readonly T[], openIds: ReadonlySet<string> ): TreeRow<T>[] => {

	const rows: TreeRow<T>[] = [];

	const visit = ( children: readonly T[], depth: number, parentId: string | null ) => {

		for ( let index = 0; index < children.length; index ++ ) {

			const node = children[ index ];
			const grandChildren = node.children ?? [];
			const hasChildren = grandChildren.length > 0;
			const open = openIds.has( node.id );

			rows.push( { node, depth, parentId, index, hasChildren, open } );

			if ( hasChildren && open ) {

				visit( grandChildren, depth + 1, node.id );

			}

		}

	};

	visit( nodes, 0, null );

	return rows;

};

/*-------------------------------
	ドラッグ
-------------------------------*/

// 掴んだ行から動かす id を決める。選択中の行を掴めば選択中のものをまとめて、そうでなければ掴んだ1件を動かす。
// 選んだものの子孫は親に付いて動くので除き、木の上からの順に並べる
export const treeDragIds = <T extends TreeNode<T>>( nodes: readonly T[], selectedIds: ReadonlySet<string>, grabbedId: string ): string[] => {

	if ( ! selectedIds.has( grabbedId ) ) return [ grabbedId ];

	const orderedIds = treeOrderIds( nodes );
	const ids: string[] = [];

	for ( const id of orderedIds ) {

		if ( ! selectedIds.has( id ) ) continue;

		let underPicked = false;

		for ( const pickedId of ids ) {

			if ( isSelfOrDescendant( nodes, pickedId, id ) ) {

				underPicked = true;
				break;

			}

		}

		if ( underPicked ) continue;

		ids.push( id );

	}

	return ids;

};

// 行の上端からの距離と行の高さから、落とす位置を決める
export const treeDropPosition = ( offsetY: number, height: number ): TreeDropPosition => {

	if ( offsetY < height / 4 ) return 'before';

	if ( offsetY > height * 3 / 4 ) return 'after';

	return 'inside';

};

// 見えている行と落とす位置から落とす先を決める。
// 開いている親の後ろは、線が親と最初の子の間に出るので、その親の先頭の子にする
export const treeDropTarget = <T extends TreeNode<T>>( row: TreeRow<T>, position: TreeDropPosition ): TreeDropTarget => {

	if ( position === 'before' ) {

		return { parentId: row.parentId, index: row.index, depth: row.depth };

	}

	if ( position === 'inside' ) {

		const childCount = ( row.node.children ?? [] ).length;

		return { parentId: row.node.id, index: childCount, depth: row.depth + 1 };

	}

	if ( row.hasChildren && row.open ) {

		return { parentId: row.node.id, index: 0, depth: row.depth + 1 };

	}

	return { parentId: row.parentId, index: row.index + 1, depth: row.depth };

};

// 動かすものを parentId の下へ落とせるか。自分や自分の子孫の下へは落とせない
export const canDropInto = <T extends TreeNode<T>>( nodes: readonly T[], ids: readonly string[], parentId: string | null ): boolean => {

	if ( parentId === null ) return true;

	for ( const id of ids ) {

		if ( isSelfOrDescendant( nodes, id, parentId ) ) return false;

	}

	return true;

};

// 落とす先から動かす操作を作る。同じ親の中で前から抜くものの数だけ index を詰める
export const treeMoveOf = <T extends TreeNode<T>>( nodes: readonly T[], ids: readonly string[], target: TreeDropTarget ): TreeMove => {

	const siblings = childrenOf( nodes, target.parentId ) ?? [];
	const movingIds = new Set( ids );

	let removedBefore = 0;

	for ( let i = 0; i < target.index && i < siblings.length; i ++ ) {

		if ( movingIds.has( siblings[ i ].id ) ) removedBefore ++;

	}

	return { ids: [ ...ids ], parentId: target.parentId, index: target.index - removedBefore };

};

/*-------------------------------
	木を書き換える
-------------------------------*/

// ids の節を（子孫ごと）抜いた木を返す。抜いた節は抜いた順に taken へ入れる
const removeNodes = <T extends TreeNode<T>>( nodes: readonly T[], ids: ReadonlySet<string>, taken: Map<string, T> ): T[] => {

	const result: T[] = [];

	for ( const node of nodes ) {

		if ( ids.has( node.id ) ) {

			taken.set( node.id, node );
			continue;

		}

		if ( node.children === undefined ) {

			result.push( node );
			continue;

		}

		const children = removeNodes( node.children, ids, taken );

		result.push( { ...node, children } );

	}

	return result;

};

// parentId の children の index に items を差し込んだ木を返す
const insertNodes = <T extends TreeNode<T>>( nodes: readonly T[], parentId: string | null, index: number, items: readonly T[] ): T[] => {

	if ( parentId === null ) {

		const result = [ ...nodes ];

		result.splice( index, 0, ...items );

		return result;

	}

	const result: T[] = [];

	for ( const node of nodes ) {

		if ( node.id === parentId ) {

			const children = [ ...( node.children ?? [] ) ];

			children.splice( index, 0, ...items );

			result.push( { ...node, children } );
			continue;

		}

		if ( node.children === undefined ) {

			result.push( node );
			continue;

		}

		const children = insertNodes( node.children, parentId, index, items );

		result.push( { ...node, children } );

	}

	return result;

};

// Tree の onMove を受けて、木を書き換えた新しい木を返す。元の木は変えない
export const moveTreeNodes = <T extends TreeNode<T>>( nodes: readonly T[], move: TreeMove ): T[] => {

	const taken = new Map<string, T>();
	const removed = removeNodes( nodes, new Set( move.ids ), taken );

	const items: T[] = [];

	for ( const id of move.ids ) {

		const node = taken.get( id );

		if ( node ) items.push( node );

	}

	return insertNodes( removed, move.parentId, move.index, items );

};
