// ページに入る項目の最初と最後の番号（1始まり）。0件のときはどちらも 0
export type PageRange = {
	first: number;
	last: number;
};

// 番号のボタンの並びの1つ。'gap' は省いた番号の印
export type PageSlot = number | 'gap';

// 番号のボタンの並びの最大の数。これを超えるページの数のときは途中を省く
const MAX_SLOTS = 7;

// ページの数。0件でも1ページにして、今のページが必ず1つあるようにする
export const pageCountOf = ( totalCount: number, pageSize: number ) => {

	if ( pageSize <= 0 ) return 1;

	const count = Math.ceil( totalCount / pageSize );

	return Math.max( 1, count );

};

// ページの番号を1からページの数までに収める
export const clampPage = ( page: number, pageCount: number ) => {

	const upper = Math.min( page, pageCount );

	return Math.max( 1, upper );

};

// ページに入る項目の最初と最後の番号
export const pageRangeOf = ( page: number, pageSize: number, totalCount: number ): PageRange => {

	if ( totalCount <= 0 ) return { first: 0, last: 0 };

	const first = ( page - 1 ) * pageSize + 1;
	const last = Math.min( page * pageSize, totalCount );

	return { first, last };

};

// 「001–048 / 186」の形の文字。桁をそろえるのは、ページを送っても文字の幅が変わらないようにするため
export const pageRangeLabelOf = ( range: PageRange, totalCount: number ) => {

	if ( totalCount <= 0 ) return '0';

	const digits = String( totalCount ).length;
	const first = String( range.first ).padStart( digits, '0' );
	const last = String( range.last ).padStart( digits, '0' );

	return `${first}–${last} / ${totalCount}`;

};

// start から end までの番号を並べる（両端を含む）
const numbersBetween = ( start: number, end: number ) => {

	const numbers: PageSlot[] = [];

	for ( let page = start; page <= end; page ++ ) {

		numbers.push( page );

	}

	return numbers;

};

// 番号のボタンの並び。先頭と末尾は必ず残し、途中を省くときも並びの数を変えない（ボタンの位置が動かないようにするため）
export const pageSlotsOf = ( page: number, pageCount: number ): PageSlot[] => {

	if ( pageCount <= MAX_SLOTS ) return numbersBetween( 1, pageCount );

	// 省く印と反対側の端を除いた、続けて並べる番号の数
	const runLength = MAX_SLOTS - 2;

	if ( page < runLength ) {

		return [ ...numbersBetween( 1, runLength ), 'gap', pageCount ];

	}

	if ( page > pageCount - runLength + 1 ) {

		return [ 1, 'gap', ...numbersBetween( pageCount - runLength + 1, pageCount ) ];

	}

	return [ 1, 'gap', page - 1, page, page + 1, 'gap', pageCount ];

};
