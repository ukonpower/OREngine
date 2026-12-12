import { describe, expect, it } from 'vitest';

import { columnCountOf, dropTargetOf, thumbnailGridLayoutOf, visibleRowRangeOf } from '../../src/lib/thumbnailGridLayout';

describe( 'columnCountOf', () => {

	it( '1列の幅が itemWidth を下回らない最大の列の数を返す', () => {

		expect( columnCountOf( 400, 96 ) ).toBe( 4 );
		expect( columnCountOf( 383, 96 ) ).toBe( 3 );

	} );

	it( '幅がちょうど割り切れるときはその数にする', () => {

		expect( columnCountOf( 384, 96 ) ).toBe( 4 );

	} );

	it( '幅が itemWidth より狭くても1列は置く', () => {

		expect( columnCountOf( 50, 96 ) ).toBe( 1 );
		expect( columnCountOf( 0, 96 ) ).toBe( 1 );

	} );

	it( 'itemWidth が0以下なら1列にする', () => {

		expect( columnCountOf( 400, 0 ) ).toBe( 1 );

	} );

} );

describe( 'thumbnailGridLayoutOf', () => {

	it( '余りの幅を各列に配り、行の高さは1列の幅にキャプションの行を足す', () => {

		// 400px に 96px は4列。余りの16px を配って1列100px
		const layout = thumbnailGridLayoutOf( 400, 96, 16, 10 );

		expect( layout.columnCount ).toBe( 4 );
		expect( layout.columnWidth ).toBe( 100 );
		expect( layout.rowHeight ).toBe( 116 );

	} );

	it( '行の数は項目の数を列の数で割って切り上げる', () => {

		expect( thumbnailGridLayoutOf( 400, 96, 16, 8 ).rowCount ).toBe( 2 );
		expect( thumbnailGridLayoutOf( 400, 96, 16, 9 ).rowCount ).toBe( 3 );
		expect( thumbnailGridLayoutOf( 400, 96, 16, 0 ).rowCount ).toBe( 0 );

	} );

} );

describe( 'visibleRowRangeOf', () => {

	it( '先頭では見えている行と下の1行を返す', () => {

		// 高さ100px・行50px なら 0〜1行目が見え、下に1行足す
		expect( visibleRowRangeOf( 0, 100, 50, 20 ) ).toEqual( { start: 0, end: 3 } );

	} );

	it( '途中では見えている行の上下に1行ずつ足す', () => {

		// 125〜225px が見える。2〜4行目が見え、上下に1行足す
		expect( visibleRowRangeOf( 125, 100, 50, 20 ) ).toEqual( { start: 1, end: 6 } );

	} );

	it( '末尾では行の数を越えない', () => {

		expect( visibleRowRangeOf( 900, 100, 50, 20 ) ).toEqual( { start: 17, end: 20 } );

	} );

	it( 'スクロール位置が末尾を越えていても start が end を越えない', () => {

		expect( visibleRowRangeOf( 5000, 100, 50, 20 ) ).toEqual( { start: 20, end: 20 } );

	} );

	it( '行が無いときや行の高さが0のときは空の範囲を返す', () => {

		expect( visibleRowRangeOf( 0, 100, 50, 0 ) ).toEqual( { start: 0, end: 0 } );
		expect( visibleRowRangeOf( 0, 100, 0, 20 ) ).toEqual( { start: 0, end: 0 } );

	} );

} );

describe( 'dropTargetOf', () => {

	// 4列・1列 100px・行の高さ 116px・10枚（3行目は2枚）
	const layout = { columnCount: 4, columnWidth: 100, rowHeight: 116, rowCount: 3 };

	it( '枚の左半分なら手前、右半分なら後ろに差し込む', () => {

		expect( dropTargetOf( 120, 10, layout, 10 ) ).toEqual( { index: 1, row: 0, column: 1 } );
		expect( dropTargetOf( 180, 10, layout, 10 ) ).toEqual( { index: 2, row: 0, column: 2 } );

	} );

	it( '行の右端は、その行の末尾（次の行の先頭と同じ位置）にする', () => {

		expect( dropTargetOf( 390, 10, layout, 10 ) ).toEqual( { index: 4, row: 0, column: 4 } );
		expect( dropTargetOf( 10, 130, layout, 10 ) ).toEqual( { index: 4, row: 1, column: 0 } );

	} );

	it( '枚の足りない最後の行では、最後の枚の後ろで止める', () => {

		expect( dropTargetOf( 390, 240, layout, 10 ) ).toEqual( { index: 10, row: 2, column: 2 } );

	} );

	it( '上下にはみ出したら最初・最後の行にする', () => {

		expect( dropTargetOf( 10, - 50, layout, 10 ) ).toEqual( { index: 0, row: 0, column: 0 } );
		expect( dropTargetOf( 10, 900, layout, 10 ) ).toEqual( { index: 8, row: 2, column: 0 } );

	} );

	it( '1枚も無いときは先頭にする', () => {

		const empty = { columnCount: 4, columnWidth: 100, rowHeight: 116, rowCount: 0 };

		expect( dropTargetOf( 250, 50, empty, 0 ) ).toEqual( { index: 0, row: 0, column: 0 } );

	} );

} );
