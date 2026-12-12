// 選んでいるものの組と、その中の操作の主対象（Blender のアクティブ）
export type Selection = {
	selectedIds: ReadonlySet<string>;
	activeId: string | undefined;
};

// クリックに添えられた修飾キー。toggle は Ctrl / Cmd、range は Shift
export type SelectionModifiers = {
	toggle: boolean;
	range: boolean;
};

// マウスのイベントから修飾キーを読む。Mac の Cmd と Windows の Ctrl を同じ足し引きに使う
export const selectionModifiersOf = ( event: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean } ): SelectionModifiers => {

	return {
		toggle: event.ctrlKey || event.metaKey,
		range: event.shiftKey,
	};

};

// orderedIds の並びの中で、2つの id に挟まれた範囲（両端を含む）を返す。どちらかが無ければ undefined
const rangeBetween = ( orderedIds: readonly string[], fromId: string, toId: string ) => {

	const fromIndex = orderedIds.indexOf( fromId );
	const toIndex = orderedIds.indexOf( toId );

	if ( fromIndex < 0 || toIndex < 0 ) return undefined;

	const start = Math.min( fromIndex, toIndex );
	const end = Math.max( fromIndex, toIndex );

	return orderedIds.slice( start, end + 1 );

};

// クリックした id と修飾キーから次の選択を決める。orderedIds は画面に見えている並び（範囲選択に使う）
export const nextSelection = ( orderedIds: readonly string[], current: Selection, clickedId: string, modifiers: SelectionModifiers ): Selection => {

	// Shift: アクティブから押したところまでを選ぶ。アクティブは起点のまま残し、続けて Shift で押すと同じ起点から選び直せる
	if ( modifiers.range && current.activeId !== undefined ) {

		const range = rangeBetween( orderedIds, current.activeId, clickedId );

		if ( range ) {

			return { selectedIds: new Set( range ), activeId: current.activeId };

		}

	}

	// Ctrl / Cmd: 押したものを足し引きする
	if ( modifiers.toggle ) {

		const selectedIds = new Set( current.selectedIds );

		if ( selectedIds.has( clickedId ) ) {

			selectedIds.delete( clickedId );

			let activeId = current.activeId;

			if ( activeId === clickedId ) {

				activeId = undefined;

			}

			return { selectedIds, activeId };

		}

		selectedIds.add( clickedId );

		return { selectedIds, activeId: clickedId };

	}

	return { selectedIds: new Set( [ clickedId ] ), activeId: clickedId };

};
