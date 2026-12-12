// 並べ替えの1回分。ids を、動かす前の並びでの index の位置（その位置の項目の手前。末尾は項目の数）へ差し込む
export type ListMove = {
	ids: string[];
	index: number;
};

// 並べ替えたあとの新しい配列を返す。動かす項目どうしは元の並びを保つ
export const moveListItems = <T extends { id: string }>( items: T[], move: ListMove ): T[] => {

	const movingIds = new Set( move.ids );

	const moving: T[] = [];
	const rest: T[] = [];

	// 差し込む位置を、動かす項目を抜いたあとの並びでの位置に直す
	let insertIndex = 0;

	for ( let index = 0; index < items.length; index ++ ) {

		const item = items[ index ];

		if ( movingIds.has( item.id ) ) {

			moving.push( item );
			continue;

		}

		rest.push( item );

		if ( index < move.index ) {

			insertIndex ++;

		}

	}

	const before = rest.slice( 0, insertIndex );
	const after = rest.slice( insertIndex );

	return [ ...before, ...moving, ...after ];

};
