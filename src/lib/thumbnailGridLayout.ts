// ThumbnailGrid の並べ方。列の数・1列の幅・行の高さ・行の数
export type ThumbnailGridLayout = {
	columnCount: number;
	columnWidth: number;
	rowHeight: number;
	rowCount: number;
};

// 描く行の範囲。start を含み、end を含まない
export type ThumbnailGridRowRange = {
	start: number;
	end: number;
};

// 見えている行の上下に余分に描く行の数。スクロールしたときに描く前の空白が見えないようにする
const OVERSCAN_ROWS = 1;

// 幅に収まる列の数。1列の幅が itemWidth を下回らない最大の数で、幅が足りなくても1列は置く
export const columnCountOf = ( containerWidth: number, itemWidth: number ) => {

	if ( itemWidth <= 0 ) return 1;

	const count = Math.floor( containerWidth / itemWidth );

	return Math.max( 1, count );

};

// 幅と1枚の最小の幅から並べ方を決める。余りの幅は各列に等しく配り、行の高さは1列の幅にキャプションの行を足す
export const thumbnailGridLayoutOf = ( containerWidth: number, itemWidth: number, captionHeight: number, itemCount: number ): ThumbnailGridLayout => {

	const columnCount = columnCountOf( containerWidth, itemWidth );
	const columnWidth = containerWidth / columnCount;
	const rowHeight = columnWidth + captionHeight;
	const rowCount = Math.ceil( itemCount / columnCount );

	return { columnCount, columnWidth, rowHeight, rowCount };

};

// スクロール位置と表示の高さから、見えている行とその上下1行の範囲を返す
export const visibleRowRangeOf = ( scrollTop: number, viewportHeight: number, rowHeight: number, rowCount: number ): ThumbnailGridRowRange => {

	if ( rowHeight <= 0 || rowCount <= 0 ) return { start: 0, end: 0 };

	const firstVisibleRow = Math.floor( scrollTop / rowHeight );
	const lastVisibleRow = Math.ceil( ( scrollTop + viewportHeight ) / rowHeight ) - 1;

	const end = Math.min( rowCount, lastVisibleRow + OVERSCAN_ROWS + 1 );

	// 項目が減ってスクロール位置が末尾を越えたときに start が end を追い越さないようにする
	const start = Math.min( end, Math.max( 0, firstVisibleRow - OVERSCAN_ROWS ) );

	return { start, end };

};

// 並べ替えで差し込む位置。index は項目の並びでの位置、row・column は印を描く場所（column は列の数と同じ値まで取る）
export type ThumbnailGridDropTarget = {
	index: number;
	row: number;
	column: number;
};

// グリッドの中身の左上からの位置（px）から、差し込む位置を返す。枚の左半分なら手前、右半分なら後ろにする
export const dropTargetOf = ( x: number, y: number, layout: ThumbnailGridLayout, itemCount: number ): ThumbnailGridDropTarget => {

	if ( itemCount <= 0 || layout.rowCount <= 0 ) return { index: 0, row: 0, column: 0 };

	const pointedRow = Math.floor( y / layout.rowHeight );
	const row = Math.min( layout.rowCount - 1, Math.max( 0, pointedRow ) );

	// 行にある枚の数。最後の行は列の数より少ないことがある
	const firstIndex = row * layout.columnCount;
	const rowItemCount = Math.min( layout.columnCount, itemCount - firstIndex );

	const pointedColumn = Math.round( x / layout.columnWidth );
	const column = Math.min( rowItemCount, Math.max( 0, pointedColumn ) );

	return { index: firstIndex + column, row, column };

};
